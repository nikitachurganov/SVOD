import csv
import io
import unittest
import uuid
from datetime import datetime, timezone
from types import SimpleNamespace
from unittest.mock import AsyncMock, MagicMock, patch

from fastapi import HTTPException
from sqlalchemy import create_engine
from sqlalchemy.dialects import postgresql

from app.api.routes import admin, surveys
from app.constants.billing_plans import FEATURE_CSV_EXPORT, PACK
from app.repositories import admin_repository
from app.services import admin_diagnostics as diagnostics


class DiagnosticTests(unittest.IsolatedAsyncioTestCase):
    def setUp(self):
        self.session = MagicMock()
        self.session.commit = AsyncMock()
        self.session.begin_nested = AsyncMock(return_value=AsyncMock())
        self.actor = SimpleNamespace(id=uuid.uuid4(), email="admin@example.invalid")
        self.target = SimpleNamespace(id=uuid.uuid4(), is_active=True)
        self.row = dict(id=uuid.uuid4(), name="Учёба", team_name="А", role="reader",
                        status="archived", project_name="Добро пожаловать", organization_id=uuid.uuid4())

        def mock(module, name, result):
            return self.enterContext(patch.object(module, name, AsyncMock(return_value=result)))

        mock(admin_repository, "get_user", self.target)
        self.lookup = mock(admin_repository, "diagnostic_surveys", [self.row])
        self.access = mock(diagnostics.survey_service, "get_survey", SimpleNamespace(questions_count=12))
        self.responses = mock(diagnostics.survey_service, "list_responses", SimpleNamespace(total=16, flagged=2))
        self.analytics = mock(diagnostics.survey_service, "get_results", SimpleNamespace(
            total=16, used=14, excluded=2, model_dump=lambda **kw: {"text": "private-answer"},
        ))
        self.csv = mock(diagnostics.billing_guard, "ensure_feature", None)
        survey = SimpleNamespace(
            id=self.row["id"], organization_id=self.row["organization_id"], name=self.row["name"],
            pages=[{"fields": [{"id": "q", "type": "shortText", "label": "Вопрос"}]}],
        )
        self.member = mock(diagnostics.survey_service, "_get_for_member", survey)
        self.rows = mock(diagnostics.survey_service.survey_repository, "list_responses", [
            SimpleNamespace(submitted_at=datetime.now(timezone.utc), duration_seconds=10,
                            quality_flags={}, answers={"q": "private-csv-answer"}),
        ])
        self.entitlements = mock(diagnostics.billing_guard, "entitlements", SimpleNamespace(billing_enabled=False))
        self.subscription = mock(diagnostics.billing_repository, "get_subscription", SimpleNamespace(id=uuid.uuid4()))
        self.event = mock(diagnostics.billing_repository, "add_event", None)
        self.event.side_effect = lambda session, **kw: SimpleNamespace(
            **kw, id=uuid.uuid4(), created_at=datetime.now(timezone.utc),
        )

    async def diagnose(self):
        return await admin.run_diagnostics(self.target.id, self.row["id"], self.session, self.actor)

    async def test_report_uses_target_role_and_writes_only_audit(self):
        report = await self.diagnose()
        self.assertEqual([c.status for c in report.checks], ["ok"] * 4)
        self.assertEqual(report.survey.status, "archived")
        self.assertEqual(report.event.actor_user_id, self.actor.id)
        self.assertNotIn("private-answer", report.model_dump_json())
        self.assertNotIn("private-csv-answer", report.model_dump_json())
        self.assertIn("CSV сформирован", report.checks[3].message)
        self.member.assert_awaited_once_with(
            self.session, str(self.row["id"]), self.target, organization_id=self.row["organization_id"],
        )
        self.rows.assert_awaited_once_with(self.session, self.row["id"])
        self.assertNotIn("organization_id", report.model_dump_json())
        self.analytics.assert_awaited_once_with(
            self.session, self.target, str(self.row["id"]),
            exclude_flagged=True, organization_id=self.row["organization_id"],
        )
        self.assertEqual(self.session.begin_nested.return_value.rollback.await_count, 4)
        self.session.commit.assert_awaited_once()
        self.event.assert_awaited_once()

    async def test_pack_exports_all_archived_answers_and_reports_no_content(self):
        self.entitlements.return_value = SimpleNamespace(billing_enabled=True, plan=PACK)
        self.rows.return_value *= 16
        report = await self.diagnose()
        self.assertEqual(report.checks[3].message, "Файл CSV сформирован. Разовый пакет.")
        self.csv.assert_awaited_once_with(
            self.session, self.target, FEATURE_CSV_EXPORT, organization_id=self.row["organization_id"],
        )
        self.assertNotIn("private-csv-answer", report.model_dump_json())
        response = await surveys.export_responses_csv(str(self.row["id"]), self.session, self.target)
        self.assertTrue(response.headers["content-type"].startswith("text/csv"))
        self.assertIn("filename*=UTF-8''", response.headers["content-disposition"])
        self.assertTrue(response.body.startswith(b"\xef\xbb\xbf"))
        rows = list(csv.reader(io.StringIO(response.body.decode("utf-8-sig")), delimiter=";"))
        self.assertEqual(rows[0][-1], "Вопрос")
        self.assertEqual([row[-1] for row in rows[1:]], ["private-csv-answer"] * 16)

    async def test_membership_revoked_between_search_and_run(self):
        self.lookup.return_value = []
        with self.assertRaises(HTTPException) as exc:
            await self.diagnose()
        self.assertEqual(exc.exception.status_code, 404)
        self.access.assert_not_awaited()
        self.analytics.assert_not_awaited()
        self.session.commit.assert_not_awaited()

    async def test_inactive_account(self):
        self.target.is_active = False
        report = await self.diagnose()
        self.assertEqual([(c.key, c.status) for c in report.checks], [("access", "blocked")])
        self.responses.assert_not_awaited()
        self.csv.assert_not_awaited()

    async def test_survey_access_denied_blocks_all_downstream_checks(self):
        self.access.side_effect = HTTPException(403)
        report = await self.diagnose()
        self.assertEqual(report.checks[0].status, "blocked")
        self.analytics.assert_not_awaited()
        self.csv.assert_not_awaited()

    async def test_failures_are_independent_and_redacted(self):
        self.analytics.side_effect = ValueError("private-answer")
        self.csv.side_effect = HTTPException(402, detail="private-billing")
        with self.assertLogs(diagnostics.logger, level="WARNING") as logs:
            report = await self.diagnose()
        self.assertEqual([c.status for c in report.checks], ["ok", "ok", "error", "blocked"])
        self.assertIn("формат", report.checks[2].message)
        self.assertNotIn("private-", report.model_dump_json() + str(logs.output))
        self.assertEqual(report.event.payload["checks"]["analytics"], "error")
        self.rows.assert_not_awaited()

    async def test_csv_encoding_failure_after_successful_access_is_redacted(self):
        self.rows.return_value[0].answers["q"] = "private-csv-answer\ud800"
        with self.assertLogs(diagnostics.logger, level="WARNING") as logs:
            report = await self.diagnose()
        self.assertEqual([c.status for c in report.checks], ["ok", "ok", "ok", "error"])
        self.assertEqual(report.event.payload["checks"]["csv"], "error")
        self.assertNotIn("private-csv-answer", report.model_dump_json() + str(logs.output))

    async def test_invalid_json_and_no_subscription(self):
        self.analytics.return_value.model_dump = lambda **kw: {"value": float("nan")}
        self.subscription.return_value = None
        with self.assertLogs(diagnostics.logger, level="WARNING") as logs:
            report = await self.diagnose()
        self.assertIn(str(self.actor.id), str(logs.output))
        self.assertEqual(report.checks[2].status, "error")
        self.event.assert_not_awaited()


class SearchTests(unittest.IsolatedAsyncioTestCase):
    async def test_admin_counts_archived_survey_in_welcome_project_but_skips_sample(self):
        owner = uuid.uuid4()
        session = MagicMock()
        session.execute = AsyncMock(return_value=MagicMock())
        await admin_repository.survey_counts_by_owner(session, [owner])
        query = session.execute.await_args.args[0]
        with create_engine("sqlite://").connect() as db:
            db.exec_driver_sql("CREATE TABLE organizations (id TEXT, owner_user_id TEXT)")
            db.exec_driver_sql("CREATE TABLE survey_projects (id TEXT, name TEXT)")
            db.exec_driver_sql("CREATE TABLE surveys (id TEXT, organization_id TEXT, project_id TEXT, name TEXT, status TEXT)")
            db.exec_driver_sql("INSERT INTO organizations VALUES ('org', ?)", (owner.hex,))
            db.exec_driver_sql("INSERT INTO survey_projects VALUES ('project', 'Добро пожаловать')")
            db.exec_driver_sql("INSERT INTO surveys VALUES ('1','org','project','Учёба','archived'),"
                               "('2','org','project','Пример опроса: знакомство с СВОД','open')")
            self.assertEqual(db.execute(query).all(), [(owner, 1)])

    async def test_membership_query_includes_welcome_project_and_archive(self):
        session = MagicMock()
        session.execute = AsyncMock(return_value=MagicMock())
        await admin_repository.diagnostic_surveys(session, uuid.uuid4(), query="курс")
        sql = str(session.execute.await_args.args[0].compile(dialect=postgresql.dialect()))
        self.assertIn("organization_members.user_id =", sql)
        self.assertIn("organizations.service =", sql)
        self.assertNotIn("created_by_user_id", sql)
        self.assertNotIn("survey_projects.name !=", sql)
        self.assertNotIn("surveys.status =", sql)
        self.assertIn("LIMIT", sql)
