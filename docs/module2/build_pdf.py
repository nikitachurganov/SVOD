#!/usr/bin/env python3
"""Собрать PDF отчёта по практической работе № 2 из REPORT.md и control/protocol.md.

Схемы Mermaid из отчёта заменяются нарисованными здесь SVG (по порядку блоков), чтобы
не скачивать библиотеки. Печать — headless Chrome. Запуск после правки отчёта или протокола:

    python docs/module2/build_pdf.py
"""

from __future__ import annotations

import html
import math
import re
import subprocess
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
BUILD = HERE / "build"
OUT_PDF = HERE / "СВОД_ПР2_Техническое_решение.pdf"
CHROME_PATHS = [
    Path(r"C:\Program Files\Google\Chrome\Application\chrome.exe"),
    Path(r"C:\Program Files (x86)\Google\Chrome\Application\chrome.exe"),
    Path(r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe"),
]

ORANGE = "#E8762D"
INK = "#2B2B2B"
MUTED = "#6B6B6B"
LINE = "#555555"
FILL_NEW = "#FDEBDD"
FILL_SYS = "#F4F4F2"
FILL_EXT = "#FFFFFF"

# ─── Схемы ────────────────────────────────────────────────────────────────────


class Diagram:
    """Простая схема: рамки-группы, блоки и прямые стрелки между краями блоков."""

    def __init__(self, width: int, height: int) -> None:
        self.w, self.h = width, height
        self.boxes: dict[str, tuple[float, float, float, float, str]] = {}
        self.parts: list[str] = []
        self.top: list[str] = []

    def frame(self, x: float, y: float, w: float, h: float, title: str, dashed: bool = False) -> None:
        dash = ' stroke-dasharray="6 4"' if dashed else ""
        self.parts.append(
            f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="10" fill="#FBF8F5" '
            f'stroke="#D9D2CB"{dash}/>'
            f'<text x="{x + 12}" y="{y + 20}" class="ft">{html.escape(title)}</text>'
        )

    def box(
        self,
        key: str,
        x: float,
        y: float,
        w: float,
        h: float,
        text: str,
        kind: str = "sys",
        shape: str = "rect",
    ) -> None:
        fill, stroke, dash = {
            "new": (FILL_NEW, ORANGE, ""),
            "sys": (FILL_SYS, "#8A8A8A", ""),
            "user": ("#FFFFFF", ORANGE, ""),
            "ext": (FILL_EXT, "#8A8A8A", ' stroke-dasharray="5 4"'),
            "store": ("#FFFFFF", "#8A8A8A", ""),
        }[kind]
        if shape == "diamond":
            cx, cy = x + w / 2, y + h / 2
            pts = f"{cx},{y} {x + w},{cy} {cx},{y + h} {x},{cy}"
            self.parts.append(f'<polygon points="{pts}" fill="#FFFFFF" stroke="{ORANGE}" stroke-width="1.4"/>')
        elif kind == "store":
            # Хранилище: прямоугольник с двойной верхней линией
            self.parts.append(
                f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="6" fill="{fill}" stroke="{stroke}" stroke-width="1.3"/>'
                f'<line x1="{x}" y1="{y + 7}" x2="{x + w}" y2="{y + 7}" stroke="{stroke}" stroke-width="1"/>'
            )
        else:
            self.parts.append(
                f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="8" fill="{fill}" '
                f'stroke="{stroke}" stroke-width="1.4"{dash}/>'
            )
        lines = text.split("\n")
        lh = 14
        y0 = y + h / 2 - (len(lines) - 1) * lh / 2 + 4
        for i, line in enumerate(lines):
            cls = "bt" if i == 0 else "bs"
            self.parts.append(
                f'<text x="{x + w / 2}" y="{y0 + i * lh}" text-anchor="middle" class="{cls}">{html.escape(line)}</text>'
            )
        self.boxes[key] = (x, y, w, h, shape)

    def _edge(self, key: str, tx: float, ty: float) -> tuple[float, float]:
        x, y, w, h, shape = self.boxes[key]
        cx, cy = x + w / 2, y + h / 2
        dx, dy = tx - cx, ty - cy
        if dx == 0 and dy == 0:
            return cx, cy
        hw, hh = w / 2, h / 2
        if shape == "diamond":
            t = 1 / (abs(dx) / hw + abs(dy) / hh)
        else:
            t = min(hw / abs(dx) if dx else math.inf, hh / abs(dy) if dy else math.inf)
        return cx + dx * t, cy + dy * t

    def center(self, key: str) -> tuple[float, float]:
        x, y, w, h, _ = self.boxes[key]
        return x + w / 2, y + h / 2

    def arrow(
        self,
        a: str,
        b: str,
        label: str = "",
        dashed: bool = False,
        lx: float = 0,
        ly: float = 0,
        both: bool = False,
        head: bool = True,
        ax: float = 0,
        bx: float = 0,
    ) -> None:
        """Стрелка a → b. ax/bx сдвигают точку привязки по горизонтали (для вертикальных линий)."""
        (acx, acy), (bcx, bcy) = self.center(a), self.center(b)
        acx += ax
        bcx += bx
        x1, y1 = self._edge(a, bcx, bcy) if not ax else (acx, self._edge(a, acx, bcy)[1])
        x2, y2 = self._edge(b, acx, acy) if not bx else (bcx, self._edge(b, bcx, acy)[1])
        dash = ' stroke-dasharray="6 4"' if dashed else ""
        end = ' marker-end="url(#ah)"' if head else ""
        start = ' marker-start="url(#ah)"' if both else ""
        self.parts.append(
            f'<line x1="{x1:.1f}" y1="{y1:.1f}" x2="{x2:.1f}" y2="{y2:.1f}" stroke="{LINE}" '
            f'stroke-width="1.3"{dash}{end}{start}/>'
        )
        if label:
            mx, my = (x1 + x2) / 2 + lx, (y1 + y2) / 2 + ly
            lines = label.split("\n")
            width = max(len(s) for s in lines) * 5.9 + 10
            height = len(lines) * 13 + 4
            self.top.append(
                f'<rect x="{mx - width / 2:.1f}" y="{my - height / 2:.1f}" width="{width:.1f}" '
                f'height="{height}" rx="3" fill="#FFFFFF" fill-opacity="0.92"/>'
            )
            for i, line in enumerate(lines):
                self.top.append(
                    f'<text x="{mx:.1f}" y="{my - height / 2 + 13 + i * 13:.1f}" text-anchor="middle" '
                    f'class="lb">{html.escape(line)}</text>'
                )

    def svg(self) -> str:
        defs = (
            "<defs>"
            f'<marker id="ah" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">'
            f'<path d="M0,0 L10,5 L0,10 z" fill="{LINE}"/></marker>'
            "</defs>"
        )
        style = (
            "<style>"
            f".ft{{font:600 12px 'Segoe UI',Arial,sans-serif;fill:{MUTED}}}"
            f".bt{{font:600 12px 'Segoe UI',Arial,sans-serif;fill:{INK}}}"
            f".bs{{font:11px 'Segoe UI',Arial,sans-serif;fill:{MUTED}}}"
            f".lb{{font:10.5px 'Segoe UI',Arial,sans-serif;fill:#3A3A3A}}"
            "</style>"
        )
        return (
            f'<svg viewBox="0 0 {self.w} {self.h}" xmlns="http://www.w3.org/2000/svg" class="diagram">'
            + style
            + defs
            + "".join(self.parts)
            + "".join(self.top)
            + "</svg>"
        )


def legend(d: Diagram, y: float, items: list[tuple[str, str]]) -> None:
    x = 20
    for kind, text in items:
        fill, stroke, dash = {
            "new": (FILL_NEW, ORANGE, ""),
            "sys": (FILL_SYS, "#8A8A8A", ""),
            "user": ("#FFFFFF", ORANGE, ""),
            "ext": ("#FFFFFF", "#8A8A8A", ' stroke-dasharray="4 3"'),
            "line": ("", "", ""),
        }[kind]
        if kind == "line":
            d.top.append(
                f'<line x1="{x}" y1="{y + 7}" x2="{x + 26}" y2="{y + 7}" stroke="{LINE}" stroke-width="1.3" '
                f'stroke-dasharray="6 4"/>'
            )
        else:
            d.top.append(
                f'<rect x="{x}" y="{y}" width="26" height="14" rx="3" fill="{fill}" stroke="{stroke}"{dash}/>'
            )
        d.top.append(f'<text x="{x + 33}" y="{y + 11}" class="lb">{html.escape(text)}</text>')
        x += 40 + len(text) * 6.0


def diagram_environment() -> str:
    d = Diagram(1060, 640)
    d.frame(20, 40, 250, 540, "Люди")
    d.frame(470, 40, 250, 540, "СВОД · surveys.svodservice.ru")
    d.frame(790, 40, 250, 540, "Внешние зависимости")
    d.box("gpt", 300, 50, 140, 50, "ChatGPT\nПР-02, вне СВОД", "ext")
    d.box("mkt", 40, 90, 200, 52, "Маркетолог\nавтор опроса", "user")
    d.box("team", 40, 200, 200, 52, "Команда\nредактор, читатель", "user")
    d.box("ch", 290, 255, 150, 60, "Каналы ПР-05\nTelegram, ВК, email", "ext")
    d.box("resp", 40, 410, 200, 52, "Респонденты\nанонимно, по ссылке", "user")
    d.box("adm", 40, 510, 200, 52, "Администратор СВОД", "user")
    d.box("web", 490, 130, 210, 56, "Веб-приложение\nредактор форм, импорт анкеты")
    d.box("api", 490, 290, 210, 56, "API сервиса\nFastAPI")
    d.box("db", 490, 450, 210, 56, "PostgreSQL\nформы, ответы, журнал ИИ", "store")
    d.box("lms", 810, 200, 210, 60, "LM Studio + Qwen3-8B\nпилот, на ноутбуке", "new")
    d.box("or", 810, 300, 210, 56, "OpenRouter\nбоевой ИИ, через прокси", "ext")
    d.box("svc", 810, 420, 210, 92, "Яндекс ID · ЮKassa\nпочтовый сервер\nЯндекс Метрика\nGitHub (код и выпуск)", "ext")

    d.arrow("gpt", "mkt", "текст анкеты", lx=12, ly=-6)
    d.arrow("mkt", "web", "вставляет текст анкеты", ly=-10)
    d.arrow("team", "web", "правит, смотрит", lx=30, ly=8)
    d.arrow("mkt", "ch", "размещает ссылку", lx=10, ly=-8)
    d.arrow("ch", "resp", "ссылка", lx=8, ly=-4)
    d.arrow("resp", "api", "ответы через публичную форму", lx=40, ly=-10)
    d.arrow("adm", "api", "администрирование", lx=50, ly=14)
    d.arrow("web", "api", "HTTPS, JSON", both=True, lx=36)
    d.arrow("api", "db", "SQL", lx=18)
    d.arrow("api", "lms", "текст анкеты →\n← схема формы", lx=-6, ly=-14)
    d.arrow("api", "or", "в боевом режиме", dashed=True, lx=10, ly=12)
    d.arrow("api", "svc", "вход, оплата, письма", dashed=True, lx=26, ly=24)
    legend(d, 600, [("user", "люди"), ("sys", "компонент СВОД"), ("new", "решение пилота"), ("ext", "внешний сервис")])
    return d.svg()


def diagram_architecture() -> str:
    d = Diagram(1060, 690)
    d.frame(20, 20, 380, 100, "Браузер")
    d.frame(20, 140, 760, 440, "Сервер приложения · Docker Compose")
    d.frame(800, 460, 240, 190, "Сервер модели")
    d.box("ui", 40, 50, 340, 56, "SPA: React + Vite\nредактор форм, окно «Импорт анкеты» (новое)", "new")
    d.box("ng", 40, 175, 230, 50, "nginx\nобратный прокси, TLS")
    d.box("api", 40, 270, 230, 50, "API: FastAPI\nPOST /api/surveys/ai-import (новый)", "new")
    d.box("imp", 40, 375, 230, 60, "survey_import_service (новый)\nпромпт → вызов модели → разбор", "new")
    d.box("llm", 40, 490, 230, 60, "LLM-клиент (доработка)\nOpenAI-совместимый, LLM_BASE_URL", "new")
    d.box("ss", 320, 265, 200, 60, "survey_service, ai_meter\nчерновик и учёт вызовов ИИ\n(есть)")
    d.box("san", 320, 375, 200, 60, "_sanitize_pages (есть)\nбелый список типов полей")
    d.box("wk", 570, 170, 190, 50, "worker (есть)\nоповещения о сбоях ИИ")
    d.box("pg", 570, 267, 190, 56, "PostgreSQL\nsurveys, ai_usage_log", "store")
    d.box("or", 810, 375, 220, 56, "OpenRouter\nбоевой режим", "ext")
    d.box("lms", 815, 490, 210, 60, "LM Studio\nllama.cpp, Vulkan · :1234", "new")
    d.box("gg", 815, 585, 210, 50, "Qwen3-8B-Q4_K_M.gguf\nдиск D:", "store")

    d.arrow("ui", "ng", "запрос: {text, organization_id}\nответ: pages (черновик)", lx=118, ly=-6, ax=-115, bx=-60, both=True)
    d.arrow("ng", "api", ax=-60, bx=-60, both=True)
    d.arrow("api", "imp", ax=-60, bx=-60, both=True)
    d.arrow("imp", "llm", ax=-60, bx=-60, both=True)
    d.arrow("llm", "lms", "HTTP JSON · /v1/chat/completions", ly=-12)
    d.arrow("llm", "or", "HTTPS через прокси", dashed=True, lx=40, ly=-14)
    d.arrow("lms", "gg", "веса", lx=20, head=False)
    d.arrow("imp", "san", "проверка ответа", ly=-10)
    d.arrow("api", "ss", "сохранить draft", ly=-12)
    d.arrow("ss", "pg", "SQL", ly=-10)
    d.arrow("wk", "pg", "читает журнал", lx=44)
    legend(d, 665, [("new", "новое или доработка"), ("sys", "есть в коде"), ("ext", "внешний сервис"), ("line", "только боевой режим")])
    return d.svg()


def diagram_deployment() -> str:
    d = Diagram(1060, 520)
    d.frame(200, 20, 840, 470, "Ноутбук HONOR · Windows 11 · Core Ultra 5 125H · 32 ГБ ОЗУ · Intel Arc (встроенная)")
    d.frame(225, 60, 360, 400, "Docker Desktop")
    d.box("user", 20, 110, 150, 56, "Маркетолог\nбраузер на ноутбуке", "user")
    d.box("fe", 255, 110, 300, 56, "frontend + nginx\nlocalhost:80")
    d.box("be", 255, 230, 300, 56, "api + worker\nFastAPI")
    d.box("db", 255, 350, 300, 56, "PostgreSQL\nтом Docker на ноутбуке", "store")
    d.box("lm", 650, 210, 360, 76, "LM Studio (приложение Windows)\nсервер 127.0.0.1:1234\nмодель в общей памяти iGPU", "new")
    d.box("fs", 650, 350, 360, 56, "D:\\LMStudio\\models\nQwen3-8B-Q4_K_M.gguf, 5,03 ГБ", "store")
    d.box("rep", 650, 90, 360, 76, "D:\\Git\\study\\SVOD\nкод, промпты, эталон,\nрезультаты проверок", "store")
    d.arrow("user", "fe", "HTTP", ly=-10)
    d.arrow("fe", "be", "/api", lx=22)
    d.arrow("be", "db", "SQL", lx=20)
    d.arrow("be", "lm", "host.docker.internal:1234", ly=-12)
    d.arrow("lm", "fs", "загрузка весов", lx=46)
    legend(d, 500, [("user", "пользователь"), ("sys", "контейнер"), ("new", "сервер модели")])
    return d.svg()


def diagram_release() -> str:
    d = Diagram(1060, 600)
    d.frame(20, 20, 320, 540, "1. Автоматические проверки · CI")
    d.frame(370, 20, 320, 540, "2. Подготовка версии")
    d.frame(720, 20, 320, 540, "3. Развёртывание")
    d.box("pr", 50, 60, 260, 50, "Pull request в main")
    d.box("lint", 50, 150, 260, 50, "eslint + tsc -b")
    d.box("build", 50, 240, 260, 50, "vite build")
    d.box("pt", 50, 330, 260, 56, "pytest backend\nмодель подменена заглушкой")
    d.box("cc", 50, 430, 260, 56, "check_control.py на эталоне\nпроверка самого контроля", "new")
    d.box("ap", 400, 60, 260, 90, "Владелец продукта\nразрешает выпуск?", shape="diamond")
    d.box("tag", 400, 200, 260, 50, "git tag vГГГГ.ММ.ДД")
    d.box("img", 400, 290, 260, 56, "сборка образов\nфронтенд — локально")
    d.box("mr", 400, 390, 260, 56, "model-release.json\nфайл модели, SHA-256, пресет", "new")
    d.box("bk", 750, 60, 260, 56, "бэкап БД +\nтег prev у текущего образа")
    d.box("up", 750, 150, 260, 46, "docker compose up -d")
    d.box("hc", 750, 230, 260, 46, "/api/health = ok")
    d.box("live", 750, 310, 260, 56, "check_control.py --live\nконтрольный запрос", "new")
    d.box("ok", 750, 395, 260, 70, "Принят?", shape="diamond")
    d.box("done", 750, 495, 120, 46, "выпуск готов")
    d.box("rb", 890, 495, 120, 46, "откат 5.4", "user")
    for a, b in [("pr", "lint"), ("lint", "build"), ("build", "pt"), ("pt", "cc")]:
        d.arrow(a, b)
    d.arrow("cc", "ap", "CI зелёный", lx=-6, ly=30)
    d.arrow("ap", "tag", "да", lx=14)
    d.arrow("tag", "img")
    d.arrow("img", "mr")
    d.arrow("mr", "bk", "выпуск", lx=-10, ly=40)
    d.arrow("bk", "up")
    d.arrow("up", "hc")
    d.arrow("hc", "live")
    d.arrow("live", "ok")
    d.arrow("ok", "done", "да", lx=-14)
    d.arrow("ok", "rb", "нет", lx=14)
    return d.svg()


DIAGRAMS = [
    ("Рис. 1. Цифровая среда операции", diagram_environment),
    ("Рис. 2. Архитектура приложения: компоненты, хранилища и программные интерфейсы", diagram_architecture),
    ("Рис. 3. Размещение в учебном пилоте: где работают компоненты, модель и данные", diagram_deployment),
    ("Рис. 4. Выпуск: автоматические проверки, подготовка версии, развёртывание и откат", diagram_release),
]

# ─── Markdown → HTML (то подмножество, что есть в отчёте) ─────────────────────


def inline(text: str) -> str:
    out = html.escape(text, quote=False)
    out = re.sub(r"`([^`]+)`", r"<code>\1</code>", out)
    out = re.sub(r"\*\*([^*]+)\*\*", r"<strong>\1</strong>", out)

    def link(m: re.Match[str]) -> str:
        label, href = m.group(1), m.group(2)
        if href.startswith("http"):
            return f'<a href="{href}">{label}</a>'
        return label if "<code>" in label else f"<code>{label}</code>"

    out = re.sub(r"\[([^\]]+)\]\(([^)]+)\)", link, out)
    out = re.sub(r'(?<![">])(https?://[^\s<]+)', r'<a href="\1">\1</a>', out)
    return out


def split_row(line: str) -> list[str]:
    body = line.strip()
    if body.startswith("|"):
        body = body[1:]
    if body.endswith("|"):
        body = body[:-1]
    cells, cur, i = [], "", 0
    while i < len(body):
        ch = body[i]
        if ch == "\\" and i + 1 < len(body) and body[i + 1] == "|":
            cur += "|"
            i += 2
            continue
        if ch == "|":
            cells.append(cur.strip())
            cur = ""
        else:
            cur += ch
        i += 1
    cells.append(cur.strip())
    return cells


def md_to_html(md: str, diagram_iter, h2_break: bool = True) -> str:
    lines = md.splitlines()
    out: list[str] = []
    i = 0
    first_h2 = True
    while i < len(lines):
        line = lines[i]
        s = line.strip()
        if not s:
            i += 1
            continue
        if s.startswith("```"):
            lang = s[3:].strip()
            block = []
            i += 1
            while i < len(lines) and not lines[i].strip().startswith("```"):
                block.append(lines[i])
                i += 1
            i += 1
            if lang == "mermaid":
                caption, fn = next(diagram_iter)
                out.append(f"<figure>{fn()}<figcaption>{html.escape(caption)}</figcaption></figure>")
            else:
                out.append(f"<pre>{html.escape(chr(10).join(block))}</pre>")
            continue
        if s == "---":
            i += 1
            continue
        m = re.match(r"^(#{1,4})\s+(.*)$", s)
        if m:
            level = len(m.group(1))
            cls = ""
            if level == 2 and h2_break and not first_h2:
                # Короткий список источников идёт следом за последним разделом
                cls = ' class="nb"' if m.group(2).strip() == "Источники" else ' class="pb"'
            if level == 2:
                first_h2 = False
            out.append(f"<h{level}{cls}>{inline(m.group(2))}</h{level}>")
            i += 1
            continue
        if s.startswith("|"):
            rows = []
            while i < len(lines) and lines[i].strip().startswith("|"):
                rows.append(split_row(lines[i]))
                i += 1
            header = rows[0]
            body = [r for r in rows[1:] if not all(re.fullmatch(r":?-{2,}:?", c) for c in r)]
            wide = " wide" if len(header) >= 6 else ""
            if len(body) <= 14:
                wide += " keep"  # короткую таблицу не разрываем между страницами
            t = [f'<table class="t{wide}"><thead><tr>']
            t += [f"<th>{inline(c)}</th>" for c in header]
            t.append("</tr></thead><tbody>")
            for r in body:
                t.append("<tr>" + "".join(f"<td>{inline(c)}</td>" for c in r) + "</tr>")
            t.append("</tbody></table>")
            out.append("".join(t))
            continue
        if s.startswith(">"):
            quote = []
            while i < len(lines) and lines[i].strip().startswith(">"):
                quote.append(lines[i].strip()[1:].strip())
                i += 1
            out.append(f'<div class="note">{inline(" ".join(quote))}</div>')
            continue
        if re.match(r"^(-|\d+\.)\s+", s):
            ordered = bool(re.match(r"^\d+\.", s))
            tag = "ol" if ordered else "ul"
            items: list[str] = []
            while i < len(lines) and lines[i].strip():
                raw = lines[i]
                st = raw.strip()
                if re.match(r"^(-|\d+\.)\s+", st) and not raw.startswith("  "):
                    items.append(inline(re.sub(r"^(-|\d+\.)\s+", "", st)))
                elif re.match(r"^-\s+", st):
                    items[-1] += f"<ul><li>{inline(st[2:])}</li></ul>"
                else:
                    items[-1] += " " + inline(st)
                i += 1
            html_items = "".join(f"<li>{it}</li>" for it in items).replace("</ul><ul>", "")
            out.append(f"<{tag}>{html_items}</{tag}>")
            continue
        para = []
        while i < len(lines) and lines[i].strip() and not re.match(r"^(#|\||```|>|-\s|\d+\.\s)", lines[i].strip()):
            para.append(inline(lines[i].strip()))
            i += 1
        out.append("<p>" + "<br>".join(para) + "</p>")
    return "\n".join(out)


# ─── Сборка ───────────────────────────────────────────────────────────────────

CSS = f"""
@page {{
  size: A4;
  margin: 14mm 14mm 16mm 14mm;
  @bottom-left {{ content: "СВОД · Техническое решение · Практическая работа № 2"; font: 8pt 'Segoe UI', Arial, sans-serif; color: {ORANGE}; border-top: 0.6pt solid {ORANGE}; padding-top: 3mm; vertical-align: top; }}
  @bottom-right {{ content: "Стр. " counter(page); font: 8pt 'Segoe UI', Arial, sans-serif; color: {ORANGE}; border-top: 0.6pt solid {ORANGE}; padding-top: 3mm; vertical-align: top; }}
}}
@page cover {{ @bottom-left {{ content: none; border: 0; }} @bottom-right {{ content: none; border: 0; }} }}
* {{ box-sizing: border-box; }}
body {{ font-family: 'Segoe UI', Arial, sans-serif; font-size: 9pt; line-height: 1.35; color: {INK}; margin: 0; }}
.cover {{ page: cover; height: 255mm; display: flex; flex-direction: column; padding-top: 70mm; }}
.cover .kicker {{ font-size: 12pt; letter-spacing: 0.04em; color: {MUTED}; text-transform: uppercase; }}
.cover h1 {{ font-size: 30pt; line-height: 1.1; color: {ORANGE}; margin: 6mm 0 5mm; font-weight: 700; }}
.cover .sub {{ font-size: 13pt; color: {MUTED}; max-width: 150mm; }}
.cover .meta {{ margin-top: 22mm; font-size: 9.5pt; line-height: 1.6; }}
.cover .date {{ margin-top: auto; font-size: 12pt; color: {MUTED}; }}
h2 {{ font-size: 15pt; margin: 0 0 3mm; break-after: avoid; font-weight: 700; color: #2E2E2E; }}
h2.pb {{ margin-top: 7mm; }}
.appendix-title {{ break-before: page; }}
h3 {{ font-size: 11pt; color: {ORANGE}; margin: 4mm 0 1.5mm; break-after: avoid; }}
h4 {{ font-size: 10.5pt; margin: 4mm 0 2mm; }}
p {{ margin: 0 0 2mm; }}
ul, ol {{ margin: 0 0 2mm; padding-left: 6mm; }}
li {{ margin-bottom: 0.6mm; }}
code {{ font-family: Consolas, 'Courier New', monospace; font-size: 8.6pt; background: #F5EFEA; padding: 0 1.2mm; border-radius: 2px; }}
pre {{ font-family: Consolas, 'Courier New', monospace; font-size: 8.4pt; background: #F7F3EF; border-left: 2.5pt solid {ORANGE}; padding: 2.5mm 3mm; white-space: pre-wrap; word-break: break-word; margin: 0 0 3mm; }}
a {{ color: #B4581A; text-decoration: none; word-break: break-all; }}
table.t {{ width: 100%; border-collapse: collapse; margin: 1mm 0 3mm; font-size: 8.2pt; }}
table.t.wide {{ font-size: 7.4pt; }}
table.t th {{ background: {ORANGE}; color: #fff; font-weight: 600; text-align: left; padding: 1.2mm 1.8mm; border: 0.5pt solid #E5DDD6; vertical-align: bottom; }}
table.t th code {{ background: rgba(255,255,255,0.22); color: #fff; }}
h2.nb {{ break-before: auto; margin-top: 8mm; }}
table.t td {{ padding: 0.9mm 1.8mm; border: 0.5pt solid #E5DDD6; vertical-align: top; }}
table.t tbody tr:nth-child(even) td {{ background: #FAF6F2; }}
table.t tr {{ break-inside: avoid; }}
table.t.keep {{ break-inside: avoid; }}
h3, h4 {{ break-after: avoid; }}
p:has(+ table.t) {{ break-after: avoid; }}
thead {{ display: table-header-group; }}
.note {{ border: 0.8pt solid {ORANGE}; background: #FDF1E8; padding: 3mm 4mm; margin: 2mm 0 4mm; font-weight: 600; }}
figure {{ margin: 1mm 0 3mm; break-inside: avoid; }}
figure svg {{ width: 100%; height: auto; display: block; }}
figcaption {{ font-size: 8.4pt; color: {MUTED}; margin-top: 1.5mm; text-align: center; }}
"""


def build_html() -> str:
    report = (HERE / "REPORT.md").read_text(encoding="utf-8")
    protocol = (HERE / "control" / "protocol.md").read_text(encoding="utf-8")

    # Шапка отчёта уходит на титул, в тело не попадает
    body_md = report.split("\n---\n", 1)[1]
    body = md_to_html(body_md, iter(DIAGRAMS))

    proto_md = re.sub(r"^# .*\n", "", protocol, count=1).replace("\n## ", "\n### ")
    proto = md_to_html(proto_md, iter([]), h2_break=False)

    cover = """
<section class="cover">
  <div class="kicker">Отчёт по практической работе № 2 · Модуль 2</div>
  <h1>Проектирование технического решения «СВОД»</h1>
  <div class="sub">Цифровая среда, архитектура, защита данных, выпуск и откат, выбор языковой модели и контрольный запуск в LM Studio</div>
  <div class="meta">
    Основа: модель As Is из практической работы № 1 (отчёт от 28 ноября 2026 г.).<br>
    Процесс: ПР-03 «Создание электронной формы в конструкторе».<br>
    Операция для языковой модели: перевод утверждённой анкеты из текста в структуру формы (операции 3–8).<br>
    Модель для запуска: Qwen3-8B, сборка Q4_K_M, LM Studio.
  </div>
  <div class="date">4 декабря 2026 г.</div>
</section>"""
    appendix = f'<h2 class="appendix-title">Приложение. Протокол контрольного запуска</h2>\n{proto}'
    return (
        '<!DOCTYPE html><html lang="ru"><head><meta charset="utf-8">'
        "<title>СВОД · Практическая работа № 2</title>"
        f"<style>{CSS}</style></head><body>{cover}{body}{appendix}</body></html>"
    )


def main() -> int:
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")
    BUILD.mkdir(exist_ok=True)
    page = BUILD / "report.html"
    page.write_text(build_html(), encoding="utf-8")
    chrome = next((p for p in CHROME_PATHS if p.exists()), None)
    if chrome is None:
        print(f"HTML готов: {page}. Chrome не найден — откройте файл и распечатайте в PDF.")
        return 1
    cmd = [
        str(chrome),
        "--headless=new",
        "--disable-gpu",
        "--no-pdf-header-footer",
        f"--print-to-pdf={OUT_PDF}",
        page.resolve().as_uri(),
    ]
    subprocess.run(cmd, check=True, capture_output=True, timeout=180)
    print(f"PDF: {OUT_PDF}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
