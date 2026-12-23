from __future__ import annotations

import unittest
import uuid
from datetime import datetime, timedelta, timezone
from types import SimpleNamespace
from unittest.mock import AsyncMock, MagicMock, patch

from fastapi import HTTPException
from sqlalchemy.dialects import postgresql

from app.repositories import admin_repository
from app.repositories.admin_repository import SurveyOfAuthor
from app.services import admin_survey_service

NOW = datetime(2026, 12, 4, 12, 0, tzinfo=timezone.utc)

PAGES = [
    {
        "id": "p1",
        "fields": [
            {"id": "q1", "type": "text", "label": "Как вас зовут?"},
            {"id": "q2", "type": "text", "label": "Что понравилось?"},
        ],
    }
]


def survey(**overrides):
    data = dict(
        id=uuid.uuid4(),
        name="Опрос про кофе",
        status="active",
        organization_id=uuid.uuid4(),
        organization=SimpleNamespace(name="Моя команда"),
        project=SimpleNamespace(name="Исследование"),
        anonymous=True,
        pages=PAGES,
        created_at=NOW - timedelta(days=3),
    )
    data.update(overrides)
    return SimpleNamespace(**data)


class SurveyListTests(unittest.IsolatedAsyncioTestCase):
    async def test_a_survey_is_listed_with_its_team_and_the_counts_of_responses(self):
        row = SurveyOfAuthor(
            survey(), responses=12, locked=2, demo=3, identified=9, respondents=6, last_response_at=NOW
        )
        with patch.object(
            admin_survey_service.admin_repository, "surveys_of_author", AsyncMock(return_value=[row])
        ):
            items = await admin_survey_service.list_user_surveys(MagicMock(), uuid.uuid4())

        item = items[0]
        self.assertEqual((item.team_name, item.project_name, item.questions_count), ("Моя команда", "Исследование", 2))
        self.assertEqual((item.responses_count, item.locked_count, item.demo_count), (12, 2, 3))
        self.assertEqual((item.identified_count, item.respondents_count), (9, 6))
        self.assertEqual(item.last_response_at, NOW)

    async def test_a_survey_without_responses_has_no_last_response(self):
        row = SurveyOfAuthor(
            survey(), responses=0, locked=0, demo=0, identified=0, respondents=0, last_response_at=None
        )
        with patch.object(
            admin_survey_service.admin_repository, "surveys_of_author", AsyncMock(return_value=[row])
        ):
            items = await admin_survey_service.list_user_surveys(MagicMock(), uuid.uuid4())

        self.assertIsNone(items[0].last_response_at)
        self.assertEqual(items[0].question_labels, ["Как вас зовут?", "Что понравилось?"])
        self.assertEqual(items[0].questions_count, len(items[0].question_labels))

    async def test_questions_follow_form_order_and_include_uploads_but_not_text_blocks(self):
        fields = [
            {"id": "intro", "type": "textBlock", "label": "Введение"},
            {"id": "file", "type": "file_document", "label": "Приложите чек"},
        ]
        pages = [{"fields": [{"type": "group", "children": fields}]}, *PAGES]
        row = SurveyOfAuthor(
            survey(pages=pages), responses=0, locked=0, demo=0, identified=0, respondents=0, last_response_at=None
        )
        with patch.object(
            admin_survey_service.admin_repository, "surveys_of_author", AsyncMock(return_value=[row])
        ):
            items = await admin_survey_service.list_user_surveys(MagicMock(), uuid.uuid4())

        self.assertEqual(items[0].question_labels, ["Приложите чек", "Как вас зовут?", "Что понравилось?"])
        self.assertEqual(items[0].questions_count, 3)

    async def test_the_query_is_valid_postgres_and_leaves_out_the_sample(self):
        session = MagicMock()
        result = MagicMock()
        result.all.return_value = []
        session.execute = AsyncMock(return_value=result)

        await admin_repository.surveys_of_author(session, uuid.uuid4(), limit=50)

        sql = str(session.execute.await_args.args[0].compile(dialect=postgresql.dialect()))
        self.assertIn("surveys.created_by_user_id", sql)
        self.assertIn("survey_projects.name", sql)
        self.assertIn("LIMIT", sql)


class ResponsesTests(unittest.IsolatedAsyncioTestCase):
    async def test_an_unknown_survey_is_a_404(self):
        with patch.object(
            admin_survey_service.survey_repository, "get_by_id", AsyncMock(return_value=None)
        ):
            with self.assertRaises(HTTPException) as caught:
                await admin_survey_service.list_responses(
                    MagicMock(), uuid.uuid4(), limit=25, offset=0, flagged=None
                )

        self.assertEqual(caught.exception.status_code, 404)

    async def test_the_page_carries_the_total_and_the_flagged_count(self):
        found = survey()
        response = SimpleNamespace(
            id=uuid.uuid4(),
            submitted_at=NOW,
            duration_seconds=42,
            quality_flags=None,
            answers={"q1": "Аня"},
            schema_snapshot=PAGES,
            respondent_key=None,
        )
        with (
            patch.object(
                admin_survey_service.survey_repository, "get_by_id", AsyncMock(return_value=found)
            ),
            patch.object(
                admin_survey_service.survey_repository,
                "list_numbered_responses",
                AsyncMock(return_value=([(response, 7)], 30)),
            ) as listing,
            patch.object(
                admin_survey_service.survey_repository, "count_responses", AsyncMock(return_value=4)
            ),
            patch.object(
                admin_survey_service.admin_repository,
                "respondent_activity",
                AsyncMock(return_value={}),
            ),
            patch.object(
                admin_survey_service.admin_repository,
                "respondent_summary",
                AsyncMock(return_value=(0, 0)),
            ),
        ):
            page = await admin_survey_service.list_responses(
                MagicMock(), found.id, limit=10, offset=20, flagged=True
            )

        self.assertEqual((page.total, page.flagged), (30, 4))
        self.assertEqual((page.items[0].number, page.items[0].duration_seconds), (7, 42))
        kwargs = listing.await_args.kwargs
        self.assertEqual((kwargs["limit"], kwargs["offset"], kwargs["flagged"]), (10, 20, True))


class RespondentsInTheListTests(unittest.IsolatedAsyncioTestCase):
    """The same browser is the same code; repeats and other surveys are counted for it."""

    def response(self, key, number):
        return SimpleNamespace(
            id=uuid.uuid4(),
            submitted_at=NOW,
            duration_seconds=30,
            quality_flags=None,
            answers={},
            schema_snapshot=PAGES,
            respondent_key=key,
        ), number

    async def page(self, rows, activity, summary):
        found = survey()
        with (
            patch.object(
                admin_survey_service.survey_repository, "get_by_id", AsyncMock(return_value=found)
            ),
            patch.object(
                admin_survey_service.survey_repository,
                "list_numbered_responses",
                AsyncMock(return_value=(rows, len(rows))),
            ),
            patch.object(
                admin_survey_service.survey_repository, "count_responses", AsyncMock(return_value=0)
            ),
            patch.object(
                admin_survey_service.admin_repository,
                "respondent_activity",
                AsyncMock(return_value=activity),
            ) as asked,
            patch.object(
                admin_survey_service.admin_repository,
                "respondent_summary",
                AsyncMock(return_value=summary),
            ),
        ):
            result = await admin_survey_service.list_responses(
                MagicMock(), found.id, limit=25, offset=0, flagged=None
            )
        return result, asked

    async def test_two_responses_of_one_browser_share_a_code_and_show_the_repeat(self):
        key = "ab12cd34ef" + "0" * 54
        rows = [self.response(key, 2), self.response(key, 1)]

        result, asked = await self.page(rows, {key: (2, 3)}, (2, 1))

        first, second = result.items
        self.assertEqual(first.respondent_code, second.respondent_code)
        self.assertEqual(first.respondent_code, "Р-AB12CD")
        self.assertEqual((first.repeats_in_survey, first.other_surveys), (2, 3))
        self.assertEqual((result.identified, result.respondents), (2, 1))
        # one question about the keys of the page, not one per response
        self.assertEqual(asked.await_args.args[2], [key])

    async def test_a_response_without_a_key_has_no_code_and_no_counts(self):
        result, _ = await self.page([self.response(None, 1)], {}, (0, 0))

        item = result.items[0]
        self.assertEqual((item.respondent_code, item.repeats_in_survey, item.other_surveys), (None, 0, 0))

    async def test_different_browsers_get_different_codes(self):
        one, two = "aaaaaa" + "1" * 58, "bbbbbb" + "2" * 58

        result, _ = await self.page(
            [self.response(one, 2), self.response(two, 1)], {one: (1, 0), two: (1, 0)}, (2, 2)
        )

        self.assertNotEqual(result.items[0].respondent_code, result.items[1].respondent_code)


if __name__ == "__main__":
    unittest.main()
