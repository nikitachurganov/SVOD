"""Form schema helpers shared by the AI survey builder and analysis: field types, sanitizing, JSON parsing."""

from __future__ import annotations

import json
import logging
from typing import Any

from app.services.openrouter_client import strip_json_fence

logger = logging.getLogger(__name__)

# Field types available in the form builder (src/shared/types/form-builder.types.ts)
FIELD_TYPE_DESCRIPTIONS: dict[str, str] = {
    "shortText": "Короткий текст (одна строка)",
    "longText": "Длинный текст (многострочный комментарий, описание)",
    "dropdown": "Выпадающий список — выбор одного значения из options",
    "radio": "Один вариант — радиокнопки, выбор одного значения из options",
    "checkbox": "Несколько вариантов — чекбоксы, выбор нескольких значений из options",
    "yesNo": "Да / Нет — переключатель",
    "number": "Число",
    "rating": "Оценка по шкале (звёзды, числовая шкала, слайдер, NPS)",
    "fullName": "Полное имя (ФИО)",
    "phone": "Номер телефона",
    "email": "Электронная почта",
    "address_country_city": "Страна и город (два связанных списка)",
    "location": "Города и страны (поиск страны/города)",
    "address": "Адрес с подсказками",
    "date": "Дата",
    "dateTime": "Дата и время",
    "time": "Время",
    "file_vector": "Загрузка векторных файлов (svg, ai, eps, pdf)",
    "file_image": "Загрузка изображений",
    "file_document": "Загрузка документов",
    "group": "Группа полей — контейнер, объединяющий связанные поля в children",
}

# Survey-only: static content for the respondent (greeting, instructions), not a question
SURVEY_FIELD_TYPE_DESCRIPTIONS: dict[str, str] = {
    "textBlock": (
        "Текст без вопроса — приветствие, инструкция или пояснение; без ответа респондента. "
        "Заголовок — в label (можно пустой), сам текст — в description"
    ),
}

_TYPES_WITH_OPTIONS = {"dropdown", "radio", "checkbox"}
_RATING_VARIANTS = {"stars", "numeric_scale", "slider", "nps"}
_LOCATION_MODES = {"country_only", "city_only", "country_and_city"}

_MAX_PAGES = 10
_MAX_FIELDS_PER_LEVEL = 60
_MAX_OPTIONS = 50
_MAX_LABEL = 300
_MAX_DESCRIPTION = 1000
_MAX_TEXT_BLOCK = 3000

# ─── Current form → compact LLM context ───────────────────────────────────────


def _compact_field(raw: Any) -> dict[str, Any] | None:
    if not isinstance(raw, dict):
        return None
    out: dict[str, Any] = {
        "id": raw.get("id"),
        "type": raw.get("type"),
        "label": raw.get("label") or "",
        "description": raw.get("placeholder") or raw.get("description") or "",
        "required": bool(raw.get("required")),
    }
    raw_config = raw.get("config")
    if isinstance(raw_config, dict) and isinstance(raw_config.get("methodology"), str):
        out["methodology"] = raw_config["methodology"]
    options = raw.get("options")
    if isinstance(options, list) and options:
        out["options"] = [
            o.get("label") if isinstance(o, dict) else str(o) for o in options if o is not None
        ]
    config = raw.get("config")
    if raw.get("type") in ("rating", "location") and isinstance(config, dict):
        out["config"] = config
    if raw.get("type") == "textBlock" and isinstance(config, dict) and config.get("variant") == "divider":
        out["config"] = {"variant": "divider"}
    children = raw.get("children")
    if isinstance(children, list) and children:
        out["children"] = [c for c in (_compact_field(ch) for ch in children) if c]
    return out


def _compact_pages(pages: list[Any]) -> list[dict[str, Any]]:
    result: list[dict[str, Any]] = []
    for index, page in enumerate(pages):
        if not isinstance(page, dict):
            continue
        fields = page.get("fields") if isinstance(page.get("fields"), list) else []
        result.append(
            {
                "title": page.get("title") or f"Страница {index + 1}",
                "fields": [f for f in (_compact_field(x) for x in fields) if f],
            }
        )
    return result


def _collect_ids(pages: list[Any]) -> set[str]:
    ids: set[str] = set()

    def walk(fields: Any) -> None:
        if not isinstance(fields, list):
            return
        for f in fields:
            if isinstance(f, dict):
                if isinstance(f.get("id"), str):
                    ids.add(f["id"])
                walk(f.get("children"))

    for page in pages:
        if isinstance(page, dict):
            walk(page.get("fields"))
    return ids


# ─── LLM output → sanitized form payload ──────────────────────────────────────


def _str(value: Any, limit: int) -> str:
    if value is None:
        return ""
    return str(value).strip()[:limit]


def _clean_label(value: Any) -> str:
    """Question titles are shown without a trailing colon ("Вопрос?:" → "Вопрос?")."""
    return _str(value, _MAX_LABEL).rstrip(" :").strip()


# The model sometimes answers in English despite the prompt; keep the most common options Russian
_RU_OPTION_LABELS = {
    "yes": "Да",
    "no": "Нет",
    "true": "Да",
    "false": "Нет",
    "other": "Другое",
    "maybe": "Затрудняюсь ответить",
    "not sure": "Затрудняюсь ответить",
}


def _sanitize_config(field_type: str, raw: Any) -> dict[str, Any] | None:
    if not isinstance(raw, dict):
        return None
    if field_type == "rating":
        cfg: dict[str, Any] = {}
        variant = raw.get("ratingVariant")
        if variant in _RATING_VARIANTS:
            cfg["ratingVariant"] = variant
        for key in ("min", "max", "step"):
            val = raw.get(key)
            if isinstance(val, (int, float)) and not isinstance(val, bool):
                cfg[key] = val
        for key in ("leftLabel", "rightLabel"):
            if isinstance(raw.get(key), str) and raw[key].strip():
                cfg[key] = _str(raw[key], 100)
        return cfg or None
    if field_type == "location":
        mode = raw.get("mode")
        return {"mode": mode} if mode in _LOCATION_MODES else None
    return None


def _sanitize_field(
    raw: Any,
    *,
    known_ids: set[str],
    used_ids: set[str],
    allow_group: bool,
    methodologies: frozenset[str] = frozenset(),
) -> dict[str, Any] | None:
    if not isinstance(raw, dict):
        return None
    field_type = raw.get("type")
    if field_type not in FIELD_TYPE_DESCRIPTIONS and field_type not in SURVEY_FIELD_TYPE_DESCRIPTIONS:
        logger.info("AI form builder: dropping field with unknown type %r", field_type)
        return None
    if field_type == "group" and not allow_group:
        return None

    if field_type == "textBlock":
        text = _str(raw.get("description") or raw.get("placeholder"), _MAX_TEXT_BLOCK)
        title = _clean_label(raw.get("label"))
        config = raw.get("config")
        divider = isinstance(config, dict) and config.get("variant") == "divider"
        if not (title or text or divider):
            return None
        block: dict[str, Any] = {
            "type": "textBlock",
            "label": title,
            "placeholder": text or None,
            "required": False,
        }
        if divider:
            block.update(label="", placeholder=None, config={"variant": "divider"})
        raw_id = raw.get("id")
        if isinstance(raw_id, str) and raw_id in known_ids and raw_id not in used_ids:
            block["id"] = raw_id
            used_ids.add(raw_id)
        return block

    field: dict[str, Any] = {
        "type": field_type,
        "label": _clean_label(raw.get("label")),
        "placeholder": _str(raw.get("description") or raw.get("placeholder"), _MAX_DESCRIPTION)
        or None,
        "required": bool(raw.get("required")),
    }

    # Keep ids only for fields that already exist, and only once
    raw_id = raw.get("id")
    if isinstance(raw_id, str) and raw_id in known_ids and raw_id not in used_ids:
        field["id"] = raw_id
        used_ids.add(raw_id)

    if field_type in _TYPES_WITH_OPTIONS:
        options: list[dict[str, Any]] = []
        raw_options = raw.get("options")
        if isinstance(raw_options, list):
            for opt in raw_options[:_MAX_OPTIONS]:
                label = _str(opt.get("label") if isinstance(opt, dict) else opt, _MAX_LABEL)
                label = _RU_OPTION_LABELS.get(label.lower(), label)
                if label:
                    options.append({"label": label})
        if not options:
            options = [{"label": "Вариант 1"}, {"label": "Вариант 2"}]
        field["options"] = options

    config = _sanitize_config(field_type, raw.get("config"))
    if config:
        field["config"] = config

    # Survey builder: keep a reference to the research methodology the question belongs to
    tag = raw.get("methodology")
    if isinstance(tag, str) and tag in methodologies:
        field.setdefault("config", {})["methodology"] = tag

    if field_type == "group":
        children_raw = raw.get("children") if isinstance(raw.get("children"), list) else []
        field["children"] = [
            c
            for c in (
                _sanitize_field(
                    ch,
                    known_ids=known_ids,
                    used_ids=used_ids,
                    allow_group=False,
                    methodologies=methodologies,
                )
                for ch in children_raw[:_MAX_FIELDS_PER_LEVEL]
            )
            if c
        ]

    return field


def _sanitize_pages(
    raw_pages: Any,
    known_ids: set[str],
    methodologies: frozenset[str] = frozenset(),
) -> list[dict[str, Any]] | None:
    if not isinstance(raw_pages, list):
        return None
    used_ids: set[str] = set()
    pages: list[dict[str, Any]] = []
    for index, raw_page in enumerate(raw_pages[:_MAX_PAGES]):
        if isinstance(raw_page, dict):
            title = _str(raw_page.get("title"), 200) or f"Страница {index + 1}"
            raw_fields = raw_page.get("fields")
        elif isinstance(raw_page, list):
            title, raw_fields = f"Страница {index + 1}", raw_page
        else:
            continue
        if not isinstance(raw_fields, list):
            raw_fields = []
        fields = [
            f
            for f in (
                _sanitize_field(
                    x,
                    known_ids=known_ids,
                    used_ids=used_ids,
                    allow_group=True,
                    methodologies=methodologies,
                )
                for x in raw_fields[:_MAX_FIELDS_PER_LEVEL]
            )
            if f
        ]
        pages.append({"title": title, "fields": fields})
    return pages or None


def extract_first_json_object(text: str) -> str | None:
    start = text.find("{")
    end = text.rfind("}")
    if start == -1 or end == -1 or end <= start:
        return None
    candidate = text[start : end + 1]
    try:
        json.loads(candidate)
    except (json.JSONDecodeError, ValueError):
        return None
    return candidate


def _parse_payload(raw: str) -> dict[str, Any] | None:
    cleaned = strip_json_fence(raw)
    for candidate in (cleaned, extract_first_json_object(cleaned)):
        if not candidate:
            continue
        try:
            # strict=False: models often put raw newlines inside multi-paragraph "reply" strings
            obj = json.loads(candidate, strict=False)
        except (json.JSONDecodeError, ValueError):
            continue
        if isinstance(obj, dict):
            return obj
    return None
