"""Answer-based jumps between survey pages (pure functions).

A survey is a list of pages. Rules in config.logic.show control question visibility. Matching
branches visit forward destinations in page order, preferring question pages over endings.
By default the respondent goes through pages in order. On a legacy question
with one answer (``radio``, ``dropdown``, ``yesNo``) ``config.jumps`` maps an option id to the page
the respondent goes to next (a page id) or to ``"end"``. ``page.next`` sets where to go after the
page when no jump fired. A page with ``ending: true`` is an ending screen: it is shown only after the
answers are sent, and only when a jump or ``next`` leads to it; going in order skips it.

Jumps work only forward, so a path never loops and is fully defined by the answers. A jump to an
unknown page, or to a page that is not below the current one, is ignored (the respondent goes on
in order). A page without fields is passed through: it is never shown, but its ``next`` applies.

The same rules live in ``src/shared/survey-logic/surveyLogic.ts``; both are checked against
``backend/tests/fixtures/survey_logic_cases.json``.
"""

from __future__ import annotations

from typing import Any

END = "end"
JUMP_FIELD_TYPES = {"radio", "dropdown", "yesNo"}
_OTHER_PREFIX = "__other__:"
_YES_NO_OPTIONS = [{"id": "yes", "label": "Да"}, {"id": "no", "label": "Нет"}]


def _page_list(pages: Any) -> list[dict[str, Any]]:
    if not isinstance(pages, list):
        return []
    return [p if isinstance(p, dict) else {} for p in pages]


def _fields(page: dict[str, Any]) -> list[dict[str, Any]]:
    fields = page.get("fields")
    return [f for f in fields if isinstance(f, dict)] if isinstance(fields, list) else []


def _leaves(fields: list[dict[str, Any]]):
    for field in fields:
        if field.get("type") == "group":
            children = field.get("children")
            yield from _leaves([c for c in children if isinstance(c, dict)] if isinstance(children, list) else [])
        else:
            yield field


def is_ending(page: dict[str, Any]) -> bool:
    return page.get("ending") is True


def field_options(field: dict[str, Any]) -> list[dict[str, Any]]:
    if field.get("type") == "yesNo" and not field.get("options"):
        return _YES_NO_OPTIONS
    options = field.get("options")
    return [o for o in options if isinstance(o, dict) and isinstance(o.get("id"), str)] if isinstance(options, list) else []


def jumps_of(field: dict[str, Any]) -> dict[str, str]:
    if field.get("type") not in JUMP_FIELD_TYPES:
        return {}
    config = field.get("config")
    jumps = config.get("jumps") if isinstance(config, dict) else None
    if not isinstance(jumps, dict):
        return {}
    return {k: v for k, v in jumps.items() if isinstance(k, str) and isinstance(v, str) and v}


def chosen_option_id(field: dict[str, Any], value: Any) -> str | None:
    """The option a one-answer question was answered with.

    Accepts what the form holds while it is filled in (an option id, or ``{"selected": id}`` for a
    question with «Другое») and what is stored (radio keeps the option label, «Другое» is
    ``"__other__:text"``, yes/no is ``"yes"`` / ``"no"``).
    """
    if isinstance(value, dict):
        selected = value.get("selected")
        value = selected if isinstance(selected, str) else None
    if not isinstance(value, str) or not value.strip():
        return None
    text = value.strip()
    options = field_options(field)
    for option in options:
        if option["id"] == text:
            return text
    if text.startswith(_OTHER_PREFIX):
        other = next((o for o in options if o.get("isOther")), None)
        return other["id"] if other else None
    lowered = text.lower()
    for option in options:
        if str(option.get("label", "")).strip().lower() == lowered:
            return option["id"]
    return None


def _logic(field: dict[str, Any]) -> dict[str, Any]:
    config = field.get("config")
    logic = config.get("logic") if isinstance(config, dict) else None
    return logic if isinstance(logic, dict) else {}


def _rules(logic: dict[str, Any], key: str) -> list[dict[str, Any]]:
    rules = logic.get(key)
    if not isinstance(rules, list):
        return []
    return [
        rule for rule in rules if isinstance(rule, dict)
        and isinstance(rule.get("conditions"), list) and rule["conditions"]
        and all(isinstance(c, dict) and isinstance(c.get("fieldId"), str)
                and isinstance(c.get("value"), str) for c in rule["conditions"])
        and (key != "branches" or isinstance(rule.get("target"), str))
    ]


def _matches_condition(condition: dict[str, Any], field: dict[str, Any], answer: Any) -> bool:
    operator = condition.get("operator")
    value = condition["value"]
    if isinstance(answer, dict):
        answer = answer.get("selected", answer.get("value", answer))
    values = answer if isinstance(answer, list) else [answer]
    filled = [item for item in values if item is not None and str(item).strip()]
    if operator == "empty":
        return not filled
    if operator == "answered":
        return bool(filled)
    if not filled:
        return False
    text = str(filled[0]).strip().lower()
    expected = value.strip().lower()
    if operator in ("gt", "lt"):
        try:
            return float(text) > float(expected) if operator == "gt" else float(text) < float(expected)
        except ValueError:
            return False
    if operator == "contains":
        return expected in text
    if field.get("type") in ("number", "rating"):
        try:
            equal = float(text) == float(expected)
        except ValueError:
            equal = False
    elif field_options(field):
        equal = any(chosen_option_id(field, item) == value for item in filled)
    else:
        equal = text == expected
    return not equal if operator == "neq" else operator == "eq" and equal


def _evaluate(pages: Any, answers: dict[str, Any]) -> tuple[list[int], int | None, set[str]]:
    items = _page_list(pages)
    indexes = {page["id"]: i for i, page in enumerate(items) if isinstance(page.get("id"), str)}
    sources: dict[str, dict[str, Any]] = {}
    pending: set[int] = set()
    path: list[int] = []

    def matches(rule: dict[str, Any]) -> bool:
        combine = any if rule.get("match") == "any" else all
        return combine(
            c["fieldId"] in sources
            and _matches_condition(c, sources[c["fieldId"]], answers.get(c["fieldId"]))
            for c in rule["conditions"]
        )

    for index, page in enumerate(items):
        if is_ending(page) or (pending and index not in pending):
            continue
        pending.discard(index)
        targets: list[str] = []
        visible = False
        for field in _leaves(_fields(page)):
            logic = _logic(field)
            show = _rules(logic, "show")
            if show and not any(map(matches, show)):
                continue
            config = field.get("config")
            if not (field.get("type") == "textBlock" and isinstance(config, dict) and config.get("variant") == "divider"):
                visible = True
            fid = field.get("id")
            if not isinstance(fid, str):
                continue
            sources[fid] = field
            if logic:
                fired = [rule["target"] for rule in _rules(logic, "branches") if matches(rule)]
                if fired:
                    targets.extend(fired)
                elif isinstance(logic.get("fallback"), str) and logic["fallback"]:
                    targets.append(logic["fallback"])
            else:
                jumps = jumps_of(field)
                if jumps:
                    option = chosen_option_id(field, answers.get(fid))
                    if option in jumps:
                        targets.append(jumps[option])

        if visible:
            path.append(index)
        if not targets and not pending and isinstance(page.get("next"), str):
            targets.append(page["next"])

        finish = False
        ending = None
        for target in targets:
            if target == END:
                finish = True
                continue
            to = indexes.get(target)
            if to is None or to <= index:
                continue
            if is_ending(items[to]):
                finish = True
                if ending is None:
                    ending = to
            else:
                pending.add(to)
        if finish and not pending:
            return path, ending, set(sources)
    return path, None, set(sources)


def survey_path(pages: Any, answers: dict[str, Any]) -> tuple[list[int], int | None]:
    path, ending, _ = _evaluate(pages, answers)
    return path, ending


def shown_field_ids(pages: Any, answers: dict[str, Any]) -> set[str]:
    return _evaluate(pages, answers)[2]


def has_logic(pages: Any) -> bool:
    for page in _page_list(pages):
        if is_ending(page) or (isinstance(page.get("next"), str) and page.get("next")):
            return True
        if any(_logic(f) or jumps_of(f) for f in _leaves(_fields(page))):
            return True
    return False
