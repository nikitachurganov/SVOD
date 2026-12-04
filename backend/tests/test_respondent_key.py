from __future__ import annotations

import unittest
from unittest.mock import AsyncMock, MagicMock, patch

from fastapi import Response
from starlette.requests import Request

from app.services import respondent_key, survey_service


def request(cookies: dict[str, str] | None = None, headers: dict[str, str] | None = None) -> Request:
    raw = [(k.lower().encode(), v.encode()) for k, v in (headers or {}).items()]
    if cookies:
        raw.append((b"cookie", "; ".join(f"{k}={v}" for k, v in cookies.items()).encode()))
    return Request({"type": "http", "headers": raw, "method": "POST", "path": "/"})


class IdentifyTests(unittest.TestCase):
    def test_a_new_browser_gets_a_cookie_and_a_key(self):
        response = Response()

        key = respondent_key.identify(request(), response)

        self.assertIsNotNone(key)
        cookie = response.headers["set-cookie"]
        self.assertIn(f"{respondent_key.COOKIE}=", cookie)
        self.assertIn("HttpOnly", cookie)
        self.assertIn("SameSite=lax", cookie)
        self.assertIn(f"Max-Age={respondent_key.MAX_AGE_SECONDS}", cookie)

    def test_the_stored_key_is_not_the_cookie(self):
        response = Response()

        key = respondent_key.identify(request(), response)

        value = response.headers["set-cookie"].split("=", 1)[1].split(";", 1)[0]
        self.assertNotIn(value, key)
        self.assertEqual(len(key), 64)

    def test_the_same_browser_keeps_its_key_and_is_not_given_a_second_cookie(self):
        value = "A" * 32
        response = Response()

        key = respondent_key.identify(request(cookies={respondent_key.COOKIE: value}), response)

        self.assertEqual(key, respondent_key.hash_of(value))
        self.assertNotIn("set-cookie", response.headers)

    def test_a_broken_cookie_is_replaced(self):
        response = Response()

        key = respondent_key.identify(request(cookies={respondent_key.COOKIE: "short"}), response)

        self.assertNotEqual(key, respondent_key.hash_of("short"))
        self.assertIn("set-cookie", response.headers)

    def test_two_browsers_get_different_keys(self):
        a = respondent_key.identify(request(), Response())
        b = respondent_key.identify(request(), Response())

        self.assertNotEqual(a, b)

    def test_do_not_track_means_no_cookie_and_no_key(self):
        for headers in ({"DNT": "1"}, {"Sec-GPC": "1"}):
            response = Response()
            self.assertIsNone(respondent_key.identify(request(headers=headers), response))
            self.assertNotIn("set-cookie", response.headers)

    def test_the_key_depends_on_the_secret_of_the_service(self):
        with patch.object(respondent_key.settings, "SECRET_KEY", "one"):
            first = respondent_key.hash_of("A" * 32)
        with patch.object(respondent_key.settings, "SECRET_KEY", "two"):
            second = respondent_key.hash_of("A" * 32)

        self.assertNotEqual(first, second)

    def test_the_code_is_short_and_readable(self):
        self.assertEqual(respondent_key.code_of("ab12cd34" + "0" * 56), "Р-AB12CD")
        self.assertIsNone(respondent_key.code_of(None))


class StoredWithTheResponseTests(unittest.IsolatedAsyncioTestCase):
    async def test_the_key_is_saved_with_the_response(self):
        from app.schemas.survey import SubmitSurveyRequest

        survey = MagicMock()
        survey.id = "s"
        survey.anonymous = True
        survey.pages = [
            {"id": "p", "fields": [{"id": "q1", "type": "text", "label": "Имя", "required": False}]}
        ]
        saved = {}

        async def add_response(_session, response):
            saved["response"] = response
            response.id = "r1"
            return response

        session = MagicMock()
        session.commit = AsyncMock()
        with (
            patch.object(survey_service, "_resolve_open_survey", AsyncMock(return_value=survey)),
            patch.object(survey_service.billing_guard, "register_response", AsyncMock(return_value=False)),
            patch.object(survey_service.survey_repository, "add_response", add_response),
        ):
            await survey_service.submit_public_response(
                session,
                "token",
                SubmitSurveyRequest(answers={"q1": "Аня"}, duration_seconds=10),
                respondent_key="k" * 64,
            )

        self.assertEqual(saved["response"].respondent_key, "k" * 64)


if __name__ == "__main__":
    unittest.main()
