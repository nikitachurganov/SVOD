import base64
import hashlib
import os
import unittest
import uuid
from urllib.parse import parse_qs, urlsplit
from unittest.mock import patch

import httpx
from sqlalchemy import delete, update
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine

from app.core.config import settings
from app.core.database import get_async_session
from app.core.security import create_access_token
from app.main import app
from app.models.organization import Organization, OrganizationMember
from app.models.survey import Survey, SurveyProject, SurveyResponse
from app.models.user import User

MCP_URL = "http://localhost:8000/mcp"
API_URL = "http://localhost:8000"
CALLBACK = "http://localhost:8787/callback"
TEST_DATABASE = os.getenv("MCP_TEST_DATABASE_URL")


class McpDiscoveryTests(unittest.IsolatedAsyncioTestCase):
    async def test_discovery_challenge_and_registration(self):
        async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url=API_URL) as client:
            with patch.object(settings, "MCP_PUBLIC_URL", ""):
                self.assertEqual((await client.get("/mcp")).status_code, 404)
            with patch.object(settings, "MCP_PUBLIC_URL", MCP_URL):
                challenge = await client.post("/mcp", json={"jsonrpc": "2.0", "id": 1, "method": "initialize"})
                self.assertEqual(challenge.status_code, 401)
                self.assertIn("/.well-known/oauth-protected-resource/mcp", challenge.headers["www-authenticate"])
                response = await client.get("/.well-known/oauth-protected-resource/mcp")
                self.assertEqual(response.json()["resource"], MCP_URL)
                response = await client.get("/.well-known/oauth-authorization-server")
                self.assertEqual(response.json()["code_challenge_methods_supported"], ["S256"])

                response = await client.post("/mcp", headers={"Origin": "https://example.net"}, json={})
                self.assertEqual(response.status_code, 403)
                response = await client.post("/mcp/oauth/register", json={"redirect_uris": ["https://example.net/callback"]})
                self.assertEqual(response.json()["error"], "invalid_redirect_uri")
                response = await client.post("/mcp/oauth/register", json={
                    "client_name": "Cursor",
                    "redirect_uris": [CALLBACK],
                    "token_endpoint_auth_method": "none",
                })
                self.assertEqual(response.status_code, 201)
                self.assertNotIn("client_secret", response.json())


@unittest.skipUnless(TEST_DATABASE, "Set MCP_TEST_DATABASE_URL to an isolated, migrated PostgreSQL database.")
class McpDatabaseCase(unittest.IsolatedAsyncioTestCase):
    team_name = "Connected"

    async def asyncSetUp(self):
        self.addCleanup(patch.stopall)
        patch.object(settings, "MCP_PUBLIC_URL", MCP_URL).start()
        patch.object(settings, "BILLING_ENABLED", False).start()
        engine = create_async_engine(TEST_DATABASE)
        self.addAsyncCleanup(engine.dispose)
        connection = await engine.connect()
        self.addAsyncCleanup(connection.close)
        transaction = await connection.begin()
        self.addAsyncCleanup(transaction.rollback)
        self.sessions = async_sessionmaker(connection, expire_on_commit=False, join_transaction_mode="create_savepoint")

        async def db_session():
            async with self.sessions() as session:
                yield session

        app.dependency_overrides[get_async_session] = db_session
        self.addCleanup(app.dependency_overrides.pop, get_async_session)
        self.client = httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url=API_URL)
        self.addAsyncCleanup(self.client.aclose)

        async with self.sessions() as session:
            user = User(
                first_name="MCP", last_name="Test", full_name="MCP Test",
                email=f"{uuid.uuid4().hex}@example.test", phone_number="", password_hash="!",
            )
            session.add(user)
            await session.flush()
            team = Organization(name=self.team_name, owner_user_id=user.id, service="surveys")
            other_team = Organization(name="Other", owner_user_id=user.id, service="surveys")
            session.add_all((team, other_team))
            await session.flush()
            session.add_all([
                OrganizationMember(organization_id=org.id, user_id=user.id, role_tag="owner")
                for org in (team, other_team)
            ])
            other_project = SurveyProject(name="Other project", organization_id=other_team.id)
            session.add(other_project)
            await session.flush()
            outside_survey = Survey(
                name="Another survey", organization_id=other_team.id, project_id=other_project.id,
                public_token=uuid.uuid4().hex,
            )
            session.add(outside_survey)
            await session.commit()
            self.organization_id = str(team.id)
            self.other_team_id = str(other_team.id)
            self.user_id = user.id
            self.outside_survey_id = str(outside_survey.id)
            self.me = {"Authorization": f"Bearer {create_access_token(str(user.id))}"}

    async def consent_ticket(self):
        registered = await self.client.post("/mcp/oauth/register", json={
            "redirect_uris": [CALLBACK], "client_name": "Test Client", "token_endpoint_auth_method": "none",
        })
        client_id = registered.json()["client_id"]
        verifier = "a" * 43
        challenge = base64.urlsafe_b64encode(hashlib.sha256(verifier.encode()).digest()).decode().rstrip("=")
        authorize = await self.client.get("/mcp/oauth/authorize", params={
            "client_id": client_id, "redirect_uri": CALLBACK, "response_type": "code", "state": "client-state",
            "code_challenge": challenge, "code_challenge_method": "S256", "resource": MCP_URL,
        })
        self.assertEqual(authorize.status_code, 303)
        ticket = parse_qs(urlsplit(authorize.headers["location"]).query)["request"][0]
        preview = await self.client.post("/mcp/consent/preview", headers=self.me, json={"request": ticket})
        self.assertEqual(len(preview.json()["teams"]), 2)
        return client_id, verifier, ticket

    async def exchange_token(self, *, allow_write=True, all_teams=False):
        client_id, verifier, ticket = await self.consent_ticket()
        consent_body = {"request": ticket, "allow_write": allow_write}
        if all_teams:
            consent_body["all_teams"] = True
        else:
            consent_body["organization_id"] = self.organization_id
        consent = await self.client.post("/mcp/consent", headers=self.me, json=consent_body)
        self.assertEqual(consent.status_code, 200, consent.text)
        redirected = parse_qs(urlsplit(consent.json()["redirect_uri"]).query)
        self.assertEqual(redirected["state"], ["client-state"])
        replay = await self.client.post("/mcp/consent", headers=self.me, json=consent_body)
        self.assertEqual(replay.status_code, 409)

        payload = {
            "client_id": client_id, "grant_type": "authorization_code", "code": redirected["code"][0],
            "redirect_uri": CALLBACK, "code_verifier": verifier, "resource": MCP_URL,
        }
        bad_pkce = await self.client.post("/mcp/oauth/token", data={**payload, "code_verifier": "b" * 43})
        self.assertEqual(bad_pkce.json()["error"], "invalid_grant")
        wrong_resource = await self.client.post("/mcp/oauth/token", data={**payload, "resource": "https://example.net/mcp"})
        self.assertEqual(wrong_resource.json()["error"], "invalid_target")
        tokens = await self.client.post("/mcp/oauth/token", data=payload)
        self.assertEqual(tokens.status_code, 200, tokens.text)
        replay = await self.client.post("/mcp/oauth/token", data=payload)
        self.assertEqual(replay.json()["error"], "invalid_grant")
        return client_id, tokens.json()


class McpWorkflowTests(McpDatabaseCase):
    async def test_create_read_save_and_revoke(self):
        client_id, tokens = await self.exchange_token()
        headers = {"Authorization": f"Bearer {tokens['access_token']}"}

        async def rpc(method, params=None, auth=None):
            return await self.client.post("/mcp", headers=auth or headers, json={
                "jsonrpc": "2.0", "id": 1, "method": method, "params": params or {},
            })

        async def call(name, arguments=None, *, status=None):
            response = await rpc("tools/call", {"name": name, "arguments": arguments or {}})
            self.assertEqual(response.status_code, 200, response.text)
            result = response.json()["result"]
            if status is not None:
                self.assertTrue(result["isError"])
                self.assertIn(f'"status": {status}', result["content"][0]["text"])
                return None
            self.assertIn("structuredContent", result, result)
            return result["structuredContent"]

        initialized = await rpc("initialize", {"protocolVersion": "2025-11-25"})
        self.assertEqual(initialized.json()["result"]["protocolVersion"], "2025-11-25")
        catalog = await rpc("tools/list")
        self.assertIn("save_survey_analysis", [tool["name"] for tool in catalog.json()["result"]["tools"]])
        modern = await self.client.post("/mcp", headers={
            **headers, "Mcp-Protocol-Version": "2026-07-28", "Mcp-Method": "tools/list",
        }, json={
            "jsonrpc": "2.0", "id": 2, "method": "tools/list",
            "params": {"_meta": {"io.modelcontextprotocol/protocolVersion": "2026-07-28"}},
        })
        self.assertEqual(modern.json()["result"]["resultType"], "complete")
        self.assertEqual((await rpc("tools/list", auth=self.me)).status_code, 401)
        self.assertEqual((await call("get_team"))["id"], self.organization_id)
        self.assertEqual(len((await call("list_team_members"))["items"]), 1)

        project = await call("create_project", {"name": "Customer study"})
        self.assertEqual((await call("list_projects"))["items"][0]["id"], project["id"])
        survey = await call("create_survey", {
            "name": "Customer comments", "project_id": project["id"],
            "pages": [{"title": "Experience", "questions": [{"type": "longText", "label": "What worked?"}]}],
        })
        self.assertEqual(survey["status"], "draft")
        self.assertEqual((await call("list_surveys"))["items"][0]["id"], survey["id"])
        self.assertEqual((await call("get_survey", {"survey_id": survey["id"]}))["pages"], survey["pages"])
        await call("get_survey", {"survey_id": self.outside_survey_id}, status=404)
        question_id = survey["pages"][0]["fields"][0]["id"]

        async with self.sessions() as session:
            for answer, locked in (("Quick onboarding", False), ("Locked answer", True)):
                session.add(SurveyResponse(
                    survey_id=uuid.UUID(survey["id"]), schema_snapshot=survey["pages"],
                    answers={question_id: answer}, locked=locked,
                ))
            await session.commit()

        params = {"survey_id": survey["id"]}
        responses = await call("list_survey_responses", params)
        self.assertEqual(responses["total"], 1)
        self.assertEqual(responses["items"][0]["answers"][question_id], "Quick onboarding")
        self.assertEqual((await call("get_survey_results", params))["total"], 1)
        self.assertEqual((await call("get_survey_response", {**params, "response_id": responses["items"][0]["id"]}))
                         ["questions"][0]["id"], question_id)
        report = await call("save_survey_analysis", {**params, "title": "Findings", "body": "One response mentions onboarding."})
        ui_results = await self.client.get(f"/surveys/{survey['id']}/external-analyses", headers=self.me)
        self.assertTrue(report.pop("url").endswith(f"/surveys/{survey['id']}/results/overview"))
        self.assertEqual(ui_results.json()["items"], [report])

        async with self.sessions() as session:
            await session.execute(update(OrganizationMember).where(
                OrganizationMember.organization_id == uuid.UUID(self.organization_id)
            ).values(role_tag="reader"))
            await session.commit()
        await call("save_survey_analysis", {**params, "title": "Denied", "body": "No write access."}, status=403)
        await call("list_survey_analyses", params)

        refresh = {"client_id": client_id, "grant_type": "refresh_token", "refresh_token": tokens["refresh_token"]}
        rotated = await self.client.post("/mcp/oauth/token", data=refresh)
        self.assertEqual(rotated.status_code, 200, rotated.text)
        self.assertEqual((await self.client.post("/mcp/oauth/token", data=refresh)).json()["error"], "invalid_grant")
        self.assertEqual((await rpc("tools/list")).status_code, 401)
        connections = await self.client.get("/mcp/connections", headers=self.me)
        self.assertFalse(connections.json()["connections"][0]["allow_write"])
        connection_id = connections.json()["connections"][0]["id"]
        self.assertEqual((await self.client.delete(f"/mcp/connections/{connection_id}", headers=self.me)).status_code, 204)
        new_headers = {"Authorization": f"Bearer {rotated.json()['access_token']}"}
        self.assertEqual((await rpc("tools/list", auth=new_headers)).status_code, 401)

        async with self.sessions() as session:
            await session.execute(update(OrganizationMember).where(
                OrganizationMember.organization_id == uuid.UUID(self.organization_id)
            ).values(role_tag="owner"))
            await session.commit()
        _, second_tokens = await self.exchange_token()
        second_headers = {"Authorization": f"Bearer {second_tokens['access_token']}"}
        async with self.sessions() as session:
            await session.execute(delete(OrganizationMember).where(
                OrganizationMember.organization_id == uuid.UUID(self.organization_id)
            ))
            await session.commit()
        self.assertEqual((await rpc("tools/list", auth=second_headers)).status_code, 401)
