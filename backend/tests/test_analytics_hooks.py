"""What the web app's analytics reads from the server: the «new account» mark of a Yandex ID sign-in and
the response count without the made-up test answers."""

from __future__ import annotations

import unittest
import uuid
from unittest.mock import AsyncMock, MagicMock, patch
from urllib.parse import parse_qs, urlparse

from sqlalchemy.dialects import postgresql

from app.api.routes import auth as auth_routes
from app.core.config import settings
from app.repositories import survey_repository


def fragment_of(response) -> dict[str, list[str]]:
    return parse_qs(urlparse(response.headers["location"]).fragment)


class OAuthRedirectTests(unittest.TestCase):
    def setUp(self):
        patcher = patch.object(settings, "APP_PUBLIC_URL", "https://app.example.test")
        patcher.start()
        self.addCleanup(patcher.stop)

    def test_new_account_is_marked_in_the_fragment(self):
        response = auth_routes._oauth_redirect("platform", token="tok", new_user=True)
        self.assertEqual(fragment_of(response), {"access_token": ["tok"], "new_user": ["1"]})

    def test_returning_person_gets_no_mark(self):
        response = auth_routes._oauth_redirect("platform", token="tok")
        self.assertEqual(fragment_of(response), {"access_token": ["tok"]})

    def test_redirect_still_hides_the_referrer(self):
        response = auth_routes._oauth_redirect("platform", token="tok", new_user=True)
        self.assertEqual(response.headers["referrer-policy"], "no-referrer")


class RealResponseCountsTests(unittest.IsolatedAsyncioTestCase):
    async def test_nothing_is_asked_for_no_surveys(self):
        session = MagicMock()
        session.execute = AsyncMock()
        self.assertEqual(await survey_repository.real_response_counts(session, []), {})
        session.execute.assert_not_awaited()

    async def test_query_leaves_out_demo_and_locked_answers(self):
        survey_id = uuid.uuid4()
        result = MagicMock()
        result.all.return_value = [(survey_id, 3)]
        session = MagicMock()
        session.execute = AsyncMock(return_value=result)

        counts = await survey_repository.real_response_counts(session, [survey_id])

        self.assertEqual(counts, {survey_id: 3})
        sql = str(session.execute.await_args.args[0].compile(dialect=postgresql.dialect()))
        # A response without meta (NULL) is a real one, so «not equal» would be wrong here
        self.assertIn("IS DISTINCT FROM", sql)
        self.assertIn("respondent_meta", sql)
        self.assertIn("locked", sql)


if __name__ == "__main__":
    unittest.main()
