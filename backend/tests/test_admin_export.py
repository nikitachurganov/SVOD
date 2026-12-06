from __future__ import annotations

import unittest
import uuid
from datetime import datetime, timezone
from io import BytesIO

from openpyxl import load_workbook

from app.schemas.admin import AdminOnboarding, AdminUserRow
from app.services import admin_export_service

NOW = datetime(2026, 12, 6, 9, 30, tzinfo=timezone.utc)


def row(**overrides) -> AdminUserRow:
    data = dict(
        id=uuid.uuid4(),
        first_name="Анна",
        last_name="Иванова",
        middle_name=None,
        email="anna@example.com",
        phone_number="+79990000000",
        email_verified=True,
        created_at=NOW,
        last_login_at=None,
        is_active=True,
        ai_enabled=True,
        role="user",
        plan_code="start",
        plan_title="Старт",
        subscription_status="active",
        plan_ends_at=None,
        ai_tokens_used=10,
        ai_tokens_max=100,
        surveys_count=2,
        responses_count=5,
        deletion_requested_at=None,
        created_survey=True,
        used_ai=False,
    )
    data.update(overrides)
    return AdminUserRow(**data)


def sheet_of(rows):
    book = load_workbook(BytesIO(admin_export_service.build_users_xlsx(rows)))
    sheet = book.active
    header = [cell.value for cell in sheet[1]]
    lines = [dict(zip(header, [cell.value for cell in line])) for line in sheet.iter_rows(min_row=2)]
    return header, lines


class UsersXlsxTests(unittest.TestCase):
    def test_one_line_per_person_under_a_header(self):
        header, lines = sheet_of([row(), row(email="b@example.com")])

        self.assertEqual(header[0], "Фамилия")
        self.assertEqual([line["Почта"] for line in lines], ["anna@example.com", "b@example.com"])

    def test_marks_and_dates_are_readable(self):
        _, (line,) = sheet_of([row()])

        self.assertEqual((line["Создал опрос"], line["Использовал ИИ"]), ("да", "нет"))
        # Moscow time, without a zone: Excel keeps none
        self.assertEqual(line["Регистрация"], datetime(2026, 12, 6, 12, 30))

    def test_questionnaire_is_written_in_words_with_the_free_text(self):
        answers = AdminOnboarding(
            occupation="other",
            occupation_other="Фрилансер",
            purposes=["voting"],
            purpose_other=None,
            source="respondent",
            source_other=None,
            completed_at=NOW,
        )
        _, (line,) = sheet_of([row(onboarding=answers)])

        self.assertEqual(line["Роль (анкета)"], "Другое: Фрилансер")
        self.assertEqual(
            line["Цель первого опроса (анкета)"], "Устроить голосование или договориться о чём-то в группе"
        )
        self.assertEqual(line["Откуда узнал (анкета)"], "Проходил(а) опрос, созданный в СВОД")

    def test_answers_of_the_first_questionnaire_keep_their_labels(self):
        answers = AdminOnboarding(
            occupation="marketer",
            occupation_other=None,
            purposes=["science", "events"],
            purpose_other=None,
            source="telegram",
            source_other=None,
            completed_at=NOW,
        )
        _, (line,) = sheet_of([row(onboarding=answers)])

        self.assertEqual(line["Роль (анкета)"], "Маркетолог, аналитик")
        self.assertEqual(
            line["Цель первого опроса (анкета)"], "Научное исследование; Мероприятия и регистрации"
        )

    def test_no_questionnaire_leaves_the_cells_empty(self):
        _, (line,) = sheet_of([row()])

        self.assertIn(line["Роль (анкета)"], (None, ""))

    def test_text_that_looks_like_a_formula_stays_text(self):
        answers = AdminOnboarding(
            occupation="other",
            occupation_other="=HYPERLINK(1)",
            purposes=[],
            purpose_other=None,
            source=None,
            source_other=None,
            completed_at=None,
        )
        book = load_workbook(BytesIO(admin_export_service.build_users_xlsx([row(onboarding=answers)])))
        cells = [cell for cell in book.active[2] if isinstance(cell.value, str) and "HYPERLINK" in cell.value]

        self.assertEqual(len(cells), 1)
        self.assertEqual(cells[0].data_type, "s")


if __name__ == "__main__":
    unittest.main()
