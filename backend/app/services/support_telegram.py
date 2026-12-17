"""Private, recipient-bound support screens. Only IDs, fixed labels and amounts leave the API."""

import secrets
from datetime import timedelta
from uuid import UUID, uuid4

from aiogram.types import InlineKeyboardButton as Button
from aiogram.types import InlineKeyboardMarkup
from fastapi import HTTPException
from sqlalchemy import String, cast, func, select

from app.constants.roles import ROLE_ADMIN
from app.core.config import settings
from app.models.organization import OrganizationMember
from app.models.payment import Payment
from app.models.plan_request import PlanRequest
from app.models.subscription import Subscription
from app.models.support import (
    BotButton,
    BotState,
    Outbox,
    RefundRequest,
    TelegramLink,
    now,
)
from app.models.survey import Survey
from app.models.user import User
from app.schemas.support import Action, CommandInput, Payments, Refunds
from app.services import payment_log, refund_service
from app.services.support_common import (
    MSK,
    allowed,
    audit,
    digest,
    midnight,
    page_of,
    require,
    working_seconds,
)

EVENTS = {
    "paid": "Оплаты",
    "grant_failed": "Не начислено",
    "mismatch": "Расхождения",
    "new": "Новые возвраты",
    "plan": "Заявки на тариф",
    "reply": "Ответы клиентов",
    "overdue": "Без ответа 4 часа",
    "refunded": "Подтверждённые возвраты",
    "registration": "Регистрации",
    "daily": "Сводка в 17:00",
}
DEFAULT = list(EVENTS)[:-2]
MENU = {
    "summary": "Сводка",
    "payments": "Платежи",
    "users": "Пользователи",
    "refunds": "Возвраты",
    "plans": "Заявки на тариф",
    "settings": "Уведомления",
}
REASONS = {
    "mistake": "Ошибка",
    "duplicate": "Двойное списание",
    "missing": "Нет покупки",
    "cancel": "Отказ от услуги",
    "other": "Другое",
}
STATES = {
    "new": "Новая",
    "working": "В работе",
    "pending": "Ждём подтверждения",
    "approved": "Одобрена",
    "rejected": "Отказано",
    "review": "Нужна проверка",
    "completed": "Завершена",
    "waiting_customer": "Ждём клиента",
}


def enabled():
    return bool(settings.SUPPORT_TELEGRAM and settings.SUPPORT_BOT_TOKEN)


def active(user):
    return user and user.is_active and user.role == ROLE_ADMIN and allowed(user.id)


def short(value):
    return str(value)[:8].upper() if value else "—"


def money(n, currency="RUB"):
    return f"{n // 100},{n % 100:02d} {currency}"


def date(dt):
    return dt.astimezone(MSK).strftime("%d.%m.%Y %H:%M мск")


def web(tab, param, value):
    base = (settings.SURVEYS_APP_PUBLIC_URL or settings.APP_PUBLIC_URL).rstrip("/")
    return Button(text="Открыть в СВОДе", url=f"{base}/admin?tab={tab}&{param}={value}")


async def state(db, user):
    link = await db.scalar(select(TelegramLink).where(TelegramLink.admin_id == user.id))
    valid = link and (link.linked_at or link.expires_at > now())
    return dict(
        enabled=enabled(),
        code_valid=bool(valid and link.code_hash),
        linked=bool(link and link.linked_at),
        telegram_id=str(link.telegram_id) if valid and link.telegram_id else None,
        preferences=link.preferences if link else DEFAULT,
        events=EVENTS,
    )


async def manage(db, user, action, body):
    require(action == "revoke" or enabled(), 403, "Бот отключён")
    link = await db.scalar(
        select(TelegramLink).where(TelegramLink.admin_id == user.id).with_for_update()
    )
    code = None
    if action == "code":
        require(not link or not link.linked_at)
        if link:
            await db.delete(link)
            await db.flush()
        code = secrets.token_urlsafe(12)
        db.add(
            TelegramLink(
                admin_id=user.id,
                code_hash=digest(code),
                expires_at=now() + timedelta(minutes=5),
                preferences=DEFAULT,
            )
        )
    elif action == "confirm":
        require(
            link
            and not link.linked_at
            and link.expires_at > now()
            and body.telegram_id
            and body.telegram_id == link.telegram_id
            and link.code_hash is None
        )
        link.linked_at = now()
    elif action == "revoke":
        if link:
            await db.delete(link)
    elif action == "preferences":
        require(link and link.linked_at and set(body.preferences) <= EVENTS.keys(), 422)
        link.preferences = body.preferences
    elif action == "test":
        require(link and link.linked_at)
        test(db, link)
    else:
        raise HTTPException(404)
    audit(db, "telegram." + action, user.id, user.id)
    await db.flush()
    return dict(**await state(db, user), code=code)


def test(db, link):
    db.add(
        Outbox(
            event_key=str(uuid4()), channel="telegram", recipient=str(link.id), payload={"kind": "test"}
        )
    )


async def redeem(db, tid, code):
    key = f"attempt:{tid}"
    count = await db.get(BotState, key, with_for_update=True)
    if not count:
        count = BotState(key=key, value=0, updated_at=now())
        db.add(count)
    if count.updated_at < now() - timedelta(minutes=5):
        count.value = 0
    if count.value >= 5:
        return False
    count.value += 1
    link = await db.scalar(
        select(TelegramLink)
        .where(
            TelegramLink.code_hash == digest(code),
            TelegramLink.expires_at > now(),
            TelegramLink.telegram_id.is_(None),
        )
        .with_for_update()
    )
    if not link or not active(await db.get(User, link.admin_id)):
        return False
    existing = await db.scalar(select(TelegramLink).where(TelegramLink.telegram_id == tid))
    if existing:
        if existing.linked_at or existing.expires_at > now():
            return False
        await db.delete(existing)
        await db.flush()
    link.code_hash = None
    link.telegram_id = tid
    audit(db, "telegram.code_used", link.id, link.admin_id, channel="telegram")
    return True


async def summary(db, days):
    today = now().astimezone(MSK).date()
    start = today - timedelta(days=days - 1)
    since = midnight(start)
    data = await payment_log.payments(db, Payments(start=start, page_size=1))
    users = await db.scalar(select(func.count(User.id)).where(User.created_at >= since))
    failures = await db.scalar(
        select(func.count(Payment.id)).where(
            Payment.status == "succeeded",
            Payment.paid_at >= since,
            Payment.is_test.is_(False),
            Payment.applied_at.is_(None),
        )
    )
    tickets = await db.scalar(
        select(func.count(RefundRequest.id)).where(RefundRequest.status.not_in(refund_service.CLOSED))
    )
    plans = await db.scalar(select(func.count(PlanRequest.id)).where(PlanRequest.status == "pending"))
    totals = "\n".join(
        f"{r['count']} оплат · {money(r['amount_kopecks'], r['currency'])} · возвраты {money(r['refunded_kopecks'], r['currency'])}"
        for r in data["totals"]
    )
    return f"Сводка за {days} дн. · мск\nРегистрации {users}\n{totals or 'Оплат нет'}\nНе начислено {failures}\nОткрыто заявок на возврат {tickets}, на тариф {plans}"


def payment_text(p):
    status = (
        ("Начислено" if p.applied_at else "⚠ Не начислено")
        if p.status == "succeeded"
        else "Требует проверки"
    )
    return (
        f"{money(p.amount_kopecks, p.currency)} · {date(p.paid_at or p.created_at)}\n"
        f"{p.plan_code} · {p.term} · #{short(p.id)}\nКлиент #{short(p.user_id)} · Команда #{short(p.organization_id)}\n"
        f"{status} · Возврат {money(p.refunded_kopecks, p.currency)}"
    )


def ticket_text(t, p):
    hours = max(0, working_seconds(t.first_reply_at or now()) - working_seconds(t.submitted_at)) / 3600
    return f"В-{t.number} · {STATES[t.status]} · {hours:.1f} ч\n{REASONS[t.reason]} · {money(t.amount_kopecks or p.amount_kopecks, p.currency)}"


async def notification(db, link, payload):
    kind = payload["kind"]
    if kind == "test":
        return "Уведомления СВОДа подключены", None
    if kind not in link.preferences:
        return None, None
    if kind == "daily":
        return await summary(db, 1), None
    if "payment_id" in payload:
        p = await db.get(Payment, UUID(payload["payment_id"]))
        if not p or p.is_test:
            return None, None
        return EVENTS[kind] + "\n" + payment_text(p), web("payments", "payment_id", p.id)
    if "ticket_id" in payload:
        t = await db.get(RefundRequest, UUID(payload["ticket_id"]))
        if not t or (kind == "reply" and t.assignee_id and link.admin_id != t.assignee_id):
            return None, None
        return EVENTS[kind] + "\n" + ticket_text(t, await db.get(Payment, t.payment_id)), web(
            "refunds", "request_id", t.id
        )
    if kind == "registration":
        return "Регистрация #" + short(payload["user_id"]), web("users", "user_id", payload["user_id"])
    if kind == "plan":
        return EVENTS[kind], web("requests", "request_id", payload["plan_id"])
    return None, None


async def screen(db, link, user, route):
    rows = []

    def button(label, screen, **args):
        key = uuid4()
        db.add(BotButton(id=key, link_id=link.id, action={"screen": screen, **args}))
        return Button(text=label, callback_data=key.hex)

    name = route["screen"]
    back = {"screen": "menu"}
    title = MENU.get(name, "СВОД · Поддержка")
    page = route.get("page", 1)
    mode = route.get("mode", "")
    obj = UUID(route["id"]) if "id" in route else None
    data = None
    link.search = None
    if name == "menu":
        rows.extend([[button(label, key)] for key, label in MENU.items()])
    elif name == "summary":
        title = await summary(db, route.get("days", 1))
        rows.append([button(str(days) + " дн.", name, days=days) for days in (1, 7, 30)])
    elif name == "settings":
        for key, label in EVENTS.items():
            rows.append(
                [button(("✓ " if key in link.preferences else "○ ") + label, "toggle", kind=key)]
            )
        rows.append([button("Проверить", "test"), button("Отключить", "unlink")])
    elif name == "search":
        link.search = mode
        title = "Введите ID или первые 8 знаков кода"
        back = {"screen": mode}
    elif name in ("payments", "users", "refunds", "plans"):
        if name == "payments":
            rows.append(
                [
                    button("Поступления", name),
                    button("Проверка", name, mode="review"),
                    button("Найти", "search", mode=name),
                ]
            )
            data = await payment_log.payments(
                db,
                Payments(
                    mode=mode or "income",
                    test=False,
                    q=route.get("q", ""),
                    ids_only=True,
                    user_id=route.get("uid"),
                    page=page,
                    page_size=5,
                ),
            )
            for p in data["items"]:
                rows.append(
                    [
                        button(
                            f"#{short(p['id'])} · {money(p['amount_kopecks'], p['currency'])} · {p['plan_code']}",
                            "payment",
                            id=str(p["id"]),
                            back=route,
                        )
                    ]
                )
        elif name == "users":
            rows.append([button("Найти", "search", mode=name)])
            q = select(User.id).order_by(User.created_at.desc(), User.id)
            if route.get("q"):
                q = q.where(cast(User.id, String).startswith(route["q"], autoescape=True))
            data = await page_of(db, q, page, 5)
            for (uid,) in data["items"]:
                rows.append([button("#" + short(uid), "user", id=str(uid), back=route)])
        elif name == "refunds":
            rows.extend(
                [
                    [button("Новые", name, mode="new"), button("Мои", name, mode="mine")],
                    [
                        button("Без ответа", name, mode="waiting"),
                        button("Проверка", name, mode="review"),
                    ],
                ]
            )
            data = await refund_service.queue(
                db,
                Refunds(
                    status=mode if mode in ("new", "review") else "open",
                    assignee_id=user.id if mode == "mine" else None,
                    page=page,
                    page_size=5,
                ),
                unanswered=mode == "waiting",
            )
            for t in data["items"]:
                rows.append(
                    [
                        button(
                            f"В-{t['number']} · {t['waiting_seconds'] // 3600} ч · {REASONS[t['reason']]}",
                            "ticket",
                            id=str(t["id"]),
                            back=route,
                        )
                    ]
                )
        else:
            data = await page_of(
                db,
                select(PlanRequest)
                .where(PlanRequest.status == "pending")
                .order_by(PlanRequest.created_at, PlanRequest.id),
                page,
                5,
            )
            for (p,) in data["items"]:
                rows.append(
                    [
                        button(
                            f"{p.plan_code} · {p.billing_interval} · {date(p.created_at)}",
                            "plan",
                            id=str(p.id),
                            back=route,
                        )
                    ]
                )
        nav = []
        for delta, label in [(-1, "←"), (1, "→")]:
            if 0 < (page + delta - 1) * 5 + 1 <= data["total"]:
                nav.append(button(label, **{**route, "page": page + delta}))
        if nav:
            rows.append(nav)
        title += f" · {data['total']} · стр. {page}"
    elif name == "payment":
        p = await db.get(Payment, obj)
        require(p and not p.is_test, 404)
        title = payment_text(p)
        rows.append([web("payments", "payment_id", p.id)])
    elif name == "user":
        person = await db.get(User, obj)
        require(person, 404)
        plan = await db.scalar(select(Subscription.plan_code).where(Subscription.user_id == obj))
        teams = select(OrganizationMember.organization_id).where(OrganizationMember.user_id == obj)
        count = await db.scalar(select(func.count()).select_from(teams.subquery()))
        surveys = await db.scalar(select(func.count(Survey.id)).where(Survey.organization_id.in_(teams)))
        title = f"#{short(obj)} · {person.email[0]}***@*** · {'активен' if person.is_active else 'заблокирован'}\n{date(person.created_at)} · {plan or 'start'}\nКоманд {count} · опросов {surveys}"
        rows.extend([[button("Покупки", "payments", uid=str(obj))], [web("users", "user_id", obj)]])
    elif name == "plan":
        p = await db.get(PlanRequest, obj)
        require(p, 404)
        title = f"{p.plan_code} · {p.billing_interval} · {date(p.created_at)}"
        if not p.assignee_id and p.status == "pending":
            rows.append([button("Взять в работу", "take_plan", id=str(obj))])
        else:
            title += "\nУже в работе или закрыта"
        rows.append([web("requests", "request_id", obj)])
    elif name in ("ticket", "confirm"):
        t = await db.get(RefundRequest, obj)
        require(t, 404)
        title = ticket_text(t, await db.get(Payment, t.payment_id))
        if name == "confirm":
            require(t.version == route["version"] and t.assignee_id == user.id)
            title += "\n" + refund_service.TEMPLATE
            rows.append([button("Подтвердить отправку", "clarify", id=str(obj), version=t.version)])
            back = {"screen": "ticket", "id": str(obj)}
        elif t.status == "new":
            rows.append([button("Взять в работу", "claim", id=str(obj), version=t.version)])
        elif t.status == "working" and t.assignee_id == user.id:
            rows.append([button("Уточнить", "confirm", id=str(obj), version=t.version)])
        rows.append([web("refunds", "request_id", obj)])
    rows.append(
        [
            button("Назад", **route.get("back", back)),
            button("Обновить", **route),
            button("В меню", "menu"),
        ]
    )
    return title, InlineKeyboardMarkup(inline_keyboard=rows)


async def handle(db, update):
    callback = update.callback_query
    message = callback.message if callback else update.message
    sender = callback.from_user if callback else getattr(message, "from_user", None)
    if (
        not enabled()
        or not sender
        or sender.id <= 0
        or not message
        or message.chat.type != "private"
        or message.chat.id != sender.id
    ):
        return None
    tid = sender.id
    link = await db.scalar(
        select(TelegramLink)
        .where(TelegramLink.telegram_id == tid, TelegramLink.linked_at.is_not(None))
        .with_for_update()
    )
    text = (message.text or "").strip() if not callback else ""
    if not link:
        if callback:
            return None
        ok = text != "/start" and await redeem(db, tid, text)
        return (
            tid,
            (f"Подтвердите ID {tid} в браузере" if ok else "Введите действующий код из админки"),
            None,
        )
    user = await db.get(User, link.admin_id)
    if not active(user):
        return None
    route = {"screen": "menu"}
    if callback:
        try:
            key = UUID(callback.data or "")
        except ValueError:
            return None
        b = await db.get(BotButton, key, with_for_update=True)
        if not b or b.link_id != link.id or b.created_at < now() - timedelta(minutes=10) or b.used:
            audit(db, "telegram.denied", link.id, user.id, channel="telegram", result="stale")
            return tid, "Кнопка устарела. Нажмите /start", None
        route = b.action
        b.used = True
    elif link.search and not text.startswith("/"):
        import re

        if not re.fullmatch(r"[a-zA-Z0-9_-]{4,64}", text):
            return tid, "Введите ID без пробелов", None
        route = {"screen": link.search, "q": text.lower()}
        if link.search == "payments":
            route["mode"] = "all"
    name = route["screen"]
    audit(db, "telegram." + name, link.id, user.id, channel="telegram")
    try:
        if name in ("claim", "clarify", "take_plan"):
            obj = UUID(route["id"])
            if name == "take_plan":
                await refund_service.claim_plan(db, user, obj, CommandInput(key=key), "telegram")
            else:
                await refund_service.act(
                    db,
                    user,
                    obj,
                    Action(
                        key=key,
                        action=name,
                        version=route["version"],
                        message=refund_service.TEMPLATE if name == "clarify" else "",
                    ),
                    "telegram",
                )
            route = {"screen": "plan" if name == "take_plan" else "ticket", "id": str(obj)}
        elif name == "toggle":
            link.preferences = sorted(set(link.preferences) ^ {route["kind"]})
            route = {"screen": "settings"}
        elif name == "test":
            test(db, link)
            route = {"screen": "settings"}
        elif name == "unlink":
            await db.delete(link)
            return tid, "Привязка отключена", None
        return tid, *await screen(db, link, user, route)
    except HTTPException:
        if name in ("claim", "clarify", "take_plan", "confirm"):
            current = {"screen": "plan" if name == "take_plan" else "ticket", "id": route["id"]}
            title, markup = await screen(db, link, user, current)
            return tid, "Статус изменился.\n" + title, markup
        return tid, "Запись недоступна. Нажмите /start", None
