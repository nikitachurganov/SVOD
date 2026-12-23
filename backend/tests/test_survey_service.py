from __future__ import annotations

import unittest
import uuid
from datetime import datetime, timedelta, timezone
from types import SimpleNamespace
from unittest.mock import AsyncMock, MagicMock, patch

from fastapi import FastAPI, HTTPException
from fastapi.testclient import TestClient

from app.api.deps import get_async_session, get_current_user
from app.api.routes import surveys
from app.schemas.survey import CreateSurveyRequest, SubmitSurveyRequest
from app.services import survey_service

PAGES = [
    {
        "fields": [
            {"id": "q1", "type": "shortText", "label": "Тема", "required": True},
            {
                "id": "att",
                "type": "radio",
                "label": "Выберите «Согласен»",
                "required": True,
                "options": [{"id": "o1", "label": "Не согласен"}, {"id": "o2", "label": "Согласен"}],
                "config": {"attentionCheck": True, "attentionCorrect": "Согласен"},
            },
        ]
    }
]


def _survey(**overrides):
    data = dict(
        id=uuid.uuid4(),
        organization_id=uuid.uuid4(),
        organization=SimpleNamespace(name="Вуз"),
        author=None,
        created_by_user_id=uuid.uuid4(),
        name="Опрос",
        description=None,
        pages=PAGES,
        methodology_meta=None,
        status="open",
        public_token="tok",
        anonymous=True,
        closes_at=None,
        created_at=datetime.now(timezone.utc),
        updated_at=datetime.now(timezone.utc),
    )
    data.update(overrides)
    return SimpleNamespace(**data)


def _session():
    session = MagicMock()
    session.commit = AsyncMock()
    session.execute = AsyncMock()
    return session


class PublicSurveyTests(unittest.IsolatedAsyncioTestCase):
    async def _get(self, survey):
        with patch.object(survey_service.survey_repository, "get_by_token", AsyncMock(return_value=survey)):
            return await survey_service.get_public_survey(_session(), "tok")

    async def test_draft_and_missing_are_hidden(self):
        for survey in (None, _survey(status="draft"), _survey(status="archived")):
            with self.assertRaises(HTTPException) as ctx:
                await self._get(survey)
            self.assertEqual(ctx.exception.status_code, 404)

    async def test_closed_or_expired_is_gone(self):
        expired = _survey(closes_at=datetime.now(timezone.utc) - timedelta(minutes=1))
        for survey in (_survey(status="closed"), expired):
            with self.assertRaises(HTTPException) as ctx:
                await self._get(survey)
            self.assertEqual(ctx.exception.status_code, 410)

    async def test_public_payload_hides_correct_answer_and_org_when_anonymous(self):
        result = await self._get(_survey())
        self.assertIsNone(result.organization_name)
        self.assertNotIn("attentionCorrect", result.pages[0]["fields"][1]["config"])
        named = await self._get(_survey(anonymous=False))
        self.assertEqual(named.organization_name, "Вуз")


class SubmitTests(unittest.IsolatedAsyncioTestCase):
    async def _submit(self, survey, answers, duration=120):
        saved = {}

        async def add(session, response):
            saved["response"] = response
            response.id = uuid.uuid4()
            return response

        with patch.object(
            survey_service.survey_repository, "get_by_token", AsyncMock(return_value=survey)
        ), patch.object(survey_service.survey_repository, "add_response", add):
            await survey_service.submit_public_response(
                _session(), "tok", SubmitSurveyRequest(answers=answers, duration_seconds=duration)
            )
        return saved["response"]

    async def test_valid_submission_is_stored_with_flags(self):
        response = await self._submit(_survey(), {"q1": "ответ", "att": "o1", "junk": 1})
        self.assertEqual(response.answers, {"q1": "ответ", "att": "o1"})
        self.assertEqual(response.quality_flags, {"failed_attention_check": True})
        self.assertIsNone(response.respondent_meta)

    async def test_correct_attention_check_has_no_flags(self):
        response = await self._submit(_survey(), {"q1": "ответ", "att": "o2"})
        self.assertIsNone(response.quality_flags)

    async def test_required_missing_is_rejected(self):
        with self.assertRaises(HTTPException) as ctx:
            await self._submit(_survey(), {"att": "o2"})
        self.assertEqual(ctx.exception.status_code, 422)
        self.assertEqual(ctx.exception.detail["code"], "required_missing")
        self.assertEqual(ctx.exception.detail["missing"], ["Тема"])


class ResultsTests(unittest.IsolatedAsyncioTestCase):
    def setUp(self):
        self.user = SimpleNamespace(id=uuid.uuid4())
        self.survey = _survey(status="archived")
        self.enterContext(patch.object(survey_service.survey_repository, "get_by_id", return_value=self.survey))
        self.member = self.enterContext(patch.object(
            survey_service.organization_repository, "get_member", return_value=SimpleNamespace(role_tag="reader")
        ))
        self.rows = [
            SimpleNamespace(answers={"q1": "private text"}, quality_flags=None, duration_seconds=30)
            for _ in range(16)
        ]
        self.load = self.enterContext(patch.object(
            survey_service.billing_guard, "load_analysis",
            return_value=SimpleNamespace(rows=self.rows, exclude_flagged=True),
        ))

    async def results(self):
        return await survey_service.get_results(_session(), self.user, str(self.survey.id))

    async def test_archived_survey_with_16_responses_is_readable(self):
        with self.assertNoLogs(survey_service.logger):
            results = await self.results()
        self.assertEqual((results.total, results.used, results.questions[0].answered), (16, 16, 16))

    async def test_access_denied_is_not_an_aggregation_failure(self):
        self.member.return_value = None
        with self.assertLogs(survey_service.logger) as logs, self.assertRaises(HTTPException) as ctx:
            await self.results()
        self.assertEqual(ctx.exception.status_code, 403)
        self.assertIn("stage=access status=403", logs.output[0])
        self.assertNotIn(str(self.survey.id), logs.output[0])
        self.load.assert_not_awaited()

    def test_nonfinite_result_fails_at_serialization(self):
        app = FastAPI()
        app.include_router(surveys.router, prefix="/surveys")
        app.dependency_overrides[get_async_session] = _session
        app.dependency_overrides[get_current_user] = lambda: self.user
        self.survey.pages = [{"fields": [{"id": "q1", "type": "number"}]}]
        self.rows[0].answers = {"q1": "NaN"}
        with TestClient(app, raise_server_exceptions=False) as client, self.assertLogs(surveys.__name__) as logs:
            response = client.get(f"/surveys/{self.survey.id}/results?exclude_flagged=true")
        self.assertEqual(response.status_code, 500)
        self.assertIn("stage=serialize status=500 error=ValueError", logs.output[0])

    async def test_load_exception_is_preserved_without_logging_its_message(self):
        self.load.side_effect = TimeoutError("private data")
        with self.assertLogs(survey_service.logger) as logs, self.assertRaises(TimeoutError):
            await self.results()
        self.assertIn("stage=load_analysis status=500 error=TimeoutError", logs.output[0])
        self.assertNotIn("private", logs.output[0])

    async def test_aggregation_failure_counts_rows_without_logging_answers(self):
        self.enterContext(patch.object(
            survey_service.survey_results, "build_results", side_effect=ValueError(self.rows[0].answers)
        ))
        counter = survey_service.SURVEY_RESULTS_FAILURES.labels("aggregate", "500")
        before = counter._value.get()
        with self.assertLogs(survey_service.logger) as logs, self.assertRaises(ValueError):
            await self.results()
        self.assertEqual(counter._value.get(), before + 1)
        self.assertIn("stage=aggregate status=500", logs.output[0])
        self.assertIn("archived=True rows=16", logs.output[0])
        self.assertNotIn("private", logs.output[0])


class OwnerTests(unittest.IsolatedAsyncioTestCase):
    async def test_cannot_open_empty_survey(self):
        survey = _survey(status="draft", pages=[])
        user = SimpleNamespace(id=uuid.uuid4())
        with patch.object(
            survey_service.survey_repository, "get_by_id", AsyncMock(return_value=survey)
        ), patch.object(
            survey_service.organization_repository,
            "get_member",
            AsyncMock(return_value=SimpleNamespace(role_tag="editor")),
        ):
            with self.assertRaises(HTTPException) as ctx:
                await survey_service.set_status(_session(), user, str(survey.id), "open")
        self.assertEqual(ctx.exception.detail, "survey_has_no_questions")

    async def test_non_member_is_forbidden(self):
        survey = _survey()
        user = SimpleNamespace(id=uuid.uuid4())
        with patch.object(
            survey_service.survey_repository, "get_by_id", AsyncMock(return_value=survey)
        ), patch.object(
            survey_service.organization_repository, "get_member", AsyncMock(return_value=None)
        ):
            with self.assertRaises(HTTPException) as ctx:
                await survey_service.get_survey(_session(), user, str(survey.id))
        self.assertEqual(ctx.exception.status_code, 403)

    async def test_invalid_id_is_404(self):
        with self.assertRaises(HTTPException) as ctx:
            await survey_service.get_survey(_session(), SimpleNamespace(id=uuid.uuid4()), "not-a-uuid")
        self.assertEqual(ctx.exception.status_code, 404)


if __name__ == "__main__":
    unittest.main()
