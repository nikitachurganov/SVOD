import json
import unittest
from types import SimpleNamespace
from unittest.mock import AsyncMock, MagicMock, patch
from uuid import uuid4

from fastapi import FastAPI
from fastapi.testclient import TestClient

from app.api.deps import get_current_user
from app.api.routes.surveys import templates_router
from app.core.database import get_async_session
from app.services import ai_meter, ai_usage, billing_guard, openrouter_client, survey_service


class TemplateRecommendationTests(unittest.TestCase):
    def setUp(self):
        app = FastAPI()
        app.include_router(templates_router, prefix="/survey-templates")
        self.user = SimpleNamespace(id=uuid4(), email_verified_at=True, ai_enabled=True)
        self.session = MagicMock()
        app.dependency_overrides[get_async_session] = lambda: self.session
        app.dependency_overrides[get_current_user] = lambda: self.user
        self.client = TestClient(app)
        self.addCleanup(self.client.close)
        self.org_id = uuid4()
        self.member = SimpleNamespace(role_tag="editor")
        self.member_lookup = self.enterContext(patch.object(
            survey_service.organization_repository, "get_member", new=AsyncMock(return_value=self.member),
        ))
        self.enterContext(patch.object(billing_guard, "entitlements", new=AsyncMock()))
        self.cap = self.enterContext(patch.object(billing_guard, "question_cap", return_value=None))
        self.llm = self.enterContext(patch.object(openrouter_client, "post_chat_completion", new=AsyncMock()))
        self.budget = self.enterContext(patch.object(ai_meter, "check_service_budget", new=AsyncMock()))
        reserve = self.enterContext(patch.object(ai_meter, "_reserve", new=AsyncMock()))
        self.addCleanup(reserve.assert_not_awaited)
        self.log = self.enterContext(patch.object(ai_meter.billing_repository, "add_ai_usage_log", new=AsyncMock()))
        factory = self.enterContext(patch.object(ai_meter, "async_session_factory"))
        factory.return_value.__aenter__.return_value = AsyncMock()

    def request(self, brief="  Узнать, порекомендуют ли нас клиенты  "):
        return self.client.post("/survey-templates/recommend", json={
            "organization_id": str(self.org_id), "brief": brief,
        })

    def test_only_real_templates_in_rank_order_without_charging(self):
        def completion(*args, **kwargs):
            ai_usage.record({"prompt_tokens": 110, "completion_tokens": 40}, "model")
            return self.llm.return_value

        self.llm.side_effect = completion
        self.llm.return_value = "```json\n" + json.dumps({"matches": [
            {"id": key, "reason": "Причина " + key, "name": "Неверное имя"}
            for key in ["unknown", "nps", "nps", "csat", "ces", "price"]
        ]}) + "\n```"
        response = self.request()
        self.assertEqual(response.status_code, 200)
        items = response.json()
        self.assertEqual([item["id"] for item in items], ["nps", "csat", "ces"])
        self.assertEqual(items[0]["reason"], "Причина nps")
        self.assertIn("NPS", items[0]["name"])
        self.assertEqual(items[0]["questions_count"], 2)
        self.member_lookup.assert_awaited_once_with(self.session, self.org_id, self.user.id)
        self.llm.assert_awaited_once()
        self.budget.assert_awaited_once()
        self.log.assert_awaited_once()
        self.assertIsNone(self.log.await_args.kwargs["charged_tokens"])
        self.assertEqual(self.log.await_args.kwargs["prompt_tokens"], 110)
        messages = self.llm.await_args.args[0]
        self.assertEqual(messages[-1], {"role": "user", "content": "Узнать, порекомендуют ли нас клиенты"})
        self.session.commit.assert_not_called()

    def test_limits_apply_to_catalog_and_results(self):
        self.cap.return_value = 5
        self.llm.return_value = '{"matches":[{"id":"ueq","reason":"a"},{"id":"ces","reason":"b"}]}'
        self.assertEqual([item["id"] for item in self.request().json()], ["ces"])
        self.assertNotIn('"ueq"', self.llm.await_args.args[0][0]["content"])

    def test_no_match_is_distinct_from_invalid_response(self):
        self.llm.return_value = '{"matches":[]}'
        self.assertEqual(self.request().json(), [])
        for invalid in ['{}', 'invalid', '{"matches":[{"id":"fake","reason":"wrong"}]}']:
            self.llm.return_value = invalid
            self.assertEqual(self.request().status_code, 502)
        self.llm.side_effect = RuntimeError("unavailable")
        self.assertEqual(self.request().status_code, 502)

    def test_input_and_permissions_checked_before_calling_ai(self):
        for text in ["  ", "x" * 2001]:
            self.assertEqual(self.request(text).status_code, 422)
        self.user.ai_enabled = False
        self.assertEqual(self.request().status_code, 403)
        self.user.ai_enabled = True
        self.member.role_tag = "reader"
        self.assertEqual(self.request().status_code, 403)
        self.member_lookup.return_value = None
        self.assertEqual(self.request().status_code, 403)
        self.client.app.dependency_overrides.pop(get_current_user)
        self.assertEqual(self.request().status_code, 401)
        self.llm.assert_not_awaited()
