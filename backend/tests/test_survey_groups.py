import unittest
from types import SimpleNamespace
from unittest.mock import AsyncMock, patch
from uuid import uuid4

from app.schemas.survey import CreateSurveyRequest, UpdateSurveyRequest
from app.services import survey_answers, survey_service


class SurveyGroupTests(unittest.IsolatedAsyncioTestCase):
    def setUp(self):
        self.user = SimpleNamespace(id=uuid4())
        self.session = AsyncMock()
        self.child = {"id": "q", "type": "shortText", "label": "Имя", "required": True}
        self.group = {
            "id": "g", "type": "group", "label": "Контакты", "placeholder": "Заполните поля",
            "children": [self.child],
        }
        self.pages = [{"id": "p", "next": "end", "fields": [self.group]}]
        self.enterContext(patch.object(survey_service.billing_guard, "ensure_questions_within_limit", AsyncMock()))
        self.enterContext(patch.object(survey_service.author_funnel, "record", AsyncMock()))
        self.enterContext(patch.object(survey_service, "_to_detail", side_effect=lambda s, _: s.pages))

    async def test_creation_from_old_pages_keeps_instructions_and_questions(self):
        request = CreateSurveyRequest(organization_id=str(uuid4()), name="Копия", pages=self.pages)
        with (
            patch.object(survey_service, "_ensure_member", AsyncMock()),
            patch.object(survey_service, "_resolve_project_for_new_survey", AsyncMock(return_value=None)),
            patch.object(survey_service.survey_repository, "create", AsyncMock(side_effect=lambda _, s: s)),
        ):
            pages = await survey_service.create_survey(self.session, self.user, request)
        heading, question = pages[0]["fields"]
        self.assertEqual(heading["type"], "textBlock")
        self.assertEqual(heading["placeholder"], "Заполните поля")
        self.assertEqual(question, self.child)
        self.assertEqual(pages[0]["next"], "end")
        self.assertEqual(self.pages[0]["fields"][0]["type"], "group")

    async def update(self, original, incoming):
        survey = SimpleNamespace(id=uuid4(), pages=original, creation_method="manual", created_by_user_id=self.user.id)
        request = UpdateSurveyRequest(name="Опрос", pages=incoming)
        with (
            patch.object(survey_service, "_get_for_member", AsyncMock(return_value=survey)),
            patch.object(survey_service.survey_repository, "count_responses", AsyncMock(return_value=1)),
            patch.object(survey_service.survey_repository, "update", AsyncMock(side_effect=lambda _, s: s)),
            patch.object(survey_service.survey_repository, "response_counts", AsyncMock(return_value={})),
        ):
            return await survey_service.update_survey(self.session, self.user, str(survey.id), request)

    async def test_update_keeps_old_group_and_expands_only_new_one(self):
        new = {**self.group, "id": "new", "children": [{**self.child, "id": "q2"}]}
        pages = await self.update(self.pages, [{"fields": [self.group, new]}])
        old, heading, question = pages[0]["fields"]
        self.assertEqual(old, self.group)
        self.assertEqual((heading["type"], question["id"]), ("textBlock", "q2"))
        self.assertEqual([f["id"] for f in survey_answers.answerable_fields(pages)], ["q", "q2"])

    async def test_legacy_group_can_receive_an_id_from_editor(self):
        original = [{"fields": [{**self.group, "id": None}]}]
        self.assertEqual(await self.update(original, self.pages), self.pages)

    async def test_copy_cannot_share_the_original_group_id(self):
        copy = {**self.group, "children": [{**self.child, "id": "copy-q"}]}
        pages = await self.update(self.pages, [{"fields": [self.group, copy]}])
        old, heading, question = pages[0]["fields"]
        self.assertEqual(old, self.group)
        self.assertEqual(heading["type"], "textBlock")
        self.assertNotEqual(heading["id"], old["id"])
        self.assertEqual(question["id"], "copy-q")

    async def test_editing_a_flat_survey_cannot_introduce_groups(self):
        pages = await self.update([{"fields": [self.child]}], self.pages)
        self.assertEqual([f["type"] for f in pages[0]["fields"]], ["textBlock", "shortText"])
