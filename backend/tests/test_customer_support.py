import asyncio
import os
import unittest
from datetime import datetime, timedelta
from types import SimpleNamespace
from unittest.mock import AsyncMock, patch
from uuid import uuid4

import httpx
from app.core.config import settings
from app.core.database import async_session_factory as session
from app.core.database import engine
from app.core.security import create_access_token
from app.main import app
from app.models.organization import Organization, OrganizationMember
from app.models.payment import Payment
from app.models.subscription import Subscription
from app.models.support import (
    Audit,
    Outbox,
    RefundRequest,
    SupportSession,
    now,
)
from app.models.survey import Survey, SurveyProject, SurveyResponse
from app.models.user import User
from app.services import payment_service
from app.services import support_telegram as tg
from app.services import yookassa_client as yoo
from app.services.support_common import MSK, overdue_cutoff, working_seconds
from app.support_worker import deliver
from sqlalchemy import func, select


class Hours(unittest.TestCase):
    def test_hours(self):
        day = datetime(2026, 12, 16, tzinfo=MSK)
        start = day + timedelta(hours=1)
        close = day + timedelta(hours=17)
        self.assertEqual(
            working_seconds(start), working_seconds(start - timedelta(minutes=1))
        )
        self.assertEqual(
            working_seconds(close), working_seconds(close + timedelta(hours=2))
        )
        tomorrow = day + timedelta(hours=28)
        self.assertEqual(overdue_cutoff(tomorrow), day + timedelta(hours=16))
        self.assertEqual(
            working_seconds(tomorrow) - working_seconds(day + timedelta(hours=16)),
            14400,
        )


def uid():
    return str(uuid4())


@unittest.skipUnless(
    os.getenv("DATABASE_URL", "").split("/")[-1].startswith("svod_support_test_"),
    "requires isolated migrated svod_support_test_* database",
)
class Flows(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        patcher = patch.multiple(
            settings,
            SUPPORT_ADMIN_IDS="*",
            SUPPORT_PAYMENTS=True,
            SUPPORT_REFUNDS=True,
            SUPPORT_VIEW=True,
            SUPPORT_TELEGRAM=True,
            SUPPORT_BOT_TOKEN="mock",
            TEAM_BILLING_ENABLED=True,
            BILLING_ENABLED=True,
        )
        patcher.start()
        self.addCleanup(patcher.stop)
        self.client = httpx.AsyncClient(
            transport=httpx.ASGITransport(app=app), base_url="http://test"
        )
        async with session.begin() as db:
            users = [
                User(
                    email=uid() + "@test.local",
                    first_name="Иван",
                    last_name="Тест",
                    full_name="Иван Тест",
                    phone_number="",
                    password_hash="!",
                    role=role,
                )
                for role in ("admin", "user", "admin", "user")
            ]
            db.add_all(users)
            await db.flush()
            self.admin, self.customer, self.second, self.other = users
            self.teams = []
            for role in ("owner", "reader"):
                org = Organization(
                    name=role,
                    owner_user_id=self.customer.id
                    if role == "owner"
                    else self.other.id,
                    service="surveys",
                )
                db.add(org)
                await db.flush()
                db.add(
                    OrganizationMember(
                        organization_id=org.id, user_id=self.customer.id, role_tag=role
                    )
                )
                self.teams.append(org.id)
            project = SurveyProject(organization_id=self.teams[0], name="project")
            db.add(project)
            await db.flush()
            self.survey = Survey(
                organization_id=self.teams[0],
                created_by_user_id=self.customer.id,
                project_id=project.id,
                public_token=uid(),
                name="survey",
                pages=[
                    dict(
                        id="p",
                        fields=[
                            dict(id="f", type="longText", label="q", value="PRIVATE")
                        ],
                    )
                ],
            )
            db.add(self.survey)
            await db.flush()
            db.add(SurveyResponse(survey_id=self.survey.id, answers={"f": "PRIVATE"}))
            self.p = Payment(
                user_id=self.customer.id,
                purchase_model="team",
                organization_id=self.teams[0],
                payer_email=self.customer.email,
                provider_payment_id=uid(),
                idempotence_key=uid(),
                plan_code="plus",
                term="month",
                days=30,
                amount_kopecks=150000,
                status="succeeded",
                paid_at=now(),
                applied_at=now(),
            )
            db.add(self.p)
        self.path = f"/billing/payments/{self.p.id}/refund-requests"
        self.form = dict(full_name="Тест", reason="duplicate", key=uid())
        self.remote = yoo.ProviderPayment(
            self.p.provider_payment_id,
            "succeeded",
            True,
            150000,
            "RUB",
            None,
            0,
            False,
            None,
            {},
        )

    async def asyncTearDown(self):
        await self.client.aclose()
        await engine.dispose()

    async def call(self, path, body=None, user=None, status=200, **headers):
        auth = create_access_token(str((user or self.admin).id))
        r = await self.client.request(
            "GET" if body is None else "POST",
            path,
            headers={"Authorization": "Bearer " + auth, **headers},
            json=body,
        )
        self.assertEqual(r.status_code, status, r.text[:900])
        return r.json()

    async def test_team_plans_from_owner_card(self):
        path = f"/admin/users/{self.customer.id}"
        details = await self.call(path)
        self.assertEqual([o["kind"] for o in details["team_plans"]], ["plus", "pro"])
        grant = path + "/subscription"
        request = dict(organization_id=str(self.teams[0]), plan="plus", term="month",
                       expected_period_end=None, note="support case")
        await self.call(grant, request, user=self.customer, status=403)
        await self.call(grant, {**request, "organization_id": str(self.teams[1])}, status=404)
        await self.call(grant, {"plan": "researcher", "days": 30}, status=422)
        await self.call(grant, {**request, "plan": "pack"}, status=422)
        await self.call(grant, {**request, "term": "week"}, status=422)
        granted = await self.call(grant, request)
        team = granted["teams"][0]
        self.assertEqual((team["plan_code"], team["plan_tokens"]), ("plus", 2_000_000))
        self.assertEqual(granted["user"]["plan_code"], "plus")
        self.assertEqual(granted["subscription"]["plan_code"], "start")
        self.assertIsNone(granted["teams"][1]["plan_code"])
        event = next(e for e in granted["events"] if e["kind"] == "team_plan_granted")
        self.assertEqual(event["actor_user_id"], str(self.admin.id))
        self.assertEqual(event["payload"]["note"], "support case")
        await self.call(grant, request, status=409)
        request["expected_period_end"] = team["plan_ends_at"]
        await self.call(grant, {**request, "plan": "pro"}, status=409)
        renewed = await self.call(grant, request)
        self.assertEqual(datetime.fromisoformat(renewed["teams"][0]["plan_ends_at"]),
                         datetime.fromisoformat(team["plan_ends_at"]) + timedelta(days=30))
        paid = await self.call("/admin/users?tier=paid&sort=plan_ends_at&q=" + self.customer.email)
        self.assertEqual(paid["items"][0]["plan_code"], "plus")
        free = await self.call("/admin/users?tier=free&q=" + self.customer.email)
        self.assertEqual(free["total"], 0)
        self.assertGreaterEqual((await self.call("/admin/stats"))["plans"]["paid"], 1)

    async def test_team_pro_year_is_scoped_to_the_chosen_workspace(self):
        async with session.begin() as db:
            team = Organization(name="Second", service="surveys", owner_user_id=self.customer.id)
            db.add(team)
            await db.flush()
            db.add(OrganizationMember(organization_id=team.id, user_id=self.customer.id, role_tag="owner"))
        detail = await self.call(f"/admin/users/{self.customer.id}/subscription", dict(
            organization_id=str(team.id), plan="pro", term="year", expected_period_end=None,
        ))
        teams = {t["id"]: t for t in detail["teams"]}
        self.assertIsNone(teams[str(self.teams[0])]["plan_code"])
        pro = teams[str(team.id)]
        self.assertEqual((pro["plan_code"], pro["plan_quota"]), ("pro", 6_000_000))
        self.assertGreater(datetime.fromisoformat(pro["plan_ends_at"]), now() + timedelta(days=364))

    async def test_private_view(self):
        start = f"/admin/users/{self.customer.id}/support-sessions"
        await self.call(
            f"/admin/users/{self.second.id}/support-sessions",
            {"reason": "test"},
            status=403,
        )
        token = create_access_token(str(self.admin.id), timedelta(hours=2))
        with patch(__name__ + ".create_access_token", return_value=token):
            s = await self.call(start, {"reason": "test"})
            h = {"X-Support-Session": s["session"]}
            url = "/admin/support-view/"
            for i, role in enumerate(("owner", "reader")):
                info = await self.call(
                    url + f"surveys?organization_id={self.teams[i]}", **h
                )
                self.assertEqual(info["role"], role)
            await self.call(
                url
                + f"survey?survey_id={self.survey.id}&organization_id={self.teams[1]}",
                status=404,
                **h,
            )
            for section in ("survey", "results", "profile"):
                info = await self.call(
                    url
                    + f"{section}?survey_id={self.survey.id}&organization_id={self.teams[0]}",
                    **h,
                )
                for data in ("PRIVATE", self.survey.public_token, self.customer.email):
                    self.assertNotIn(data, str(info))
            async with session.begin() as db:
                row = await db.get(SupportSession, s["id"])
                row.expires_at = now() - timedelta(seconds=5)
            await self.call(url + "session", status=410, **h)
            await self.call("/admin/support")

    async def test_read_only_workspace(self):
        token = create_access_token(str(self.admin.id), timedelta(hours=2))
        with patch(__name__ + ".create_access_token", return_value=token):
            s = await self.call(f"/admin/users/{self.customer.id}/support-sessions", {"reason": "case"})
            h = {"X-Support-Session": s["session"]}
            url = "/admin/support-view/workspace?screen="
            team = f"&organization_id={self.teams[0]}"
            survey = f"&survey_id={self.survey.id}"
            project = f"&project_id={self.survey.project_id}"
            for screen in (
                "account", "teams", "subscription", "plans", "templates", "methodologies",
                "billing" + team, "members" + team, "projects" + team, "project" + team + project,
                "counts" + team, "list" + team, "detail" + team + survey, "analytics" + team + survey,
            ):
                data = (await self.call(url + screen, **h))["payload"]
                for private in (self.survey.public_token, self.customer.email):
                    self.assertNotIn(private, str(data))
                if not screen.startswith("analytics"):
                    self.assertNotIn("PRIVATE", str(data))
                if screen == "account":
                    self.assertEqual(data["id"], str(self.customer.id))
                if screen == "teams":
                    self.assertEqual({org["my_role"] for org in data}, {"owner", "reader"})
                if screen == "list" + team:
                    self.assertEqual(data[0]["id"], str(self.survey.id))
                    self.assertEqual(data[0]["author"]["id"], str(self.customer.id))
                if screen == "analytics" + team + survey:
                    self.assertEqual(data["total"], 1)
                    self.assertEqual(data["questions"][0]["samples"], ["PRIVATE"])
            await self.call(url + "detail" + survey + f"&organization_id={self.teams[1]}", status=404, **h)
            await self.call(url + "list&organization_id=" + uid(), status=404, **h)
            await self.call(url + "responses" + team + survey + "&limit=201", status=422, **h)
            await self.call(url + "export" + team + survey, status=404, **h)
            for method, path in (
                ("GET", f"/surveys/{self.survey.id}/responses"),
                ("POST", "/organizations/default"),
                ("PUT", f"/surveys/{self.survey.id}"),
                ("DELETE", f"/surveys/{self.survey.id}"),
                ("PATCH", url + "detail"),
            ):
                response = await self.client.request(method, path, headers={"Authorization": "Bearer " + token, **h})
                self.assertEqual(response.status_code, 403)
            async with session.begin() as db:
                self.assertIsNone(await db.scalar(select(Subscription).where(Subscription.user_id == self.customer.id)))
                self.assertEqual((await db.get(Survey, self.survey.id)).name, "survey")
                self.assertIsNotNone(await db.scalar(select(Audit).where(
                    Audit.event == "view.detail", Audit.object_id == s["id"]
                )))
            await self.call(f"/admin/support-sessions/{s['id']}/end", {}, **h)
            await self.call(url + "account", status=410, **h)

    async def test_archived_responses_follow_customer_access(self):
        async with session.begin() as db:
            row = await db.get(Survey, self.survey.id)
            row.status = "archived"
            row.ai_summary = {"bullets": ["Saved"], "responses_used": 1}
        token = create_access_token(str(self.admin.id), timedelta(hours=2))
        with patch(__name__ + ".create_access_token", return_value=token), patch.object(
            settings, "TEAM_BILLING_ENABLED", False
        ):
            s = await self.call(f"/admin/users/{self.customer.id}/support-sessions", {"reason": "case"})
            h = {"X-Support-Session": s["session"]}
            url = f"/admin/support-view/workspace?organization_id={self.teams[0]}&survey_id={row.id}&screen="
            async def read(screen):
                return (await self.call(url + screen, **h))["payload"]

            self.assertEqual((await read("projects"))[0]["surveys_count"], 1)
            self.assertEqual(await read("list"), [])
            self.assertEqual((await read("list&include_archived=true"))[0]["status"], "archived")
            page = await read("responses&limit=1&order=oldest&flagged=false")
            self.assertEqual(page["total"], 1)
            self.assertEqual((await read("responses&offset=1"))["items"], [])
            self.assertEqual((await read("responses&flagged=true"))["total"], 0)
            rid = page["items"][0]["id"]
            detail = await read("response&response_id=" + rid)
            self.assertEqual(detail["answers"], {"f": "PRIVATE"})
            self.assertEqual(detail["questions"][0]["label"], "q")
            self.assertEqual((await read("summary"))["bullets"], ["Saved"])
            self.assertEqual((await read("external"))["items"], [])
            answers = await read("answers&field_id=f&exclude_flagged=false")
            self.assertEqual(answers["items"][0]["text"], "PRIVATE")
            self.assertEqual(answers["items"][0]["response_id"], rid)
            self.assertEqual((await read("analytics"))["questions"][0]["samples"], ["PRIVATE"])
            await self.call(url + "response&response_id=" + uid(), status=404, **h)
            wrong_team = url.replace(str(self.teams[0]), str(self.teams[1]))
            for screen in ("analytics", "responses", "response&response_id=" + rid, "answers&field_id=f",
                           "crosstab&row=f&col=g", "summary", "external"):
                await self.call(wrong_team + screen, status=404, **h)
            async with session.begin() as db:
                self.assertIsNone(await db.scalar(select(Subscription).where(Subscription.user_id == self.customer.id)))
                audit = await db.scalar(select(Audit).where(Audit.event == "view.response", Audit.object_id == s["id"]))
                self.assertEqual(audit.reason, rid)
            await self.call(f"/admin/support-sessions/{s['id']}/end", {}, **h)
            await self.call(url + "responses", status=410, **h)

    async def test_workspace_rechecks_permissions(self):
        start = f"/admin/users/{self.customer.id}/support-sessions"
        await self.call(start, {"reason": "case"}, self.other, 403)
        await self.call(f"/admin/users/{self.admin.id}/support-sessions", {"reason": "case"}, status=403)
        token = create_access_token(str(self.admin.id), timedelta(hours=2))
        with patch(__name__ + ".create_access_token", return_value=token):
            s = await self.call(start, {"reason": "case"})
            h = {"X-Support-Session": s["session"]}
            url = "/admin/support-view/workspace?screen=account"
            with patch.object(settings, "SUPPORT_ADMIN_IDS", str(self.second.id)):
                await self.call(url, status=403, **h)
            async with session.begin() as db:
                user = await db.get(User, self.customer.id)
                user.is_active = False
            await self.call(url, status=410, **h)
            await self.call(start, {"reason": "case"}, status=403)

    async def test_refund(self):
        await self.call(self.path, self.form, self.other, 404)
        rows = await self.call("/billing/payments", user=self.customer)
        self.assertTrue(rows[0]["can_request_refund"])
        a, b = await asyncio.gather(
            *(self.call(self.path, self.form, self.customer) for _ in range(2))
        )
        self.assertEqual(a, b)
        await self.call(self.path, {**self.form, "key": uid()}, self.customer, 409)
        path = "/admin/refund-requests/" + a["id"]
        mail = await self.call(
            "/admin/refund-requests",
            {
                **self.form,
                "key": uid(),
                "payment_id": str(self.p.id),
                "submitted_at": (now() - timedelta(hours=2)).isoformat(),
            },
        )
        self.assertEqual(mail["id"], a["id"])
        command = {"action": "claim", "version": 2, "key": uid()}
        claimed = await self.call(path + "/actions", command)
        self.assertEqual(claimed, await self.call(path + "/actions", command))
        await self.call(path + "/actions", command, self.second, 409)

        async def act(version, action, **kw):
            return await self.call(
                path + "/actions", dict(version=version, action=action, key=uid(), **kw)
            )

        await act(3, "note", message="STAFF_ONLY")
        await act(4, "clarify", message="Уточните")
        mine = "/billing/refund-requests/" + a["id"]
        self.assertNotIn("STAFF_ONLY", str(await self.call(mine, user=self.customer)))
        await self.call(
            mine + "/replies",
            dict(key=uid(), version=5, message="Ответ"),
            self.customer,
        )
        with patch.object(yoo, "get_payment", return_value=self.remote):
            await act(6, "approve", amount_kopecks=40000, message="Частично за остаток")
        rid = uid()
        with patch.object(
            yoo,
            "get_refund",
            return_value=yoo.ProviderRefund(rid, uid(), 40000, "RUB", "succeeded"),
        ):
            self.assertEqual((await act(7, "link", refund_id=rid))["status"], "review")
        from dataclasses import replace

        with (
            patch.object(
                yoo,
                "get_refund",
                return_value=yoo.ProviderRefund(
                    rid, self.remote.id, 40000, "RUB", "succeeded"
                ),
            ),
            patch.object(
                yoo,
                "get_payment",
                return_value=replace(self.remote, refunded_kopecks=40000),
            ),
        ):
            self.assertEqual(
                (await act(8, "link", refund_id=rid, message="Сверено"))["status"],
                "completed",
            )
        results = await self.call("/admin/payments?q=" + str(self.p.id))
        self.assertEqual(results["totals"][0]["net_kopecks"], 110000)
        await self.call("/admin/payments/" + str(self.p.id))
        await self.call("/admin/refund-requests")
        route = "/admin/support-audit?event=refund.claim&channel=web"
        audit = await self.call(route + f"&search=№В-{a['number']}")
        self.assertEqual(audit["total"], 1)
        row = audit["items"][0]
        self.assertEqual(row["ticket_number"], a["number"])
        self.assertEqual(row["actor_name"], self.admin.full_name)
        self.assertEqual(row["customer_name"], self.customer.full_name)
        self.assertEqual(
            (await self.call(route + "&search=" + row["request_id"])), audit
        )
        self.assertEqual(
            (await self.call(route + "&search=Иван&object_id=" + a["id"])), audit
        )
        self.assertNotIn(
            "STAFF_ONLY", str(await self.call("/admin/support-audit?search=" + a["id"]))
        )
        await self.call(route, user=self.customer, status=403)
        await self.call("/admin/deliveries")

    async def test_before_grant(self):
        from dataclasses import replace

        async with session.begin() as db:
            p = await db.get(Payment, self.p.id)
            p.applied_at = p.paid_at = None
            p.status = "pending"
        for _ in range(2):
            async with session.begin() as db:
                result = await payment_service.settle(
                    db, replace(self.remote, refunded_kopecks=150000)
                )
                self.assertIsNone(result.payment.applied_at)
                self.assertEqual(result.payment.failure_reason, "refunded_before_grant")
        async with session() as db:
            self.assertEqual(
                await db.scalar(
                    select(func.count())
                    .select_from(Audit)
                    .where(
                        Audit.object_id == self.p.id, Audit.event == "payment.received"
                    )
                ),
                1,
            )

    async def test_bot(self):
        tid = uuid4().int % 10000000000 + 1
        code = (await self.call("/admin/telegram/code", {}))["code"]

        def update(text="", key=None, chat="private"):
            person = SimpleNamespace(id=tid)
            msg = SimpleNamespace(
                text=text, from_user=person, chat=SimpleNamespace(id=tid, type=chat)
            )
            return SimpleNamespace(
                message=msg,
                callback_query=SimpleNamespace(data=key, from_user=person, message=msg)
                if key
                else None,
            )

        async with session.begin() as db:
            self.assertIsNone(await tg.handle(db, update(code, chat="group")))
            self.assertIn(str(tid), (await tg.handle(db, update(code)))[1])
        await self.call("/admin/telegram/confirm", {"telegram_id": tid})
        async with session.begin() as db:
            _, _, markup = await tg.handle(db, update("/start"))
            key = markup.inline_keyboard[0][0].callback_data
        async with session.begin() as db:
            self.assertIn("Сводка", (await tg.handle(db, update(key=key)))[1])
            self.assertIn("устарела", (await tg.handle(db, update(key=key)))[1])
        from app.models.support import TelegramLink

        ticket = await self.call(
            self.path, {**self.form, "comment": "SECRET"}, self.customer
        )
        async with session.begin() as db:
            link = await db.scalar(
                select(TelegramLink).where(TelegramLink.admin_id == self.admin.id)
            )
            for screen in tg.MENU:
                await tg.screen(db, link, self.admin, {"screen": screen})
            card, buttons = await tg.screen(
                db, link, self.admin, {"screen": "ticket", "id": ticket["id"]}
            )
            self.assertNotIn("SECRET", card)
            self.assertNotIn(self.customer.email, card)

        async def press(buttons, label):
            key = next(
                b.callback_data
                for row in buttons.inline_keyboard
                for b in row
                if b.text == label
            )
            async with session.begin() as db:
                return await tg.handle(db, update(key=key))

        _, _, buttons = await press(buttons, "Взять в работу")
        _, text, buttons = await press(buttons, "Уточнить")
        self.assertIn("Уточните, пожалуйста", text)
        _, text, _ = await press(buttons, "Подтвердить отправку")
        self.assertIn("Ждём клиента", text)
        await press(buttons, "Подтвердить отправку")
        data = await self.call(
            "/billing/refund-requests/" + ticket["id"], user=self.customer
        )
        self.assertEqual(sum(e["action"] == "clarify" for e in data["events"]), 1)
        from app.models.support import BotState
        from app.support_bot import process_update

        async with session.begin() as db:
            telegram_update = update("/start")
            telegram_update.update_id = 13
            marker = "offset:" + uid()
            self.assertIsNotNone(await process_update(db, marker, telegram_update))
            self.assertIsNone(await process_update(db, marker, telegram_update))
            self.assertEqual((await db.get(BotState, marker)).value, 14)
        await self.call("/admin/telegram/revoke", {})
        async with session.begin() as db:
            self.assertIsNone(await tg.handle(db, update(key=key)))

    async def test_retries(self):
        async with session() as db:
            with patch("app.support_worker.send", AsyncMock(side_effect=RuntimeError)):
                db.add(
                    Outbox(
                        channel="email",
                        event_key=uid(),
                        recipient=uid(),
                        payload={},
                        next_try=datetime(2000, 1, 1, tzinfo=MSK),
                    )
                )
                self.assertTrue(await deliver(db, None))
                row = await db.scalar(select(Outbox).where(Outbox.attempts == 1))
                self.assertIsNotNone(row.next_try)
                self.assertEqual(row.result, "pending")
                for _ in range(4):
                    row.next_try = datetime(2000, 1, 1, tzinfo=MSK)
                    self.assertTrue(await deliver(db, None))
                self.assertEqual(row.attempts, 5)
                self.assertEqual(row.result, "failed")
                self.assertIsNone(row.next_try)
            await db.rollback()

    async def test_failed_grant_and_repeated_confirmation(self):
        async with session.begin() as db:
            p = await db.get(Payment, self.p.id)
            p.applied_at = p.paid_at = None
            p.status = "pending"

        async def fail(db, p, ts):
            db.add(Audit(event="rolled_back", object_id=p.id))
            await db.flush()
            raise RuntimeError("failed")

        async def settle():
            async with session.begin() as db:
                return await payment_service.settle(db, self.remote)

        with patch.object(
            payment_service.team_billing_service, "apply_payment", side_effect=fail
        ):
            first = await settle()
            self.assertEqual(first.payment.failure_reason, "grant_failed")
        self.assertTrue(
            (await self.call("/billing/payments", user=self.customer))[0][
                "can_request_refund"
            ]
        )
        with patch.object(
            payment_service.team_billing_service,
            "apply_payment",
            new_callable=AsyncMock,
        ) as grant:
            await asyncio.gather(settle(), settle())
            grant.assert_awaited_once()
        async with session() as db:
            events = list(
                await db.scalars(
                    select(Audit.event).where(Audit.object_id == self.p.id)
                )
            )
            self.assertEqual(events.count("payment.received"), 1)
            self.assertNotIn("rolled_back", events)
            self.assertEqual(
                await db.scalar(
                    select(func.count())
                    .select_from(Outbox)
                    .where(
                        Outbox.event_key.in_(
                            [f"paid:{self.p.id}", f"grant_failed:{self.p.id}"]
                        )
                    )
                ),
                1,
            )

    async def test_flags_and_claim_race(self):
        async with session.begin() as db:
            p = await db.get(Payment, self.p.id)
            p.organization_id = self.teams[1]
        await self.call(self.path, self.form, self.customer, 403)
        self.assertFalse(
            (await self.call("/billing/payments", user=self.customer))[0][
                "can_request_refund"
            ]
        )
        async with session.begin() as db:
            p = await db.get(Payment, self.p.id)
            p.organization_id = None
        await self.call(self.path, self.form, self.customer, 403)
        async with session.begin() as db:
            p = await db.get(Payment, self.p.id)
            p.purchase_model = "personal"
        with patch.multiple(
            settings,
            SUPPORT_REFUNDS=False,
            SUPPORT_PAYMENTS=False,
            SUPPORT_VIEW=False,
            SUPPORT_TELEGRAM=False,
        ):
            await self.call(self.path, self.form, self.customer, 403)
            await self.call("/admin/payments", status=403)
            await self.call(
                f"/admin/users/{self.customer.id}/support-sessions",
                {"reason": "test"},
                status=403,
            )
            await self.call("/admin/telegram/code", {}, status=403)
        ticket = await self.call(self.path, self.form, self.customer)
        path = "/admin/refund-requests/" + ticket["id"] + "/actions"

        async def claim(user):
            return await self.client.post(
                path,
                json={"key": uid(), "version": 1, "action": "claim"},
                headers={
                    "Authorization": "Bearer " + create_access_token(str(user.id))
                },
            )

        responses = await asyncio.gather(claim(self.admin), claim(self.second))
        self.assertEqual(sorted(r.status_code for r in responses), [200, 409])
        owner = self.admin if responses[0].status_code == 200 else self.second
        with patch.object(settings, "SUPPORT_REFUNDS", False):
            await self.call(
                path, dict(key=uid(), version=2, action="reject"), owner, 422
            )
            await self.call(
                path,
                dict(key=uid(), version=2, action="reject", message="Обоснование"),
                owner,
            )
        await self.call(self.path, {**self.form, "key": uid()}, self.customer, 409)

    async def test_support_auth_and_log_out(self):
        token = create_access_token(str(self.admin.id), timedelta(minutes=33))
        with patch(__name__ + ".create_access_token", return_value=token):
            s = await self.call(
                f"/admin/users/{self.customer.id}/support-sessions", {"reason": "case"}
            )
        header = {"X-Support-Session": s["session"]}
        await self.call("/admin/support-view/session", status=410, **header)
        with patch(__name__ + ".create_access_token", return_value=token):
            r = await self.client.get(
                "/billing/payments",
                headers={**header, "Authorization": "Bearer " + token},
            )
            self.assertEqual(r.status_code, 403)
            await self.call("/admin/support-view/session", **header)
            await self.call("/admin/support-sessions/sign-out", {})
            await self.call("/admin/support-view/session", status=410, **header)

    async def test_pending_refund_and_external_confirmation(self):
        from dataclasses import replace

        from app.support_worker import check_refunds

        ticket = await self.call(self.path, self.form, self.customer)
        path = "/admin/refund-requests/" + ticket["id"]
        await self.call(path + "/actions", dict(key=uid(), version=1, action="claim"))
        with patch.object(yoo, "get_payment", return_value=self.remote):
            await self.call(
                path + "/actions",
                dict(
                    key=uid(),
                    version=2,
                    action="approve",
                    message="Расчёт",
                    amount_kopecks=40000,
                ),
            )
        rid = uid()
        with patch.object(yoo, "get_refund", side_effect=yoo.ProviderUnavailable()):
            r = await self.call(
                path + "/actions",
                dict(key=uid(), version=3, action="link", refund_id=rid),
            )
            self.assertEqual(r["status"], "pending")
        async with session.begin() as db:
            t = await db.get(RefundRequest, ticket["id"])
            t.next_check = now() - timedelta(minutes=1)
        with (
            patch.object(
                yoo,
                "get_payment",
                return_value=replace(self.remote, refunded_kopecks=40000),
            ),
            patch.object(
                yoo,
                "get_refund",
                return_value=yoo.ProviderRefund(
                    rid, self.remote.id, 40000, "RUB", "succeeded"
                ),
            ),
            patch.object(payment_service, "announce", new_callable=AsyncMock),
        ):
            for _ in range(2):
                async with session.begin() as db:
                    await payment_service.handle_notification(
                        db,
                        dict(
                            type="notification",
                            event="refund.succeeded",
                            object=dict(id=rid, payment_id=self.remote.id),
                        ),
                    )
            await check_refunds()
        self.assertEqual((await self.call(path))["status"], "completed")
        detail = await self.call("/admin/payments/" + str(self.p.id))
        self.assertEqual(detail["refunded_kopecks"], 40000)
        self.assertEqual(len(detail["refunds"]), 1)
        self.assertIsNone(detail["team_review_by"])
        await self.call(
            "/admin/payments/" + str(self.p.id) + "/team-review",
            dict(reason="Проверено"),
        )
        await self.call(self.path, {**self.form, "key": uid()}, self.customer)
