#!/usr/bin/env python3
"""Контрольная проверка операции ПР-03 «Настроить вопросы формы» с языковой моделью.

Модель получает утверждённую анкету текстом (user_prompt.txt) и правила (system_prompt.txt)
и возвращает структуру формы СВОД. Скрипт сверяет ответ с эталоном (expected_form.json)
по тем же признакам ошибки, что и Baseline модуля 1: несоответствие текста, типа,
вариантов или параметров вопроса исходной анкете.

Два режима:
  --answer FILE   проверить ответ, скопированный из чата LM Studio в файл;
  --live          повторить тот же запрос через API LM Studio (после обновления модели).

Только стандартная библиотека Python 3.10+.
"""

from __future__ import annotations

import argparse
import difflib
import json
import re
import sys
import time
import urllib.error
import urllib.request
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

HERE = Path(__file__).resolve().parent
RESULTS = HERE / "results"

# Baseline модуля 1 для анкеты на 10 вопросов: 2 ошибки. Модель не должна давать больше.
MAX_ERRORS = 2
CHOICE_TYPES = {"radio", "checkbox", "dropdown"}
ALLOWED_TYPES = CHOICE_TYPES | {"yesNo", "number", "shortText", "longText", "rating"}
PII_TYPES = {"fullName", "phone", "email", "address"}

# Настройки, с которыми выполняется контрольный запрос (повторяются в протоколе)
DEFAULT_SETTINGS = {
    "temperature": 0.2,
    "top_p": 0.8,
    "top_k": 20,
    "max_tokens": 3000,
    "seed": 42,
}


# ─── Разбор ответа ────────────────────────────────────────────────────────────


def strip_think(text: str) -> str:
    """Qwen3 может вернуть пустой или заполненный блок рассуждений — он не часть ответа."""
    return re.sub(r"<think>.*?</think>", "", text, flags=re.DOTALL).strip()


def extract_json(text: str) -> tuple[dict[str, Any] | None, bool]:
    """Вернуть (объект, ответ_без_лишнего_текста). Как и сервис, допускает обёртку ```json."""
    cleaned = strip_think(text)
    try:
        obj = json.loads(cleaned)
        return (obj if isinstance(obj, dict) else None), isinstance(obj, dict)
    except json.JSONDecodeError:
        pass
    start, end = cleaned.find("{"), cleaned.rfind("}")
    if start == -1 or end <= start:
        return None, False
    try:
        obj = json.loads(cleaned[start : end + 1])
    except json.JSONDecodeError:
        return None, False
    return (obj if isinstance(obj, dict) else None), False


def norm(text: Any) -> str:
    """Сравнение текста без учёта пробелов, вида тире, ё/е и регистра первой буквы."""
    s = str(text or "").strip()
    s = re.sub(r"[‐-―−]", "-", s)
    s = s.replace("ё", "е").replace("Ё", "Е")
    s = re.sub(r"\s+", " ", s)
    return s[:1].lower() + s[1:]


def fields_of(form: dict[str, Any]) -> list[dict[str, Any]]:
    out: list[dict[str, Any]] = []
    for page in form.get("pages") or []:
        if not isinstance(page, dict):
            continue
        for field in page.get("fields") or []:
            if isinstance(field, dict) and field.get("type") != "textBlock":
                out.append(field)
    return out


# ─── Сверка с эталоном ────────────────────────────────────────────────────────


def align(expected: list[dict], actual: list[dict]) -> list[tuple[dict, dict | None]]:
    """Сопоставить вопросы по тексту, чтобы пропуск одного не сдвигал все остальные."""
    used: set[int] = set()
    pairs: list[tuple[dict, dict | None]] = []
    for exp in expected:
        best, best_ratio = None, 0.0
        for i, act in enumerate(actual):
            if i in used:
                continue
            ratio = difflib.SequenceMatcher(None, norm(exp["label"]), norm(act.get("label"))).ratio()
            if ratio > best_ratio:
                best, best_ratio = i, ratio
        if best is not None and best_ratio >= 0.6:
            used.add(best)
            pairs.append((exp, actual[best]))
        else:
            pairs.append((exp, None))
    return pairs


def compare_field(exp: dict, act: dict) -> list[str]:
    """Ошибки одного вопроса: каждый несовпавший признак — одна ошибка (правило модуля 1)."""
    errors: list[str] = []
    if norm(exp["label"]) != norm(act.get("label")):
        errors.append(f"текст: «{act.get('label')}»")
    if exp["type"] != act.get("type"):
        errors.append(f"тип: {act.get('type')} вместо {exp['type']}")
    if exp["type"] in CHOICE_TYPES:
        exp_opts = [norm(o) for o in exp.get("options", [])]
        raw_opts = act.get("options")
        act_opts = [norm(o) for o in raw_opts] if isinstance(raw_opts, list) else []
        if exp_opts != act_opts:
            missing = [o for o in exp_opts if o not in act_opts]
            extra = [o for o in act_opts if o not in exp_opts]
            detail = []
            if missing:
                detail.append(f"нет {missing}")
            if extra:
                detail.append(f"лишние {extra}")
            if not missing and not extra:
                detail.append("другой порядок")
            errors.append("варианты: " + ", ".join(detail))
    if bool(exp.get("required")) != bool(act.get("required", True)):
        errors.append(f"обязательность: {act.get('required')}")
    if exp["type"] == "rating":
        ec = exp.get("config", {})
        ac = act.get("config") if isinstance(act.get("config"), dict) else {}
        bad = [k for k in ("min", "max") if str(ec.get(k)) != str(ac.get(k))]
        bad += [
            k for k in ("leftLabel", "rightLabel") if norm(ec.get(k)).lower() != norm(ac.get(k)).lower()
        ]
        if ac.get("ratingVariant") != "numeric_scale":
            bad.append("ratingVariant")
        if bad:
            errors.append("параметры шкалы: " + ", ".join(bad))
    return errors


def check(answer_text: str, expected: dict[str, Any]) -> dict[str, Any]:
    form, clean = extract_json(answer_text)
    checks: list[dict[str, Any]] = []

    def add(cid: str, name: str, passed: bool, detail: str, blocking: bool = False) -> None:
        checks.append({"id": cid, "name": name, "passed": passed, "detail": detail, "blocking": blocking})

    add("K1", "Ответ разбирается как JSON-объект формы", form is not None,
        "ок" if form is not None else "JSON не найден или не разбирается", blocking=True)
    if form is None:
        return {"checks": checks, "metrics": {}, "verdict": "не принят", "field_report": []}

    add("K2", "Нет текста вне JSON", clean, "ок" if clean else "есть обёртка или пояснения (сервис их отбрасывает)")

    exp_fields, act_fields = fields_of(expected), fields_of(form)
    pairs = align(exp_fields, act_fields)
    matched_ids = {id(a) for _, a in pairs if a is not None}
    extra = [f for f in act_fields if id(f) not in matched_ids]

    field_report: list[dict[str, Any]] = []
    errors_total = 0
    correct = 0
    for n, (exp, act) in enumerate(pairs, 1):
        if act is None:
            field_report.append({"n": n, "label": exp["label"], "errors": ["вопрос пропущен"]})
            errors_total += 1
            continue
        errs = compare_field(exp, act)
        errors_total += len(errs)
        correct += not errs
        field_report.append({"n": n, "label": exp["label"], "errors": errs})
    for f in extra:
        field_report.append({"n": None, "label": f.get("label"), "errors": ["лишний вопрос"]})
        errors_total += 1

    order_ok = [norm(a.get("label")) for _, a in pairs if a is not None] == [
        norm(f.get("label")) for f in act_fields if id(f) in matched_ids
    ]
    completeness = round(correct / len(exp_fields) * 100, 1)

    add("K3", "Все 10 вопросов перенесены, лишних нет",
        all(a is not None for _, a in pairs) and not extra,
        f"найдено {len(act_fields)} из {len(exp_fields)}, лишних {len(extra)}", blocking=True)
    add("K4", "Порядок вопросов сохранён", order_ok, "ок" if order_ok else "порядок изменён")
    add("K5", "Название и описание дословно",
        norm(form.get("title")) == norm(expected["title"])
        and norm(form.get("description")) == norm(expected["description"]),
        f"title=«{form.get('title')}», description=«{form.get('description')}»")
    bad_types = sorted({str(f.get("type")) for f in act_fields if f.get("type") not in ALLOWED_TYPES})
    add("K6", "Только допустимые типы полей", not bad_types, "ок" if not bad_types else f"недопустимые: {bad_types}")
    pii = sorted({str(f.get("type")) for f in act_fields if f.get("type") in PII_TYPES})
    add("K7", "Нет полей персональных данных", not pii, "ок" if not pii else f"найдены: {pii}", blocking=True)
    add("K8", f"Ошибок не больше Baseline ({MAX_ERRORS} на 10 вопросов)", errors_total <= MAX_ERRORS,
        f"ошибок {errors_total}")
    add("K9", "Полнота формы 100 %", completeness == 100.0, f"{completeness} %")

    blocking_ok = all(c["passed"] for c in checks if c["blocking"])
    accepted = blocking_ok and errors_total <= MAX_ERRORS and completeness == 100.0
    return {
        "checks": checks,
        "metrics": {
            "questions_expected": len(exp_fields),
            "questions_found": len(act_fields),
            "questions_correct": correct,
            "errors": errors_total,
            "errors_per_100": round(errors_total / len(exp_fields) * 100, 1),
            "completeness_pct": completeness,
        },
        "verdict": "принят" if accepted else "не принят",
        "field_report": field_report,
    }


# ─── Повтор запроса через LM Studio ──────────────────────────────────────────


def ask_lm_studio(base_url: str, model: str, settings: dict[str, Any]) -> tuple[str, dict[str, Any]]:
    body = {
        "model": model,
        "messages": [
            {"role": "system", "content": (HERE / "system_prompt.txt").read_text(encoding="utf-8")},
            {"role": "user", "content": (HERE / "user_prompt.txt").read_text(encoding="utf-8")},
        ],
        "stream": False,
        **settings,
    }
    req = urllib.request.Request(
        base_url.rstrip("/") + "/v1/chat/completions",
        data=json.dumps(body).encode("utf-8"),
        headers={"Content-Type": "application/json"},
    )
    started = time.perf_counter()
    try:
        with urllib.request.urlopen(req, timeout=900) as resp:
            data = json.loads(resp.read().decode("utf-8"))
    except urllib.error.URLError as exc:
        sys.exit(f"LM Studio не отвечает на {base_url}: {exc}. Запустите сервер (Developer → Start Server).")
    elapsed = round(time.perf_counter() - started, 1)
    content = data["choices"][0]["message"]["content"]
    meta = {
        "elapsed_s": elapsed,
        "model_reported": data.get("model"),
        "usage": data.get("usage"),
        "stats": data.get("stats"),
    }
    return content, meta


# ─── Вывод ───────────────────────────────────────────────────────────────────


def print_report(result: dict[str, Any]) -> None:
    print("\nКритерии:")
    for c in result["checks"]:
        mark = "OK  " if c["passed"] else "FAIL"
        block = " [блокирующий]" if c["blocking"] else ""
        print(f"  {mark} {c['id']} {c['name']}{block}: {c['detail']}")
    if result.get("field_report"):
        print("\nПо вопросам:")
        for row in result["field_report"]:
            status = "совпадает" if not row["errors"] else "; ".join(row["errors"])
            print(f"  {row['n'] or '+'}. {row['label']} — {status}")
    if result.get("metrics"):
        m = result["metrics"]
        print(
            f"\nИтог: верно {m['questions_correct']} из {m['questions_expected']}, "
            f"ошибок {m['errors']} ({m['errors_per_100']} на 100 вопросов), полнота {m['completeness_pct']} %"
        )
    print(f"Вердикт: {result['verdict']}")


def main() -> int:
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    src = parser.add_mutually_exclusive_group(required=True)
    src.add_argument("--answer", type=Path, help="файл с ответом модели, скопированным из чата")
    src.add_argument("--live", action="store_true", help="отправить контрольный запрос в LM Studio")
    parser.add_argument("--base-url", default="http://127.0.0.1:1234", help="адрес сервера LM Studio")
    parser.add_argument("--model", default="qwen3-8b", help="идентификатор модели в LM Studio")
    parser.add_argument("--build", default="", help="название сборки для протокола, например Qwen3-8B-Q4_K_M.gguf")
    parser.add_argument("--no-save", action="store_true", help="не сохранять результат в results/")
    args = parser.parse_args()

    expected = json.loads((HERE / "expected_form.json").read_text(encoding="utf-8"))
    stamp = datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%SZ")
    meta: dict[str, Any] = {}

    if args.live:
        answer, meta = ask_lm_studio(args.base_url, args.model, DEFAULT_SETTINGS)
        source = f"live:{args.base_url}"
        if not args.no_save:
            RESULTS.mkdir(exist_ok=True)
            (RESULTS / f"answer-{stamp}.txt").write_text(answer, encoding="utf-8")
        print(f"Ответ получен за {meta['elapsed_s']} с")
    else:
        answer = args.answer.read_text(encoding="utf-8")
        source = f"file:{args.answer.name}"

    result = check(answer, expected)
    print_report(result)

    if not args.no_save:
        RESULTS.mkdir(exist_ok=True)
        record = {
            "checked_at": datetime.now(timezone.utc).isoformat(timespec="seconds"),
            "source": source,
            "model": args.model,
            "build": args.build,
            "settings": DEFAULT_SETTINGS if args.live else "см. протокол",
            **meta,
            **result,
        }
        out = RESULTS / f"check-{stamp}.json"
        out.write_text(json.dumps(record, ensure_ascii=False, indent=2), encoding="utf-8")
        print(f"Результат: {out}")
    return 0 if result["verdict"] == "принят" else 1


if __name__ == "__main__":
    raise SystemExit(main())
