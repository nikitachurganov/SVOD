"""Run against a migrated disposable PostgreSQL only. No outbound traffic."""
from datetime import datetime, timedelta, timezone
import asyncio
import os
from types import SimpleNamespace
import unittest
from unittest.mock import patch
import uuid

import httpx
from sqlalchemy import text
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine

from app.core.config import settings
from app.core.database import get_async_session
from app.core.security import create_access_token
from app.funnel_cli import reconcile, REPORTS
from app.main import app
from app.models.user import User
from app.models.organization import Organization, OrganizationMember
from app.models.survey import SurveyProject
from app.schemas.survey import CreateSurveyRequest, UpdateSurveyRequest, SubmitSurveyRequest
from app.services import author_funnel as funnel, metrika_export as exporter, survey_service

DB = os.getenv("FUNNEL_TEST_DATABASE_URL")
PAGES = [{"fields": [{"id": "q1", "type": "shortText", "label": "Вопрос", "required": True}]}]
NOW = datetime.now(timezone.utc)
SINCE = NOW - timedelta(days=1)


def person():
    return User(first_name="Test", last_name="Author", full_name="Test Author",
                phone_number="", password_hash="!", email=f"{uuid.uuid4().hex}@example.com")


@unittest.skipUnless(DB, "Requires FUNNEL_TEST_DATABASE_URL")
class FunnelTests(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        engine = create_async_engine(DB)
        self.addAsyncCleanup(engine.dispose)
        connection = await engine.connect()
        self.addAsyncCleanup(connection.close)
        transaction = await connection.begin()
        self.addAsyncCleanup(transaction.rollback)
        self.sessions = async_sessionmaker(connection, expire_on_commit=False, join_transaction_mode="create_savepoint")
        self.addCleanup(patch.stopall)
        for key, value in dict(BILLING_ENABLED=False, SMTP_HOST="", METRIKA_COUNTER_ID=123,
                               METRIKA_TOKEN="", METRIKA_INTERNAL_EMAILS=[]).items():
            patch.object(settings, key, value).start()

        async def db():
            async with self.sessions() as session:
                yield session

        app.dependency_overrides[get_async_session] = db
        self.addCleanup(app.dependency_overrides.pop, get_async_session)
        self.api = httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url="https://surveys.svodservice.ru")
        self.addAsyncCleanup(self.api.aclose)
        self.s = self.sessions()
        self.addAsyncCleanup(self.s.close)

    async def create(self, client="12345"):
        user = person()
        self.s.add(user)
        await funnel.register(self.s, user)
        await self.s.execute(text("UPDATE analytics_authors SET client_id=:cid WHERE user_id=:uid"),
                             {"uid": user.id, "cid": client})
        await self.s.commit()
        return user

    async def stages(self, uid):
        return (await self.s.scalars(text("SELECT stage FROM analytics_events WHERE user_id=:uid ORDER BY stage"),
                                     {"uid": uid})).all()

    async def test_concurrent_events(self):
        engine = create_async_engine(DB)
        self.addAsyncCleanup(engine.dispose)
        sessions = async_sessionmaker(engine, expire_on_commit=False)
        async with sessions() as session:
            user = person()
            session.add(user)
            await funnel.register(session, user)
            await session.commit()

        async def submit():
            async with sessions() as session:
                await funnel.record(session, user.id, 7, survey=SimpleNamespace(id=uuid.uuid4()))
                await session.commit()
        try:
            await asyncio.gather(submit(), submit())
            self.assertEqual(await self.stages(user.id), [4,7])
        finally:
            async with sessions() as session:
                await session.execute(text("DELETE FROM users WHERE id=:uid"), {"uid":user.id})
                await session.commit()

    async def test_real_registration_transition_once_login_and_session_exclusion(self):
        key = uuid.uuid4().hex
        touch = dict(key=key, client_id="987654", entry="/", page="/articles/test/", button="register",
                     position="header", referrer="", first_at=NOW.isoformat(), source="direct")
        response = await self.api.post("/public/demo/transition", json=touch)
        self.assertEqual(response.status_code, 204, response.text)
        self.api.cookies.set("svod_transition", key, domain=".svodservice.ru")
        data = dict(first_name="Никита", last_name="Тестов", email=person().email,
                    password="test-pass-123", service="surveys")
        registered = await self.api.post("/auth/register", json=data)
        self.assertEqual(registered.status_code, 201, registered.text)
        self.assertNotIn("svod_transition", self.api.cookies)
        row = (await self.s.execute(text("SELECT * FROM analytics_authors WHERE client_id='987654'"))).one()
        self.assertEqual(row.touch["page"], touch["page"])
        self.assertEqual(await self.stages(row.user_id), [4])
        await self.s.execute(text("UPDATE users SET is_internal=true WHERE id=:uid"), {"uid": row.user_id})
        await self.s.commit()
        headers = {"Authorization": "Bearer " + registered.json()["access_token"]}
        status = await self.api.get("/auth/analytics-status", headers=headers)
        self.assertEqual(status.json(), {"excluded": True})
        self.assertEqual(self.api.cookies.get("svod_internal"), "1")
        await self.api.post("/auth/analytics-exclusion?enabled=false", headers=headers)
        self.assertNotIn("svod_internal", self.api.cookies)
        self.assertFalse((await self.api.get("/auth/analytics-status", headers=headers)).json()["excluded"])
        # A fresh transition followed by a login is discarded, never reused for another signup.
        key = uuid.uuid4().hex
        touch["key"] = key
        self.assertEqual((await self.api.post("/public/demo/transition", json=touch)).status_code, 204)
        self.api.cookies.set("svod_transition", key, domain=".svodservice.ru")
        for _ in range(2):
            self.assertEqual((await self.api.post("/auth/login", json=data)).status_code, 200)
        self.assertNotIn("svod_transition", self.api.cookies)
        self.assertFalse(await self.s.scalar(text("SELECT count(*) FROM analytics_transitions WHERE key_hash=:key"),
                                             {"key": funnel.digest(key)}))
        self.assertEqual(self.api.cookies.get("svod_internal"), "1")
        self.assertEqual(await self.stages(row.user_id), [4])
        self.assertFalse(await exporter.candidates(self.s, "offline_conversions", SINCE))

    async def test_content_teammate_publication_and_offline_response(self):
        user = await self.create(None)
        other = await self.create(None)
        org = Organization(name="Test", owner_user_id=user.id, service="surveys")
        self.s.add(org)
        await self.s.flush()
        self.s.add_all([OrganizationMember(organization_id=org.id, user_id=u.id, role_tag=role)
                        for u, role in [(user, "owner"), (other, "editor")]])
        project = SurveyProject(name="A", organization_id=org.id)
        self.s.add(project)
        await self.s.flush()
        payload = CreateSurveyRequest(name="Survey", organization_id=str(org.id), project_id=str(project.id))
        survey = await survey_service.create_survey(self.s, user, payload)
        self.assertEqual(await self.stages(user.id), [4])
        await survey_service.update_survey(self.s, user, survey.id,
            UpdateSurveyRequest(name="Survey", pages=PAGES, creation_method="ai"))
        for state in ("open", "closed", "open"):
            await survey_service.set_status(self.s, other, survey.id, state)
        submit = SubmitSurveyRequest(answers={"q1": "ok"})
        for viewer in (user, other):
            ctx = funnel.browser.set(funnel.Browser(False, "", create_access_token(str(viewer.id)), False))
            try:
                await survey_service.submit_public_response(self.s, survey.public_token, submit)
            finally:
                funnel.browser.reset(ctx)
        self.assertEqual(await self.stages(user.id), [4,5,6])
        for _ in range(2):
            await survey_service.submit_public_response(self.s, survey.public_token, submit)
        self.assertEqual(await self.stages(user.id), [4,5,6,7])
        self.assertEqual(await self.stages(other.id), [4])
        row = (await self.s.execute(text("""
            SELECT * FROM analytics_events JOIN analytics_authors USING(user_id)
            WHERE user_id=:uid AND stage=5
        """), {"uid": user.id})).one()
        self.assertEqual(row.method, "ai")
        self.assertTrue(row.first_form_published_at and row.first_form_response_at)
        self.assertFalse(await exporter.candidates(self.s, "offline_conversions", SINCE))

    async def test_exclusion_at_source_and_before_delivery(self):
        user = await self.create()
        uid = user.id
        survey = SimpleNamespace(id=uuid.uuid4(), creation_method="ai", created_by_user_id=uid)
        await funnel.record(self.s, uid, 5, survey=survey)
        ctx = funnel.browser.set(funnel.Browser(True, "", "", False))
        try:
            await funnel.external_response(self.s, survey, SimpleNamespace(submitted_at=NOW))
        finally:
            funnel.browser.reset(ctx)
        self.assertEqual(await self.stages(uid), [4,5])
        self.assertEqual(len(await exporter.candidates(self.s, "user_params", SINCE)), 1)
        await self.s.execute(text("UPDATE users SET is_internal=true WHERE id=:uid"), {"uid":uid})
        for kind in exporter.COLUMNS:
            self.assertFalse(await exporter.candidates(self.s, kind, SINCE))

    async def test_first_purchase_and_two_independent_batches(self):
        user = await self.create()
        provider = SimpleNamespace(is_test=False, paid=True, currency="RUB", amount_kopecks=9900,
                                   captured_at=NOW.isoformat())
        payment = SimpleNamespace(user_id=user.id, id=uuid.uuid4(), term="one_off", plan_code="pack",
            amount_kopecks=9900, currency="RUB", paid_at=NOW, is_test=False, analytics_excluded=False)
        await funnel.purchase(self.s, payment, provider)
        await funnel.purchase(self.s, payment, provider)
        payment.id, payment.term = uuid.uuid4(), "month"
        await funnel.purchase(self.s, payment, provider)
        self.assertEqual(await self.stages(user.id), [4,8])
        seen = []
        def mock(req):
            seen.append(req)
            status = "PROCESSED" if req.method == "GET" else "UPLOADED"
            return httpx.Response(200, json={"uploading": {"id": 321, "status": status}})
        async with httpx.AsyncClient(transport=httpx.MockTransport(mock)) as client:
            await exporter.run(self.s, client, SINCE)
            await exporter.run(self.s, client, SINCE)
        self.assertEqual([r.method for r in seen], ["POST","POST","POST","GET","GET"])
        self.assertIn(f"12345,first_payment,{int(NOW.timestamp())},99.00,RUB".encode(), seen[0].content)
        self.assertIn(b"12345,first_payment_type,package", seen[1].content)
        self.assertTrue(seen[2].url.path.endswith("/321/confirm"))
        for report in REPORTS.values():
            await self.s.execute(text(report))

    async def test_uncertain_upload_rollback_and_shared_browser(self):
        user = await self.create()
        survey = SimpleNamespace(id=uuid.uuid4(), creation_method="manual")
        uid = user.id
        await funnel.record(self.s, uid, 5, survey=survey)
        await self.s.rollback()
        self.assertEqual(await self.stages(uid), [4])
        await self.create()
        for method in ("demo","mcp","template","ai","manual"):
            survey.creation_method = method
            await funnel.record(self.s, uid, 5, survey=survey)
        self.assertFalse(await exporter.candidates(self.s, "user_params", SINCE))
        self.assertEqual(await self.s.scalar(text("SELECT method FROM analytics_events WHERE stage=5")), "demo")
        async with httpx.AsyncClient(transport=httpx.MockTransport(lambda req: httpx.Response(503))) as client:
            with self.assertRaises(httpx.HTTPStatusError):
                await exporter.send(self.s, client, "offline_conversions", SINCE)
            self.assertFalse(await exporter.candidates(self.s, "offline_conversions", SINCE))
            self.assertEqual(await self.s.scalar(text("SELECT status FROM analytics_batches")), "review")

    async def test_methods_and_internal_registration(self):
        for method in ("demo","mcp","template","ai","manual"):
            user = await self.create(None)
            survey = SimpleNamespace(id=uuid.uuid4(), creation_method=method)
            await funnel.record(self.s, user.id, 5, survey=survey)
            await funnel.record(self.s, user.id, 5, survey=SimpleNamespace(id=uuid.uuid4(), creation_method="unknown"))
            self.assertEqual(await self.s.scalar(text("""
                SELECT method FROM analytics_events WHERE user_id=:uid AND stage=5
            """), {"uid":user.id}), method)
        staff = person()
        self.s.add(staff)
        settings.METRIKA_INTERNAL_EMAILS = [staff.email]
        await funnel.register(self.s, staff)
        self.assertTrue(staff.is_internal)
        self.assertTrue(await self.s.scalar(text("""
            SELECT excluded FROM analytics_events WHERE user_id=:uid AND stage=4
        """), {"uid":staff.id}))

    async def test_legacy_backfill_does_not_export(self):
        old = person()
        self.s.add(old)
        await self.s.flush()
        await reconcile(self.s)
        await self.s.commit()
        await funnel.record(self.s, old.id, 6, survey=SimpleNamespace(id=uuid.uuid4()))
        await self.s.commit()
        self.assertEqual(await self.stages(old.id), [4,6])
        self.assertFalse(await exporter.candidates(self.s, "offline_conversions", SINCE))
