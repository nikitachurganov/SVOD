#!/usr/bin/env python3
"""Собрать PDF отчёта по практической работе № 3 из REPORT.md.

Схемы Mermaid из отчёта заменяются нарисованными здесь SVG (по порядку блоков). Классы схем,
разбор Markdown и стили берутся из сборщика ПЗ № 2, чтобы обе работы выглядели одинаково.
Запуск после правки отчёта:

    python docs/module3/build_pdf.py                 # схемы берутся из СВОД_ПР3_схемы.drawio
    python docs/module3/build_pdf.py --regen-drawio  # перезаписать .drawio схемами из кода
"""

from __future__ import annotations

import importlib.util
import re
import subprocess
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
BUILD = HERE / "build"
OUT_PDF = HERE / "СВОД_ПР3_Архитектура.pdf"

_spec = importlib.util.spec_from_file_location("pz2_build", HERE.parent / "module2" / "build_pdf.py")
pz2 = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(pz2)
md_to_html = pz2.md_to_html
OUT_DRAWIO = HERE / "СВОД_ПР3_схемы.drawio"
ORANGE, INK, MUTED, LINE = pz2.ORANGE, pz2.INK, pz2.MUTED, pz2.LINE


# ─── Схема: SVG для PDF и те же элементы для draw.io ──────────────────────────


def _stick_figure(cx: float, top: float) -> str:
    """Человечек высотой 40 px: голова, туловище, руки, ноги."""
    s = f'stroke="{ORANGE}" stroke-width="1.8" stroke-linecap="round" fill="none"'
    return (
        f'<circle cx="{cx}" cy="{top + 7}" r="6.5" fill="#FFFFFF" stroke="{ORANGE}" stroke-width="1.8"/>'
        f'<line x1="{cx}" y1="{top + 13.5}" x2="{cx}" y2="{top + 28}" {s}/>'
        f'<line x1="{cx - 11}" y1="{top + 18}" x2="{cx + 11}" y2="{top + 18}" {s}/>'
        f'<line x1="{cx}" y1="{top + 28}" x2="{cx - 9}" y2="{top + 40}" {s}/>'
        f'<line x1="{cx}" y1="{top + 28}" x2="{cx + 9}" y2="{top + 40}" {s}/>'
    )


def _text_width(lines: list[str]) -> float:
    return max(len(s) * (7.0 if i == 0 else 6.0) for i, s in enumerate(lines)) + 8


class Diagram(pz2.Diagram):
    """Схема ПЗ № 2 + люди человечками + запись элементов для выгрузки в draw.io."""

    def __init__(self, width: int, height: int) -> None:
        super().__init__(width, height)
        self.cells: list[dict] = []
        self.alias: dict[str, tuple[str, float]] = {}

    def frame(self, x, y, w, h, title, dashed=False) -> None:
        super().frame(x, y, w, h, title, dashed)
        self.cells.append({"t": "frame", "x": x, "y": y, "w": w, "h": h, "text": title, "dashed": dashed})

    def box(self, key, x, y, w, h, text, kind="sys", shape="rect") -> None:
        if kind != "user":
            super().box(key, x, y, w, h, text, kind, shape)
            self.cells.append({"t": "box", "key": key, "x": x, "y": y, "w": w, "h": h, "text": text, "kind": kind})
            return
        # Человек: фигурка, под ней подпись. Стрелки упираются в блок «фигурка + подпись»
        lines = text.split("\n")
        tw = max(_text_width(lines), 40)
        bh = 44 + 14 * len(lines)
        cx = x + w / 2
        top = y + h / 2 - bh / 2
        self.parts.append(_stick_figure(cx, top))
        for i, line in enumerate(lines):
            cls = "bt" if i == 0 else "bs"
            self.parts.append(
                f'<text x="{cx}" y="{top + 56 + i * 14}" text-anchor="middle" class="{cls}">{pz2.html.escape(line)}</text>'
            )
        self.boxes[key] = (cx - tw / 2, top, tw, bh, "rect")
        self.cells.append({"t": "person", "key": key, "x": cx - tw / 2, "y": top, "w": tw, "h": bh, "text": text})

    def anchor(self, key: str, target: str, level_of: str) -> None:
        """Невидимая точка привязки на высоком блоке target на высоте блока level_of: стрелка идёт горизонтально."""
        tx, ty, tw, th, _ = self.boxes[target]
        _, y, _, h, _ = self.boxes[level_of]
        self.boxes[key] = (tx, y, tw, h, "rect")
        self.alias[key] = (target, (y + h / 2 - ty) / th)

    def arrow(self, a, b, label="", dashed=False, lx=0, ly=0, both=False, head=True, ax=0, bx=0) -> None:
        super().arrow(a, b, label, dashed, lx, ly, both, head, ax, bx)
        self.cells.append({"t": "edge", "a": a, "b": b, "text": label, "dashed": dashed, "lx": lx, "ly": ly, "both": both, "head": head})


def legend(d: Diagram, y: float, items: list[tuple[str, str]]) -> None:
    """Легенда ПЗ № 2, но пункт «user» — человечек."""
    x = 20
    for kind, text in items:
        if kind == "user":
            d.top.append(
                f'<g transform="translate({x + 13} {y - 7}) scale(0.62)">{_stick_figure(0, 0)}</g>'
            )
        else:
            sub = Diagram(10, 10)
            sub.top = []
            pz2.legend(sub, y, [(kind, "")])
            # Сдвигаем значок на текущую позицию, подпись пишем сами
            icon = sub.top[0].replace('x="20"', f'x="{x}"').replace('x1="20"', f'x1="{x}"').replace('x2="46"', f'x2="{x + 26}"')
            d.top.append(icon)
        d.top.append(f'<text x="{x + 33}" y="{y + 11}" class="lb">{pz2.html.escape(text)}</text>')
        d.cells.append({"t": "legend", "x": x, "y": y, "kind": kind, "text": text})
        x += 40 + len(text) * 6.0


# ─── Выгрузка в draw.io ──────────────────────────────────────────────────────

_STYLE = {
    "sys": "rounded=1;arcSize=12;whiteSpace=wrap;html=1;fillColor=#F4F4F2;strokeColor=#8A8A8A;",
    "new": f"rounded=1;arcSize=12;whiteSpace=wrap;html=1;fillColor=#FDEBDD;strokeColor={ORANGE};",
    "ext": "rounded=1;arcSize=12;whiteSpace=wrap;html=1;fillColor=#FFFFFF;strokeColor=#8A8A8A;dashed=1;",
    "store": "shape=cylinder3;boundedLbl=1;size=8;whiteSpace=wrap;html=1;fillColor=#FFFFFF;strokeColor=#8A8A8A;",
}
_ACTOR = f"shape=umlActor;html=1;outlineConnect=0;fillColor=#FFFFFF;strokeColor={ORANGE};strokeWidth=2;"


def _label(text: str) -> str:
    lines = [pz2.html.escape(s) for s in text.split("\n")]
    rest = "<br>".join(lines[1:])
    out = f"<b>{lines[0]}</b>"
    if rest:
        out += f'<br><font style="font-size:11px" color="{MUTED}">{rest}</font>'
    return out


def _attr(s: str) -> str:
    return pz2.html.escape(s, quote=True)


def drawio_page(name: str, d: Diagram, page: int) -> str:
    cells: list[str] = ['<mxCell id="0"/>', '<mxCell id="1" parent="0"/>']
    n = 0

    def nid() -> str:
        nonlocal n
        n += 1
        return f"p{page}-{n}"

    ids: dict[str, str] = {}
    geom: dict[str, tuple[float, float, float, float]] = {}
    ordered = [c for c in d.cells if c["t"] == "frame"] + [c for c in d.cells if c["t"] != "frame"]
    for c in ordered:
        t = c["t"]
        if t == "frame":
            dash = "dashed=1;" if c["dashed"] else ""
            style = (
                "rounded=1;arcSize=2;html=1;whiteSpace=wrap;fillColor=#FBF8F5;strokeColor=#D9D2CB;"
                f"verticalAlign=top;align=left;spacingLeft=10;spacingTop=2;fontStyle=1;fontColor={MUTED};{dash}"
            )
            cells.append(
                f'<mxCell id="{nid()}" value="{_attr(c["text"])}" style="{style}" vertex="1" parent="1">'
                f'<mxGeometry x="{c["x"]}" y="{c["y"]}" width="{c["w"]}" height="{c["h"]}" as="geometry"/></mxCell>'
            )
        elif t == "box":
            style = _STYLE[c["kind"]] + f"fontColor={INK};fontSize=12;"
            if c["kind"] == "store" and not c["text"].startswith(("PostgreSQL", "База данных")):
                # Хранилище, но не база (файл настроек, веса модели): значок файла, а не цилиндр
                style = f"shape=note;size=12;whiteSpace=wrap;html=1;fillColor=#FFFFFF;strokeColor=#8A8A8A;fontColor={INK};fontSize=12;"
            cid = nid()
            ids[c["key"]] = cid
            geom[c["key"]] = (c["x"], c["y"], c["w"], c["h"])
            cells.append(
                f'<mxCell id="{cid}" value="{_attr(_label(c["text"]))}" style="{style}" vertex="1" parent="1">'
                f'<mxGeometry x="{c["x"]}" y="{c["y"]}" width="{c["w"]}" height="{c["h"]}" as="geometry"/></mxCell>'
            )
        elif t == "person":
            # Прозрачный контейнер: к нему цепляются стрелки, внутри человечек и подпись под ним
            cid = nid()
            ids[c["key"]] = cid
            geom[c["key"]] = (c["x"], c["y"], c["w"], c["h"])
            cells.append(
                f'<mxCell id="{cid}" value="" style="group;container=1;collapsible=0;fillColor=none;strokeColor=none;" '
                f'vertex="1" connectable="1" parent="1">'
                f'<mxGeometry x="{c["x"]:.1f}" y="{c["y"]:.1f}" width="{c["w"]:.1f}" height="{c["h"]:.1f}" as="geometry"/></mxCell>'
            )
            cells.append(
                f'<mxCell id="{nid()}" value="" style="{_ACTOR}" vertex="1" connectable="0" parent="{cid}">'
                f'<mxGeometry x="{c["w"] / 2 - 12:.1f}" y="0" width="24" height="40" as="geometry"/></mxCell>'
            )
            cells.append(
                f'<mxCell id="{nid()}" value="{_attr(_label(c["text"]))}" '
                f'style="text;html=1;align=center;verticalAlign=top;fontSize=12;fontColor={INK};whiteSpace=wrap;" '
                f'vertex="1" connectable="0" parent="{cid}">'
                f'<mxGeometry x="0" y="42" width="{c["w"]:.1f}" height="{c["h"] - 42:.1f}" as="geometry"/></mxCell>'
            )
        elif t == "edge":
            src, src_y = d.alias.get(c["a"], (c["a"], None))
            dst, dst_y = d.alias.get(c["b"], (c["b"], None))
            style = f"html=1;rounded=0;endArrow=classic;strokeColor={LINE};fontSize=10;labelBackgroundColor=#FFFFFF;"
            if c["dashed"]:
                style += "dashed=1;"
            if c["both"]:
                style += "startArrow=classic;"
            if not c["head"]:
                style += "endArrow=none;"
            if src_y is not None:
                style += f"exitX=0;exitY={src_y:.3f};exitDx=0;exitDy=0;"
            if dst_y is not None:
                style += f"entryX=0;entryY={dst_y:.3f};entryDx=0;entryDy=0;"
            label = _attr(pz2.html.escape(c["text"]).replace("\n", "<br>"))
            cells.append(
                f'<mxCell id="{nid()}" value="{label}" style="{style}" edge="1" parent="1" '
                f'source="{ids[src]}" target="{ids[dst]}">'
                f'<mxGeometry relative="1" as="geometry"><mxPoint x="{c["lx"]}" y="{c["ly"]}" as="offset"/></mxGeometry></mxCell>'
            )
        elif t == "legend":
            x, y = c["x"], c["y"]
            if c["kind"] == "user":
                cells.append(
                    f'<mxCell id="{nid()}" value="" style="{_ACTOR}" vertex="1" parent="1">'
                    f'<mxGeometry x="{x + 7}" y="{y - 7}" width="14" height="25" as="geometry"/></mxCell>'
                )
            elif c["kind"] == "line":
                cells.append(
                    f'<mxCell id="{nid()}" value="" style="endArrow=none;html=1;dashed=1;strokeColor={LINE};" edge="1" parent="1">'
                    f'<mxGeometry relative="1" as="geometry"><mxPoint x="{x}" y="{y + 7}" as="sourcePoint"/>'
                    f'<mxPoint x="{x + 26}" y="{y + 7}" as="targetPoint"/></mxGeometry></mxCell>'
                )
            else:
                cells.append(
                    f'<mxCell id="{nid()}" value="" style="{_STYLE[c["kind"]]}" vertex="1" parent="1">'
                    f'<mxGeometry x="{x}" y="{y}" width="26" height="14" as="geometry"/></mxCell>'
                )
            cells.append(
                f'<mxCell id="{nid()}" value="{_attr(c["text"])}" style="text;html=1;align=left;verticalAlign=middle;'
                f'fontSize=10;fontColor=#3A3A3A;" vertex="1" parent="1">'
                f'<mxGeometry x="{x + 32}" y="{y - 3}" width="{len(c["text"]) * 6.0 + 10}" height="20" as="geometry"/></mxCell>'
            )
    model = (
        f'<mxGraphModel dx="{d.w}" dy="{d.h}" grid="1" gridSize="10" guides="1" tooltips="1" connect="1" arrows="1" '
        f'fold="1" page="1" pageScale="1" pageWidth="{d.w + 40}" pageHeight="{d.h + 40}" math="0" shadow="0">'
        f'<root>{"".join(cells)}</root></mxGraphModel>'
    )
    return f'<diagram id="page-{page}" name="{_attr(name)}">{model}</diagram>'


def write_drawio() -> None:
    names = ["C1 — контекст", "C2 — предварительная", "C2 — итоговая", "C3 — worker"]
    pages = []
    for i, ((_, fn), name) in enumerate(zip(DIAGRAMS, names), start=1):
        d = fn(raw=True)
        pages.append(drawio_page(name, d, i))
    OUT_DRAWIO.write_text(
        '<mxfile host="svod-build" agent="docs/module3/build_pdf.py">' + "".join(pages) + "</mxfile>",
        encoding="utf-8",
    )


# ─── Схемы ────────────────────────────────────────────────────────────────────


def diagram_c1(raw: bool = False):
    d = Diagram(1060, 540)
    d.box("mkt", 30, 40, 230, 60, "Маркетолог\nвладелец или редактор команды", "user")
    d.box("rd", 30, 160, 230, 56, "Участник команды\nчитатель", "user")
    d.box("rsp", 30, 280, 230, 56, "Респондент\nанонимно, по ссылке (ПР-06)", "user")
    d.box("op", 30, 400, 230, 60, "Администратор СВОД\nвладелец продукта", "user")
    d.box(
        "sys", 380, 185, 290, 130,
        "СВОД — сервис опросов\nпроектируемая система\nsurveys.svodservice.ru, VPS в РФ\nимпорт анкеты → черновик формы",
        "new",
    )
    d.box("prx", 790, 30, 250, 68, "HTTPS-прокси за рубежом\ntinyproxy, пускает только\nадрес боевого сервера", "ext")
    d.box("or", 790, 150, 250, 68, "OpenRouter\nAPI языковых моделей\nz-ai/glm-5.3-flash", "ext")
    d.box("yid", 790, 285, 250, 56, "Яндекс ID\nвход", "ext")
    d.box("smtp", 790, 400, 250, 56, "Почтовый сервер\nписьма администратору", "ext")

    d.arrow("mkt", "sys", "текст анкеты, правки,\nсохранить, опубликовать", lx=-4, ly=-22)
    d.arrow("rd", "sys", "смотрит черновик", ly=-10)
    d.arrow("rsp", "sys", "ответы", ly=10)
    d.arrow("op", "sys", "настройки, журнал ИИ,\nоповещения", ly=18)
    d.arrow("sys", "prx", "маскированный текст →\n← JSON формы", lx=-14, ly=-14)
    d.arrow("prx", "or", "HTTPS", lx=24)
    d.arrow("sys", "yid", "вход, OAuth", ly=-10)
    d.arrow("sys", "smtp", "сбои ИИ, SMTP", lx=8, ly=14)
    legend(d, 505, [("user", "роль пользователя"), ("new", "проектируемая система"), ("ext", "внешняя система")])
    return d if raw else d.svg()


def diagram_c2_draft(raw: bool = False):
    d = Diagram(1060, 590)
    d.box("u", 30, 20, 230, 50, "Маркетолог\nбраузер", "user")
    d.frame(20, 95, 790, 450, "СВОД (проектируемая система)")
    d.box("web", 40, 130, 250, 64, "Веб-клиент\nокно импорта, редактор черновика,\nопрос статуса задачи")
    d.box("gw", 40, 255, 250, 52, "Шлюз\nHTTPS, маршрутизация /api")
    d.box("api", 40, 370, 250, 78, "Сервер API\nправа и лимиты, постановка задачи,\nвыдача черновика, сохранение опроса")
    d.box("wk", 520, 130, 270, 78, "Фоновый обработчик\nмаскирование, вызов модели,\nпроверка ответа")
    d.box("db", 480, 380, 310, 92, "База данных\nопросы · задачи импорта\n(состояние процесса) · журнал ИИ", "store")
    d.box("llm", 850, 130, 190, 78, "Внешний сервис\nязыковой модели\n(через прокси)", "ext")

    d.arrow("u", "web", "текст анкеты, правки", lx=80, ly=-16)
    d.arrow("web", "gw", "запросы и ответы, JSON", both=True, lx=72)
    d.arrow("gw", "api", both=True)
    d.arrow("api", "db", "задача: текст, команда, автор;\nутверждённая форма", ly=26)
    d.arrow("wk", "db", "берёт задачу;\nчерновик, пометки, статус", both=True, lx=-6)
    d.arrow("wk", "llm", "промпт + текст →\n← JSON формы", ly=-20)
    d.arrow("api", "llm", "проверка доступности", dashed=True, lx=-155, ly=36)
    legend(d, 560, [("user", "пользователь"), ("sys", "контейнер СВОД"), ("ext", "внешняя система"), ("line", "служебная проверка")])
    return d if raw else d.svg()


def diagram_c2_final(raw: bool = False):
    d = Diagram(1060, 765)
    d.box("u", 30, 20, 240, 50, "Маркетолог\nбраузер", "user")
    d.frame(20, 118, 780, 600, "VPS в РФ · Docker Compose · surveys.svodservice.ru")
    d.box("ui", 40, 150, 260, 66, "SPA · React 19 + TypeScript + Vite\nокно «Импорт анкеты», редактор,\nопрос статуса каждые 2 с", "new")
    d.box("ng", 40, 280, 260, 52, "nginx 1.27\nTLS Let's Encrypt, статика, /api")
    d.box("api", 40, 405, 260, 82, "API · FastAPI 0.115 + Pydantic 2\nPOST /api/surveys/ai-import\nGET …/ai-import/{id}\nPOST …/ai-import/{id}/accept", "new")
    d.box("wk", 520, 425, 260, 92, "worker · Python asyncio\nтот же образ, что api\nimport_tick: очередь, маскирование,\nвызов модели, проверка ответа", "new")
    d.box("pg", 300, 605, 260, 84, "PostgreSQL 16\nsurveys · survey_imports (новая)\nai_usage_log", "store")
    d.box("prx", 830, 150, 210, 80, "HTTPS-прокси\ntinyproxy за рубежом\nпускает только этот VPS", "ext")
    d.box("or", 830, 300, 210, 80, "OpenRouter\nz-ai/glm-5.3-flash\ndata_collection: deny", "ext")
    d.box("smtp", 830, 615, 210, 56, "Почтовый сервер\nписьмо о сбоях ИИ", "ext")

    d.arrow("u", "ui", "текст анкеты, правки", lx=80, ly=-14)
    d.arrow("ui", "ng", "1 создать задачу · 8 статус · 9 сохранить\nHTTPS, JSON", both=True, lx=128)
    d.arrow("ng", "api", "HTTP, proxy_pass", both=True, lx=56)
    d.arrow("api", "prx", "2 GET /models через прокси, 5 с", dashed=True, lx=-40, ly=-14)
    d.arrow("api", "pg", "3 INSERT задачи queued\n9 INSERT surveys + accepted\nSQL, asyncpg", lx=-62, ly=8)
    d.arrow("wk", "pg", "5 взять задачу, SKIP LOCKED\n7 черновик, проверки, статус\nSQL, asyncpg", both=True, lx=70, ly=14)
    d.arrow("wk", "prx", "6 POST /chat/completions\nHTTPS (CONNECT), 120 с", lx=-70, ly=30)
    d.arrow("prx", "or", "HTTPS", lx=24)
    d.arrow("wk", "smtp", "серия сбоев ИИ", lx=20, ly=-4)
    legend(d, 737, [("user", "пользователь"), ("new", "новое или доработка"), ("sys", "есть в коде"), ("ext", "внешняя система"), ("line", "служебная проверка")])
    return d if raw else d.svg()


def diagram_c3(raw: bool = False):
    d = Diagram(1060, 732)
    d.frame(20, 20, 770, 570, "Контейнер worker · Python asyncio · VPS в РФ")
    d.box("tick", 40, 60, 330, 64, "Цикл import_tick, каждые 2 с\nодна задача за раз;\nзависшие > 360 с → failed / stale", "new")
    d.box("msk", 40, 170, 330, 64, "Маскирование ПДн (новое)\nпочта, телефоны, ссылки → [EMAIL_1]…\nвсегда перед отправкой", "new")
    d.box("prm", 40, 280, 330, 64, "Сборка запроса (новое)\nsystem_prompt v1 + текст анкеты,\ntemperature 0,2, data_collection: deny", "new")
    d.box("cli", 40, 390, 330, 64, "LLM-клиент (доработка)\nhttpx через HTTPS_PROXY, 120 с,\n1 повтор; коды ошибок", "new")
    d.box("mtr", 430, 170, 340, 64, "ai_meter.action (есть)\nвыключатель ИИ, токены команды,\nсуточный потолок, ai_usage_log")
    d.box("cfg", 430, 280, 340, 64, "Настройки · backend/.env\nLLM_BASE_URL, LLM_MODEL, HTTPS_PROXY;\nбез LLM_MASK_PII=true не стартует", "store")
    d.box("chk", 430, 390, 340, 78, "Проверка ответа (новое + _sanitize_pages)\nJSON → схема Pydantic → типы полей →\nчисло вопросов = пунктов в тексте →\nполя ПДн в список «Не добавлено»", "new")
    d.box("rep", 430, 505, 340, 64, "Репозиторий импорта (новое)\nчерновик, пометки, статус, токены\nв одной транзакции; текст → NULL", "new")
    d.box("pg", 830, 40, 210, 550, "PostgreSQL\nsurvey_imports\nai_usage_log", "store")
    d.box("llm", 40, 630, 330, 60, "HTTPS-прокси → OpenRouter\nPOST /api/v1/chat/completions", "ext")
    # Невидимые точки привязки на высокой базе: стрелки к ней идут горизонтально
    for key, src in (("pg_t", "tick"), ("pg_m", "mtr"), ("pg_r", "rep")):
        d.anchor(key, "pg", src)

    d.arrow("tick", "pg_t", "взять задачу: FOR UPDATE SKIP LOCKED", ly=-10)
    d.arrow("tick", "mtr", "оборачивает вызов", lx=30, ly=-4)
    d.arrow("mtr", "pg_m", "расход, статус", ly=-10)
    d.arrow("tick", "msk")
    d.arrow("msk", "prm")
    d.arrow("prm", "cli")
    d.arrow("cfg", "msk", dashed=True)
    d.arrow("cfg", "cli", "адрес, модель, прокси", dashed=True, lx=4, ly=4)
    d.arrow("cli", "llm", "промпт → / ← JSON", lx=60)
    d.arrow("cli", "chk", "ответ", ly=-10)
    d.arrow("chk", "rep")
    d.arrow("rep", "pg_r", "ready / failed + код", ly=-10)
    legend(d, 708, [("new", "новое или доработка"), ("sys", "есть в коде"), ("ext", "внешняя система")])
    return d if raw else d.svg()


DIAGRAMS = [
    ("Рис. 1. C1 — контекст системы: роли пользователей и внешние системы", diagram_c1),
    ("Рис. 2. C2, предварительная схема: распределение работы между приложениями и хранилищами", diagram_c2_draft),
    ("Рис. 3. C2, итоговая схема с технологиями; номера — шаги рабочего сценария (раздел 5.4)", diagram_c2_final),
    ("Рис. 4. C3 — компоненты контейнера worker, которые выполняют требования Т1–Т5", diagram_c3),
]


# ─── Сборка ───────────────────────────────────────────────────────────────────

CSS = pz2.CSS.replace("Техническое решение · Практическая работа № 2", "Архитектура решения · Практическая работа № 3")

# Каждая схема — на отдельной альбомной странице A4 (именованная страница @page land).
# Текст отчёта остаётся на книжных страницах. Колонтитулы те же, что у книжных.
_FOOT = f"font: 8pt 'Segoe UI', Arial, sans-serif; color: {ORANGE}; border-top: 0.6pt solid {ORANGE}; padding-top: 3mm; vertical-align: top;"
CSS += f"""
@page land {{
  size: A4 landscape;
  margin: 12mm 16mm 14mm 16mm;
  @bottom-left {{ content: "СВОД · Архитектура решения · Практическая работа № 3"; {_FOOT} }}
  @bottom-right {{ content: "Стр. " counter(page); {_FOOT} }}
}}
.land {{
  page: land;
  break-before: page;
  break-after: page;
  height: 180mm;
  display: flex;
  flex-direction: column;
}}
.land h2, .land h3 {{ margin-top: 0; }}
.land figure {{ flex: 1; min-height: 0; margin: 0; display: flex; flex-direction: column; justify-content: center; }}
.land figure svg {{ width: 100%; max-height: 150mm; }}
figcaption {{ font-size: 9.5pt; margin-top: 3mm; }}
"""


def landscape_figures(body: str) -> str:
    """Схему вместе с заголовками раздела и короткой вводной фразой перед ней — на альбомную страницу,
    чтобы заголовок не оставался один внизу книжной."""
    pattern = re.compile(r"((?:<h[234][^\n]*\n)*(?:<p>[^\n]{0,400}</p>\n)?)(<figure>.*?</figure>)", re.S)

    def wrap(m: re.Match[str]) -> str:
        lead = m.group(1)
        if not re.match(r"<h[234]", lead):
            lead_p, lead = lead, ""  # абзац без заголовка относится к прошлому разделу
        else:
            lead_p = ""
        lead = re.sub(r' class="(pb|nb)"', "", lead)
        return f'{lead_p}<section class="land">{lead}{m.group(2)}</section>'

    return pattern.sub(wrap, body)


VIEWER_JS = "https://viewer.diagrams.net/js/viewer-static.min.js"


def render_drawio(chrome: Path) -> list[str] | None:
    """Отрисовать страницы .drawio официальным просмотрщиком draw.io в headless Chrome и вернуть SVG.

    Схема рисуется в браузере, на сервер diagrams.net уходит только запрос самого скрипта просмотрщика.
    None — не получилось (нет сети, файл повреждён): тогда PDF берёт схемы, нарисованные здесь в коде.
    """
    import json
    import xml.etree.ElementTree as ET

    try:
        pages = list(ET.fromstring(OUT_DRAWIO.read_text(encoding="utf-8")))
    except (OSError, ET.ParseError) as exc:
        print(f"draw.io: файл не прочитан ({exc})")
        return None
    if len(pages) < len(DIAGRAMS):
        print(f"draw.io: страниц {len(pages)}, нужно {len(DIAGRAMS)}")
        return None
    divs = []
    for i, d in enumerate(pages[: len(DIAGRAMS)]):
        cfg = {"xml": "<mxfile>" + ET.tostring(d, encoding="unicode") + "</mxfile>",
               "toolbar": "", "nav": False, "lightbox": False, "resize": False, "highlight": "none"}
        divs.append(f'<div id="pg{i}" class="mxgraph" data-mxgraph="{pz2.html.escape(json.dumps(cfg), quote=True)}"></div>')
    render = BUILD / "drawio_render.html"
    render.write_text(
        '<!DOCTYPE html><html><head><meta charset="utf-8"></head><body>' + "".join(divs)
        + f'<script src="{VIEWER_JS}"></script></body></html>',
        encoding="utf-8",
    )
    try:
        dom = subprocess.run(
            [str(chrome), "--headless=new", "--disable-gpu", "--virtual-time-budget=20000", "--dump-dom", render.resolve().as_uri()],
            check=True, capture_output=True, timeout=120,
        ).stdout.decode("utf-8", "replace")
    except (subprocess.SubprocessError, OSError) as exc:
        print(f"draw.io: просмотрщик не запустился ({exc})")
        return None
    svgs = []
    for i in range(len(DIAGRAMS)):
        at = dom.find(f'id="pg{i}"')
        start = dom.find("<svg", at) if at >= 0 else -1
        if start < 0:
            print(f"draw.io: страница {i + 1} не отрисована (нет сети?)")
            return None
        # Конец этого svg с учётом вложенных
        depth, pos = 0, start
        while True:
            nxt_open, nxt_close = dom.find("<svg", pos + 1), dom.find("</svg>", pos + 1)
            if nxt_open != -1 and nxt_open < nxt_close:
                depth, pos = depth + 1, nxt_open
            elif depth:
                depth, pos = depth - 1, nxt_close
            else:
                end = nxt_close + len("</svg>")
                break
        svg = dom[start:end]
        head_end = svg.index(">")
        head = svg[:head_end]
        w = re.search(r"min-width:\s*([\d.]+)px", head)
        h = re.search(r"min-height:\s*([\d.]+)px", head)
        if not (w and h):
            return None
        svgs.append(
            f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w.group(1)} {h.group(1)}" class="diagram" '
            f'style="width:100%;height:auto;display:block">' + svg[head_end + 1:]
        )
    return svgs


def build_html(diagrams: list) -> str:
    report = (HERE / "REPORT.md").read_text(encoding="utf-8")
    body_md = report.split("\n---\n", 1)[1]
    body = landscape_figures(md_to_html(body_md, iter(diagrams)))
    cover = """
<section class="cover">
  <div class="kicker">Отчёт по практической работе № 3 · Модуль 3</div>
  <h1>Архитектура цифрового решения «СВОД»</h1>
  <div class="sub">Границы решения, ограничения и требования, схемы C1, C2 и C3, выбор программного обеспечения, проверка по требованиям и рабочий сценарий</div>
  <div class="meta">
    Основа: практические работы № 1 (28 ноября 2026 г.) и № 2 (4–5 декабря 2026 г.).<br>
    Процесс: ПР-03 «Создание электронной формы в конструкторе».<br>
    Операция: перевод утверждённой анкеты из текста в структуру формы (операции 3–8), модель Qwen3-8B в LM Studio.<br>
    Ключевое решение: фоновый импорт через очередь в PostgreSQL, черновик утверждает человек.
  </div>
  <div class="date">5 декабря 2026 г.</div>
</section>"""
    return (
        '<!DOCTYPE html><html lang="ru"><head><meta charset="utf-8">'
        "<title>СВОД · Практическая работа № 3</title>"
        f"<style>{CSS}</style></head><body>{cover}{body}</body></html>"
    )


def main() -> int:
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")
    BUILD.mkdir(exist_ok=True)
    # Файл .drawio — источник схем: его правят в draw.io, скрипт его не трогает.
    # Заново из кода он создаётся, только если его нет или передан ключ --regen-drawio
    if "--regen-drawio" in sys.argv or not OUT_DRAWIO.exists():
        write_drawio()
        print(f"draw.io: записан заново из кода, {OUT_DRAWIO}")
    chrome = next((p for p in pz2.CHROME_PATHS if p.exists()), None)
    diagrams = DIAGRAMS
    svgs = render_drawio(chrome) if chrome else None
    if svgs:
        diagrams = [(caption, (lambda s=s: s)) for (caption, _), s in zip(DIAGRAMS, svgs)]
        print(f"Схемы в PDF взяты из {OUT_DRAWIO.name}")
    else:
        print("ВНИМАНИЕ: схемы из .drawio не отрисованы, в PDF схемы из кода скрипта")
    page = BUILD / "report.html"
    page.write_text(build_html(diagrams), encoding="utf-8")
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
