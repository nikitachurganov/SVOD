import unittest
from unittest.mock import AsyncMock, patch

from fastapi import FastAPI
from fastapi.testclient import TestClient

from app.api.routes import landing_demo


class LandingFeedbackTests(unittest.TestCase):
    def setUp(self):
        app = FastAPI()
        app.include_router(landing_demo.router, prefix="/public/demo")
        self.client = TestClient(app)
        self.send = self.enterContext(patch.object(landing_demo.email_service, "send_email", new_callable=AsyncMock))
        self.limit = self.enterContext(patch.object(landing_demo, "check_limit", return_value=True))

    def post(self, **changes):
        payload = {"email": "visitor@example.org", "message": "  Как поделиться опросом?  ", "consent": True, **changes}
        return self.client.post("/public/demo/feedback", json=payload)

    def test_sends_plain_text_to_support_only(self):
        self.send.return_value = True
        self.assertEqual(self.post().status_code, 204)
        self.send.assert_awaited_once_with(
            to="support@svodservice.ru",
            subject="Обратная связь с сайта СВОД",
            text="Почта для ответа: visitor@example.org\n\nКак поделиться опросом?",
        )

    def test_rejects_invalid_input(self):
        missing_consent = {"email": "visitor@example.org", "message": "Как поделиться опросом?"}
        self.assertEqual(self.client.post("/public/demo/feedback", json=missing_consent).status_code, 422)
        for invalid in (
            {"message": "   "}, {"message": "a" * 2001}, {"email": "bad"},
            {"to": "other@example.org"}, {"consent": False},
        ):
            self.assertEqual(self.post(**invalid).status_code, 422)
        self.send.assert_not_awaited()

    def test_limits_and_mail_failure(self):
        self.limit.side_effect = [False, True, False, True, True]
        self.assertEqual(self.post().status_code, 429)
        self.assertEqual(self.post().status_code, 503)
        self.send.assert_not_awaited()
        self.send.return_value = False
        self.assertEqual(self.post().status_code, 503)
        self.send.assert_awaited_once()
