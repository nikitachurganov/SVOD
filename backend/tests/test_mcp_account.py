"""Exercise both OAuth grant types against the same disposable survey account."""
import json
import uuid
from urllib.parse import parse_qs, urlsplit

from sqlalchemy import delete, update

from app.models.organization import Organization, OrganizationMember
from tests.test_mcp import McpDatabaseCase


class McpAccountTests(McpDatabaseCase):
    async def connect(self, **options):
        client, tokens = await self.exchange_token(all_teams=True, **options)
        self.token = tokens["access_token"]
        return client, tokens

    async def rpc(self, method, **params):
        return await self.client.post("/mcp", headers={"Authorization": f"Bearer {self.token}"}, json={
            "jsonrpc": "2.0", "id": 1, "method": method, "params": params,
        })

    async def call(self, tool, status=None, **kwargs):
        response = await self.rpc("tools/call", name=tool, arguments=kwargs)
        self.assertEqual(response.status_code, 200)
        result = response.json()["result"]
        if status:
            self.assertTrue(result["isError"])
            error = json.loads(result["content"][0]["text"])
            self.assertEqual(error["status"], status, error)
            return error
        self.assertIn("structuredContent", result, result)
        return result["structuredContent"]

    async def teams(self):
        return {t["id"]: t for t in (await self.call("list_teams"))["items"]}

    async def test_one_token_two_teams(self):
        await self.connect()
        teams = await self.teams()
        self.assertEqual(set(teams), {self.organization_id, self.other_team_id})
        catalog = (await self.rpc("tools/list")).json()["result"]["tools"]
        for tool in catalog:
            self.assertEqual("team_id" in tool["inputSchema"]["properties"], tool["name"] != "list_teams")
        for team_id, team in teams.items():
            self.assertTrue(team["can_write"])
            self.assertEqual((await self.call("get_team", team_id=team_id))["id"], team_id)
            project = await self.call("create_project", team_id=team_id, name="Test")
            draft = await self.call("create_survey", team_id=team_id, name="Draft", project_id=project["id"],
                                    pages=[{"title": "Test", "questions": [{"type": "rating", "label": "Score"}]}])
            self.assertEqual(draft["status"], "draft")
            [other] = set(teams) - {team_id}
            await self.call("get_survey", team_id=other, survey_id=draft["id"], status=404)
            self.assertNotIn(project["id"], [p["id"] for p in (await self.call("list_projects", team_id=other))["items"]])

    async def test_no_guessing_or_fallback(self):
        await self.connect()
        for tool, args in [("get_team", {}), ("create_project", {"name": "Ambiguous"})]:
            self.assertEqual((await self.call(tool, status=422, **args))["code"], "team_required")
        await self.call("create_project", status=404, team_id=str(uuid.uuid4()), name="Unknown")
        await self.call("list_projects", status=422, team_id="invalid")
        self.assertEqual((await self.call("list_projects", team_id=self.organization_id))["items"], [])

    async def test_membership_and_role_changes(self):
        await self.connect()
        async with self.sessions() as session:
            await session.execute(update(OrganizationMember).where(
                OrganizationMember.organization_id == uuid.UUID(self.organization_id)
            ).values(role_tag="reader"))
            await session.commit()
        self.assertFalse((await self.teams())[self.organization_id]["can_write"])
        await self.call("get_team", team_id=self.organization_id)
        await self.call("create_project", team_id=self.organization_id, name="Denied", status=403)
        await self.call("create_project", team_id=self.other_team_id, name="Allowed")
        async with self.sessions() as session:
            await session.execute(delete(OrganizationMember).where(
                OrganizationMember.organization_id == uuid.UUID(self.other_team_id)
            ))
            await session.commit()
        await self.call("get_team", team_id=self.other_team_id, status=404)
        self.assertEqual((await self.call("get_team"))["id"], self.organization_id)
        async with self.sessions() as session:
            await session.execute(delete(OrganizationMember).where(OrganizationMember.user_id == self.user_id))
            await session.commit()
        self.assertEqual(await self.teams(), {})
        await self.call("get_team", status=404)
        async with self.sessions() as session:
            for service in ("platform", "surveys"):
                org = Organization(name="New", owner_user_id=self.user_id, service=service)
                session.add(org)
                await session.flush()
                session.add(OrganizationMember(organization_id=org.id, user_id=self.user_id, role_tag="owner"))
            await session.commit()
        self.assertEqual(list(await self.teams()), [str(org.id)])
        await self.call("create_project", team_id=str(org.id), name="New project")

    async def test_read_only_refresh_and_revocation(self):
        client, tokens = await self.connect(allow_write=False)
        refreshed = await self.client.post("/mcp/oauth/token", data={
            "client_id": client, "grant_type": "refresh_token", "refresh_token": tokens["refresh_token"],
        })
        self.assertEqual((await self.rpc("tools/list")).status_code, 401)
        self.token = refreshed.json()["access_token"]
        teams = await self.teams()
        self.assertEqual(len(teams), 2)
        for team_id, team in teams.items():
            self.assertFalse(team["can_write"])
            await self.call("create_project", name="Denied", team_id=team_id, status=403)
        [grant] = (await self.client.get("/mcp/connections", headers=self.me)).json()["connections"]
        self.assertTrue(grant["all_teams"])
        self.assertIsNone(grant["team_name"])
        self.assertFalse(grant["allow_write"])
        await self.client.delete(f"/mcp/connections/{grant['id']}", headers=self.me)
        self.assertEqual((await self.rpc("tools/list")).status_code, 401)

    async def test_existing_grant_stays_scoped(self):
        _, old = await self.exchange_token()
        await self.connect()
        self.assertEqual(len(await self.teams()), 2)
        self.token = old["access_token"]
        self.assertEqual(list(await self.teams()), [self.organization_id])
        await self.call("get_team", team_id=self.other_team_id, status=404)
        await self.call("create_project", team_id=self.other_team_id, name="Denied", status=404)
        self.assertEqual((await self.call("get_team"))["id"], self.organization_id)

    async def test_account_scope_requires_explicit_consent(self):
        _, _, ticket = await self.consent_ticket()
        for fields, code in [({"all_teams": "true"}, 422),
                             ({"all_teams": True, "organization_id": self.organization_id}, 400)]:
            response = await self.client.post("/mcp/consent", headers=self.me, json={"request": ticket, **fields})
            self.assertEqual(response.status_code, code)
        denial = await self.client.post("/mcp/consent", headers=self.me, json={"request": ticket})
        query = parse_qs(urlsplit(denial.json()["redirect_uri"]).query)
        self.assertEqual(query["error"], ["access_denied"])
        self.assertNotIn("code", query)
        self.assertEqual((await self.client.get("/mcp/connections", headers=self.me)).json()["connections"], [])
