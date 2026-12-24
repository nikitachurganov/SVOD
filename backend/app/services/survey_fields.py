"""Compatibility for saved surveys that predate the removal of field groups."""

from collections import Counter
from typing import Any
from uuid import uuid4

from app.knowledge.survey_templates import section_heading


def _group_id(field: dict[str, Any]) -> str | None:
    key = field.get("id")
    return key if isinstance(key, str) and key.strip() else None


def saved_groups(pages: list[Any] | None) -> Counter[str | None]:
    groups: Counter[str | None] = Counter()

    def collect(fields: Any) -> None:
        if not isinstance(fields, list):
            return
        for field in fields:
            if isinstance(field, dict) and field.get("type") == "group":
                groups[_group_id(field)] += 1
                collect(field.get("children"))

    for page in pages or []:
        if isinstance(page, dict):
            collect(page.get("fields"))
    return groups


def expand_new_groups(
    pages: list[Any], existing: Counter[str | None] | None = None,
) -> list[Any]:
    """Keep each saved group once. Copies become headings and ordinary questions."""
    remaining = existing.copy() if existing else Counter()

    def expand(fields: list[Any]) -> list[Any]:
        result = []
        for field in fields:
            if not isinstance(field, dict) or field.get("type") != "group":
                result.append(field)
                continue
            key = _group_id(field)
            # The editor assigns a fresh id when loading a legacy field without one.
            slot = key if remaining[key] else None
            children = field.get("children")
            if remaining[slot]:
                remaining[slot] -= 1
                if isinstance(children, list):
                    field = {**field, "children": expand(children)}
                result.append(field)
                continue
            label = field.get("label") or ""
            description = field.get("placeholder") or field.get("description")
            if label or description:
                heading = section_heading(label, description)
                # A copied group may still carry the original container's id.
                heading["id"] = str(uuid4())
                result.append(heading)
            if isinstance(children, list):
                result.extend(expand(children))
        return result

    return [
        {**page, "fields": expand(page["fields"])}
        if isinstance(page, dict) and isinstance(page.get("fields"), list) else page
        for page in pages
    ]
