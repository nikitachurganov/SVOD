#!/usr/bin/env python3
"""Слайды для защиты ПЗ № 3: минимум текста, по одной мысли на слайд, схемы из СВОД_ПР3_схемы.drawio.

    python docs/module3/build_slides.py

Текст рассказа к слайдам — docs/module3/ЗАЩИТА.md.
"""

from __future__ import annotations

import importlib.util
import re
import subprocess
import sys
from html import escape
from pathlib import Path

HERE = Path(__file__).resolve().parent
OUT_PDF = HERE / "СВОД_ПР3_Защита.pdf"

_spec = importlib.util.spec_from_file_location("pz3_build", HERE / "build_pdf.py")
pz3 = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(pz3)

ORANGE, INK, MUTED = pz3.ORANGE, pz3.INK, pz3.MUTED


def md(s: str) -> str:
    """`код` и **жирный** в строке слайда."""
    out = escape(s)
    out = re.sub(r"`([^`]+)`", r"<code>\1</code>", out)
    return re.sub(r"\*\*([^*]+)\*\*", r"<b>\1</b>", out)


def slide(title: str, body: str, cls: str = "") -> str:
    return f'<section class="slide {cls}"><h1>{md(title)}</h1><div class="body">{body}</div></section>'


def bullets(items: list[str]) -> str:
    return "<ul>" + "".join(f"<li>{md(i)}</li>" for i in items) + "</ul>"


def table(head: list[str], rows: list[list[str]], cls: str = "") -> str:
    h = "".join(f"<th>{md(c)}</th>" for c in head)
    r = "".join("<tr>" + "".join(f"<td>{md(c)}</td>" for c in row) + "</tr>" for row in rows)
    return f'<table class="{cls}"><thead><tr>{h}</tr></thead><tbody>{r}</tbody></table>'


def note(text: str) -> str:
    return f'<div class="note">{md(text)}</div>'


def build(svgs: list[str]) -> str:
    c1, c2a, c2b, c3 = svgs
    s = []

    s.append(
        '<section class="slide title"><div class="kicker">Практическая работа № 3 · Модуль 3</div>'
        "<h1>Архитектура цифрового решения «СВОД»</h1>"
        '<div class="sub">ПР-03 «Создание электронной формы в конструкторе»<br>'
        "Импорт утверждённой анкеты в форму · боевой сервис surveys.svodservice.ru</div>"
        '<div class="date">5 декабря 2026 г.</div></section>'
    )

    s.append(slide(
        "1. Процесс и проблема",
        '<div class="flow"><div class="box">Вход<b>утверждённый текст анкеты</b><span>из ПР-02</span></div>'
        '<div class="arr">→</div><div class="box hl">ПР-03<b>Создание формы в конструкторе</b><span>вручную</span></div>'
        '<div class="arr">→</div><div class="box">Результат<b>сохранённый черновик формы</b><span>в ПР-04</span></div></div>'
        '<div class="kpis">'
        '<div><b>54</b><span>ручные операции<br>на 10 вопросов</span></div>'
        '<div><b>32 мин</b><span>на анкету<br>из 10 вопросов</span></div>'
        '<div><b>20–30</b><span>ошибок на 100<br>перенесённых вопросов</span></div>'
        '<div class="goal"><b>≤ 22,4 мин</b><span>цель: −30 %</span></div>'
        "</div>",
    ))

    s.append(slide(
        "2. Как будет: что делает система, что человек",
        table(
            ["Операции ПР-03", "Кто выполняет"],
            [
                ["1–2. Открыть СВОД → «Импорт анкеты»", "человек"],
                ["Вставить текст, нажать «Собрать форму»", "человек"],
                ["3–8. Название, вопросы, типы, варианты, обязательность", "**система: модель + проверка**"],
                ["Просмотреть черновик, исправить пометки", "человек"],
                ["9. «Сохранить черновик»", "**человек решает**"],
            ],
        )
        + note("Модель пишет только в `survey_imports`. Опрос в `surveys` появляется только по кнопке человека. Публикация — отдельно, в ПР-04.")
        + '<div class="big">54 действия → 5 + исправления</div>',
    ))

    s.append(slide(
        "3. Что из ПЗ № 2 повлияло на архитектуру",
        table(
            ["Факт", "Решение"],
            [
                ["10 из 10, 0 ошибок — но проверена одна анкета", "Проверка ответа на сервере + утверждает человек"],
                ["Ответ модели 102 с, nginx в проде ждёт 120 с", "Вызов модели — в фоне"],
                ["Qwen3-8B больше нет в OpenRouter (с 08.11.2026)", "Модель прода `glm-5.3-flash`, проверку повторить"],
                ["Сервер в РФ, OpenRouter — только через прокси", "Проверка доступности и ручной путь"],
            ],
        ),
    ))

    s.append(slide(
        "4. Ограничения → требования → проверка",
        table(
            ["Ограничение", "Требование", "Как проверить"],
            [
                ["**О1 Время**: ПР-03 ≤ 22,4 мин, модель ≤ 120 с", "Импорт в фоне, API отвечает за 1 с", "Контрольная анкета → черновик ≤ 120 с"],
                ["**О2 Качество**: ≤ 2 ошибок на 10 вопросов", "Проверка ответа на сервере, сохраняет только человек", "Убрать вопрос → «Найдено 9 из 10», опрос не создан"],
                ["**О3 Конфиденциальность**: текст уходит за рубеж", "Маскирование, `data_collection: deny`, текст не в журналах", "В запросе `[EMAIL_1]` вместо адреса"],
                ["**О4 Доступность**: прокси и OpenRouter могут отказать", "Проверка до запуска, «Создать вручную», письмо админу", "Недоступный прокси → кнопка выключена, вручную работает"],
                ["**О5 Ресурсы**: 3 ГБ, без GPU, ИИ за токены", "Внешний API, без новых сервисов, учёт токенов", "Те же контейнеры, расход в журнале ИИ"],
            ],
            "small",
        ),
    ))

    s.append(slide("5. C1 — контекст системы", f'<div class="fig">{c1}</div>', "diagram"))
    s.append(slide(
        "6. C2 — распределение работы",
        f'<div class="fig">{c2a}</div>'
        + note("Состояние процесса — только в БД: `queued` → `running` → `ready` / `failed` → `accepted`"),
        "diagram",
    ))

    s.append(slide(
        "7. Выбор ПО: два ключевых решения",
        '<div class="two">'
        "<div><h2>Как вызывать модель</h2>"
        + table(
            ["Вариант", "Ответ до 120 с", "Новые сервисы", ""],
            [
                ["Синхронно из API", "нет", "нет", "✗"],
                ["Celery + Redis", "да", "Redis + Celery", "✗ избыточно"],
                ["**worker + очередь в PostgreSQL**", "да", "нет", "**✓**"],
            ],
            "small",
        )
        + "</div><div><h2>Где запускать модель</h2>"
        + table(
            ["Вариант", "Данные в РФ", "Сервер", "Выбор моделей", ""],
            [
                ["Свой GPU-сервер", "да", "аренда 24/7", "любая", "✗ дорого"],
                ["YandexGPT / GigaChat", "да", "не нужен", "один поставщик", "запасной"],
                ["**OpenRouter**", "нет → маскирование, deny", "не нужен", "много разработчиков", "**✓**"],
            ],
            "small",
        )
        + "</div></div>"
        + note("Остальные блоки (VPS в РФ, React, nginx, FastAPI, PostgreSQL, прокси, маскирование) — таблица 4.1 в документе."),
    ))

    s.append(slide("8. C2 — итоговая, с технологиями", f'<div class="fig">{c2b}</div>', "diagram"))
    s.append(slide("9. C3 — внутри worker: 4 требования из 5", f'<div class="fig">{c3}</div>', "diagram"))

    s.append(slide(
        "10. Сценарий: импорт контрольной анкеты",
        '<ol class="steps">'
        "<li>Вставить текст → «Собрать форму»</li>"
        "<li>API: путь до модели работает?</li>"
        "<li>Задача <code>queued</code> → номер задачи браузеру (шаги 3–4)</li>"
        '<li value="5">Worker берёт задачу из очереди</li>'
        "<li>Маскирование → прокси → OpenRouter</li>"
        "<li>Проверка: 10 из 10 → <code>ready</code>, текст стёрт, токены списаны</li>"
        "<li>Браузер открывает черновик</li>"
        "<li>«Сохранить» → опрос <code>draft</code> + задача <code>accepted</code></li>"
        "</ol>"
        '<div class="big">≈ 10–14 мин вместо 32</div>',
    ))

    s.append(slide(
        "11. Сбой: отказал прокси (О4)",
        '<ol class="steps">'
        "<li>Ошибка соединения → 1 повтор → <code>failed / model_unavailable</code></li>"
        "<li>Текст анкеты стёрт из БД, токены не списаны</li>"
        "<li>Пользователь: «ИИ недоступен» + «Создать вручную», текст остался в поле</li>"
        "<li>≥ 10 сбоев за 30 мин → письмо администратору</li>"
        "<li>Администратор: <code>check-ai-proxy.sh</code> → замена прокси → перезапуск</li>"
        "</ol>"
        + note("Процесс не останавливается: форму можно собрать вручную, как раньше."),
    ))

    s.append(slide(
        "12. Итог",
        '<div class="qa">'
        "<div><h2>Какое ограничение повлияло на выбор ПО</h2>"
        + bullets(["**О5 + О3** → внешний API + маскирование", "**О1 + О5** → worker + очередь в PostgreSQL"])
        + "</div><div><h2>Где выполняется требование</h2>"
        + bullets(["**Т1** → связь 6, LLM-клиент (120 с), связи 1, 4, 8", "**Т3** → маскирование и сборка запроса (C3)"])
        + "</div><div><h2>Как проверить</h2>"
        + bullets(["Контрольная анкета ≤ 120 с + `check_control.py`", "Два импорта → второй в очереди", "Недоступный прокси → `failed` + ручной путь"])
        + "</div></div>",
    ))

    return "".join(s)


CSS = f"""
@page {{ size: 297mm 167mm; margin: 0; }}
* {{ box-sizing: border-box; }}
body {{ margin: 0; font-family: 'Segoe UI', Arial, sans-serif; color: {INK}; }}
.slide {{ width: 297mm; height: 167mm; padding: 10mm 15mm 9mm; break-after: page; position: relative;
  display: flex; flex-direction: column; overflow: hidden; border-top: 3mm solid {ORANGE}; }}
.slide h1 {{ font-size: 22pt; margin: 0 0 6mm; color: #2E2E2E; }}
.slide .body {{ flex: 1; min-height: 0; display: flex; flex-direction: column; justify-content: center; }}
.slide.diagram h1 {{ margin-bottom: 2mm; }}
.slide.diagram .body {{ justify-content: flex-start; }}
.fig {{ flex: 1; min-height: 0; display: flex; justify-content: center; }}
.fig svg {{ width: 100%; height: 100%; }}
ul, ol {{ margin: 0; padding-left: 8mm; font-size: 17pt; line-height: 1.45; }}
.steps li {{ margin-bottom: 1.5mm; }}
code {{ font-family: Consolas, monospace; font-size: 0.88em; background: #F5EFEA; padding: 0 1.2mm; border-radius: 2px; }}
table {{ width: 100%; border-collapse: collapse; font-size: 14pt; }}
table.small {{ font-size: 13pt; }}
th {{ background: {ORANGE}; color: #fff; text-align: left; padding: 2mm 3mm; font-weight: 600; }}
td {{ padding: 2mm 3mm; border-bottom: 0.5pt solid #E5DDD6; vertical-align: top; }}
tbody tr:nth-child(even) td {{ background: #FAF6F2; }}
.note {{ margin-top: 5mm; border-left: 2mm solid {ORANGE}; background: #FDF1E8; padding: 3mm 5mm; font-size: 15pt; }}
.diagram .note {{ margin-top: 2mm; font-size: 12pt; padding: 2mm 4mm; }}
.big {{ margin-top: 6mm; font-size: 22pt; font-weight: 700; color: {ORANGE}; }}
.flow {{ display: flex; align-items: stretch; gap: 4mm; margin-bottom: 10mm; }}
.flow .box {{ flex: 1; border: 0.8pt solid #CFC6BE; border-radius: 3mm; padding: 4mm 5mm; font-size: 13pt; color: {MUTED}; }}
.flow .box b {{ display: block; color: {INK}; font-size: 15pt; margin: 1mm 0; }}
.flow .box span {{ font-size: 11pt; }}
.flow .hl {{ background: #FDEBDD; border-color: {ORANGE}; }}
.flow .arr {{ align-self: center; font-size: 26pt; color: {ORANGE}; }}
.kpis {{ display: flex; gap: 6mm; }}
.kpis div {{ flex: 1; display: flex; flex-direction: column; }}
.kpis b {{ font-size: 30pt; color: #2E2E2E; }}
.kpis span {{ font-size: 12pt; color: {MUTED}; }}
.kpis .goal b {{ color: {ORANGE}; }}
.two {{ display: flex; gap: 8mm; }}
.two > div {{ flex: 1; }}
h2 {{ font-size: 16pt; color: {ORANGE}; margin: 0 0 3mm; }}
.qa {{ display: flex; gap: 8mm; }}
.qa > div {{ flex: 1; border-top: 1mm solid {ORANGE}; padding-top: 4mm; }}
.qa ul {{ font-size: 17pt; padding-left: 6mm; }}
.title {{ justify-content: center; }}
.title .kicker {{ font-size: 13pt; color: {MUTED}; text-transform: uppercase; letter-spacing: 0.04em; }}
.title h1 {{ font-size: 34pt; color: {ORANGE}; margin: 5mm 0; }}
.title .sub {{ font-size: 16pt; color: {MUTED}; line-height: 1.5; }}
.title .date {{ position: absolute; bottom: 10mm; font-size: 12pt; color: {MUTED}; }}
"""


def main() -> int:
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")
    pz3.BUILD.mkdir(exist_ok=True)
    chrome = next((p for p in pz3.pz2.CHROME_PATHS if p.exists()), None)
    if chrome is None:
        print("Chrome не найден")
        return 1
    svgs = pz3.render_drawio(chrome)
    if not svgs:
        print("ВНИМАНИЕ: схемы из .drawio не отрисованы, берутся схемы из кода")
        svgs = [fn() for _, fn in pz3.DIAGRAMS]
    # На слайде схема заполняет отведённую область целиком, сохраняя пропорции
    svgs = [s.replace('style="width:100%;height:auto;display:block"', 'preserveAspectRatio="xMidYMid meet"') for s in svgs]
    page = pz3.BUILD / "slides.html"
    page.write_text(
        '<!DOCTYPE html><html lang="ru"><head><meta charset="utf-8"><title>СВОД · Защита ПЗ № 3</title>'
        f"<style>{CSS}</style></head><body>{build(svgs)}</body></html>",
        encoding="utf-8",
    )
    subprocess.run(
        [str(chrome), "--headless=new", "--disable-gpu", "--no-pdf-header-footer", f"--print-to-pdf={OUT_PDF}", page.resolve().as_uri()],
        check=True, capture_output=True, timeout=180,
    )
    print(f"PDF: {OUT_PDF}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
