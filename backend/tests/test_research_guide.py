import unittest
from unittest.mock import AsyncMock, patch
from uuid import uuid4
from types import SimpleNamespace

from fastapi import HTTPException
from pydantic import ValidationError

from app.services import research_guide
from fastapi.testclient import TestClient
from app.main import app
from app.api.deps import get_current_user
from app.core.database import get_async_session
from app.services import survey_service, ai_meter
from app.api.routes import screens


class ResearchGuideTests(unittest.IsolatedAsyncioTestCase):
    async def test_followup_and_supported_recommendation(self):
        messages = [research_guide.GuideMessage(role="user", content="Хочу проверить кнопку")]
        with patch.object(research_guide.openrouter_client, "post_chat_completion", new=AsyncMock(
            return_value='{"message":"Проверяем макет?","recommendation":null}'
        )) as model:
            answer = await research_guide.recommend(messages)
            self.assertIsNone(answer.recommendation)
            self.assertEqual(model.await_args.args[0][-1]["content"], messages[0].content)
        messages += [
            research_guide.GuideMessage(role="assistant", content=answer.message),
            research_guide.GuideMessage(role="user", content="Да"),
        ]
        with patch.object(research_guide.openrouter_client, "post_chat_completion", new=AsyncMock(
            return_value='{"message":"Подойдёт первый клик.","recommendation":"click"}'
        )):
            self.assertEqual((await research_guide.recommend(messages)).recommendation, "click")

    async def test_rejects_unknown_recommendation(self):
        with patch.object(research_guide.openrouter_client, "post_chat_completion", new=AsyncMock(
            return_value='{"message":"Готово","recommendation":"unknown"}'
        )):
            with self.assertRaises(HTTPException) as failure:
                await research_guide.recommend([research_guide.GuideMessage(role="user", content="Тест")])
            self.assertEqual(failure.exception.status_code, 502)

    def test_bounds_dialogue(self):
        with self.assertRaises(ValidationError):
            research_guide.GuideRequest(organization_id=uuid4(), messages=[])


class ResearchGuideRouteTests(unittest.TestCase):
    def setUp(self):
        self.user = SimpleNamespace(id=uuid4(), email_verified_at=True, ai_enabled=True)
        app.dependency_overrides[get_current_user] = lambda: self.user
        app.dependency_overrides[get_async_session] = lambda: object()
        self.addCleanup(app.dependency_overrides.clear)
        self.client = TestClient(app)
        self.addCleanup(self.client.close)
        self.organization = uuid4()
        self.member = self.enterContext(patch.object(survey_service, "_ensure_member", new=AsyncMock()))
        self.enterContext(patch.object(ai_meter, "check_service_budget", new=AsyncMock()))
        self.enterContext(patch.object(ai_meter, "_settle", new=AsyncMock()))
        self.model = self.enterContext(patch.object(
            research_guide.openrouter_client, "post_chat_completion",
            new=AsyncMock(return_value='{"message":"Первый клик","recommendation":"click"}'),
        ))

    def request(self):
        return self.client.post("/research/guide", json={
            "organization_id": str(self.organization),
            "messages": [{"role": "user", "content": "Проверить кнопку"}],
        })

    def test_requires_edit_permission_before_provider(self):
        self.member.side_effect = HTTPException(403, "Только чтение")
        self.assertEqual(self.request().status_code, 403)
        self.model.assert_not_awaited()

    def test_disabled_ai_and_rate_limit(self):
        self.user.ai_enabled = False
        self.assertEqual(self.request().status_code, 403)
        self.user.ai_enabled = True
        with patch.object(screens, "check_public_suggest_limit", return_value=False):
            self.assertEqual(self.request().status_code, 429)
        self.model.assert_not_awaited()

    def test_provider_failure_and_success(self):
        self.model.side_effect = RuntimeError("unavailable")
        self.assertEqual(self.request().status_code, 502)
        self.model.side_effect = None
        self.assertEqual(self.request().json()["recommendation"], "click")
