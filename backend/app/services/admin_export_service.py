"""The user table of the administrator as an Excel file: every column, the questionnaire in words."""

from __future__ import annotations

from collections.abc import Callable
from datetime import datetime, timedelta, timezone
from io import BytesIO
from typing import Any

from openpyxl import Workbook
from openpyxl.styles import Font
from openpyxl.utils import get_column_letter

from app.constants.onboarding_labels import (
    OCCUPATION_LABELS,
    PURPOSE_LABELS,
    SOURCE_LABELS,
    answer_text,
)
from app.schemas.admin import AdminUserRow

# Excel keeps no time zone; the dates are written in Moscow time (UTC+3 all year round)
MOSCOW = timezone(timedelta(hours=3))

STATUS_LABELS = {
    "active": "Активна",
    "trialing": "Пробный период",
    "past_due": "Ожидает оплаты",
    "expired": "Истекла",
    "canceled": "Отменена",
}


def _date(value: datetime | None) -> datetime | None:
    return value.astimezone(MOSCOW).replace(tzinfo=None) if value else None


def _yes(value: bool) -> str:
    return "да" if value else "нет"


def _purposes(row: AdminUserRow) -> str:
    answers = row.onboarding
    if answers is None or not answers.purposes:
        return ""
    labels = [PURPOSE_LABELS.get(code, code) for code in answers.purposes]
    text = "; ".join(labels)
    return f"{text}: {answers.purpose_other}" if answers.purpose_other else text


def _teams(row: AdminUserRow) -> str:
    return "; ".join(team.name if team.is_owner else f"{team.name} ({team.role})" for team in row.teams)


def _tokens(row: AdminUserRow) -> str:
    return f"{row.ai_tokens_used} / {row.ai_tokens_max}"


COLUMNS: list[tuple[str, int, Callable[[AdminUserRow], Any]]] = [
    ("Фамилия", 18, lambda r: r.last_name),
    ("Имя", 16, lambda r: r.first_name),
    ("Отчество", 18, lambda r: r.middle_name or ""),
    ("Почта", 30, lambda r: r.email),
    ("Телефон", 16, lambda r: r.phone_number),
    ("Почта подтверждена", 12, lambda r: _yes(r.email_verified)),
    ("Регистрация", 18, lambda r: _date(r.created_at)),
    ("Последний вход", 18, lambda r: _date(r.last_login_at)),
    ("Тариф", 16, lambda r: r.plan_title),
    ("Статус тарифа", 16, lambda r: STATUS_LABELS.get(r.subscription_status, r.subscription_status)),
    ("Тариф до", 18, lambda r: _date(r.plan_ends_at)),
    ("Команды", 30, _teams),
    ("Создал опрос", 12, lambda r: _yes(r.created_survey)),
    ("Использовал ИИ", 12, lambda r: _yes(r.used_ai)),
    ("Опросов", 10, lambda r: r.surveys_count),
    ("Ответов", 10, lambda r: r.responses_count),
    ("Токены (потрачено / лимит)", 16, _tokens),
    (
        "Роль (анкета)",
        36,
        lambda r: answer_text(OCCUPATION_LABELS, r.onboarding.occupation, r.onboarding.occupation_other)
        if r.onboarding
        else "",
    ),
    ("Цель первого опроса (анкета)", 40, _purposes),
    (
        "Откуда узнал (анкета)",
        32,
        lambda r: answer_text(SOURCE_LABELS, r.onboarding.source, r.onboarding.source_other)
        if r.onboarding
        else "",
    ),
    ("Анкета заполнена", 18, lambda r: _date(r.onboarding.completed_at) if r.onboarding else None),
    ("Администратор", 12, lambda r: _yes(r.role == "admin")),
    ("Аккаунт активен", 12, lambda r: _yes(r.is_active)),
    ("ИИ включён", 12, lambda r: _yes(r.ai_enabled)),
    ("Удаление запрошено", 18, lambda r: _date(r.deletion_requested_at)),
]


def build_users_xlsx(rows: list[AdminUserRow]) -> bytes:
    book = Workbook()
    sheet = book.active
    sheet.title = "Пользователи"
    sheet.append([title for title, _, _ in COLUMNS])
    for cell in sheet[1]:
        cell.font = Font(bold=True)
    for index, (_, width, _) in enumerate(COLUMNS, start=1):
        sheet.column_dimensions[get_column_letter(index)].width = width

    for row in rows:
        sheet.append([value(row) for _, _, value in COLUMNS])
        for cell in sheet[sheet.max_row]:
            if isinstance(cell.value, str):
                # A text typed by a person («=1+1», «@cmd») stays text and never becomes a formula
                cell.data_type = "s"
            elif isinstance(cell.value, datetime):
                cell.number_format = "DD.MM.YYYY HH:MM"

    sheet.freeze_panes = "A2"
    sheet.auto_filter.ref = sheet.dimensions
    out = BytesIO()
    book.save(out)
    return out.getvalue()
