"""All entry points lock the payment before the ticket, including the bot and the worker."""

from datetime import timedelta
from uuid import uuid4

from fastapi import HTTPException
from fastapi.encoders import jsonable_encoder
from sqlalchemy import String, and_, cast, or_, select

from app.constants import team_roles
from app.constants.roles import ROLE_ADMIN
from app.core.config import settings
from app.models.organization import Organization
from app.models.organization import OrganizationMember as Member
from app.models.payment import Payment as P
from app.models.plan_request import PlanRequest
from app.models.support import Command, Outbox, PaymentRefund, now
from app.models.support import RefundEvent as Event
from app.models.support import RefundRequest as Ticket
from app.models.user import User
from app.repositories.payment_repository import get_by_id
from app.services import payment_service
from app.services import yookassa_client as provider
from app.services.payment_log import summary
from app.services.support_common import (
    allowed,
    audit,
    digest,
    notify,
    overdue_cutoff,
    page_of,
    period,
    require,
    working_seconds,
)

CLOSED = ("completed", "rejected")
TEMPLATE = "Уточните, пожалуйста, что произошло после оплаты. Ответьте в карточке заявки в СВОДе."


def access(uid):
    return and_(
        P.user_id == uid,
        or_(
            and_(P.purchase_model == "personal", P.organization_id.is_(None)),
            and_(
                P.purchase_model == "team",
                P.organization_id.in_(
                    select(Member.organization_id).where(
                        Member.user_id == uid, Member.role_tag == team_roles.ROLE_OWNER
                    )
                ),
            ),
        ),
    )


def available(p):
    return p.status == "succeeded" and not p.is_test and p.amount_kopecks > p.refunded_kopecks


async def history(db, user, rows, schema):
    if not rows:
        return []
    ids = [p.id for p in rows]
    eligible = set(await db.scalars(select(P.id).where(P.id.in_(ids), access(user.id))))
    latest = {
        r.payment_id: r
        for r in await db.scalars(
            select(Ticket)
            .where(Ticket.payment_id.in_(eligible), Ticket.customer_id == user.id)
            .order_by(Ticket.number)
        )
    }
    teams = dict(
        (
            await db.execute(
                select(Organization.id, Organization.name).where(
                    Organization.id.in_([p.organization_id for p in rows if p.organization_id])
                )
            )
        ).all()
    )
    result = []
    for p in rows:
        t = latest.get(p.id)
        reason = None
        if not available(p):
            reason = "unavailable"
        elif not settings.SUPPORT_REFUNDS:
            reason = "disabled"
        elif p.id not in eligible:
            reason = "ownership"
        elif t and t.status != "completed":
            reason = t.status if t.status == "rejected" else "open"
        result.append(
            schema.model_validate(p, from_attributes=True).model_copy(
                update=dict(
                    can_request_refund=reason is None,
                    refund_restriction=reason,
                    refund_request=brief(t) if t else None,
                    organization_name=teams.get(p.organization_id),
                )
            )
        )
    return result


def brief(t):
    return dict(
        id=t.id, number=t.number, status=t.status, version=t.version, submitted_at=t.submitted_at
    )


def description(t, p, admin):
    seconds = working_seconds(t.first_reply_at or now()) - working_seconds(t.submitted_at)
    data = dict(
        **brief(t),
        full_name=t.full_name,
        reason=t.reason,
        amount_kopecks=t.amount_kopecks,
        payment=summary(p),
        first_reply_at=t.first_reply_at,
    )
    if admin:
        data.update(
            customer_id=t.customer_id,
            email=p.payer_email,
            assignee_id=t.assignee_id,
            source=t.source,
            refund_id=t.provider_refund_id,
            waiting_seconds=max(0, int(seconds)),
        )
    return data


async def queue(db, f, customer=None, unanswered=False):
    cond = []
    if customer:
        cond.extend([Ticket.customer_id == customer, access(customer)])
    cond.extend(period(Ticket.submitted_at, f.start, f.end))
    if f.status == "open":
        cond.append(Ticket.status.not_in(CLOSED))
    elif f.status != "all":
        cond.append(Ticket.status == f.status)
    if f.q:
        q = f.q.strip().removeprefix("В-")
        cond.append(
            or_(
                cast(Ticket.number, String) == q,
                P.payer_email.icontains(q, autoescape=True),
                cast(P.id, String) == q,
                P.provider_payment_id == q,
            )
        )
    for key, value in [
        (Ticket.source, f.source),
        (Ticket.assignee_id, f.assignee_id),
        (P.organization_id, f.organization_id),
        (P.id, f.payment_id),
    ]:
        if value is not None:
            cond.append(key == value)
    if f.overdue or unanswered:
        cond.append(Ticket.first_reply_at.is_(None))
    if f.overdue:
        cond.append(Ticket.submitted_at <= overdue_cutoff(now()))
    query = select(Ticket, P).join(P, Ticket.payment_id == P.id).where(*cond)
    if customer:
        query = query.order_by(Ticket.submitted_at.desc(), Ticket.id.desc())
    else:
        query = query.order_by(Ticket.first_reply_at.is_not(None), Ticket.submitted_at, Ticket.id)
    data = await page_of(db, query, f.page, f.page_size)
    data["items"] = [description(t, p, not customer) for t, p in data["items"]]
    return data


async def detail(db, tid, customer=None):
    query = select(Ticket, P).join(P, Ticket.payment_id == P.id).where(Ticket.id == tid)
    if customer:
        query = query.where(Ticket.customer_id == customer, access(customer))
    row = (await db.execute(query)).first()
    require(row, 404, "Заявка не найдена")
    data = description(*row, not customer)
    data["payment"]["organization_name"] = await db.scalar(
        select(Organization.name).where(Organization.id == row[1].organization_id)
    )
    events = select(Event).where(Event.request_id == tid).order_by(Event.created_at, Event.id)
    if customer:
        events = events.where(Event.public)
    data["events"] = [
        dict(
            action=e.action,
            message=e.message,
            status=e.status,
            created_at=e.created_at,
            amount_kopecks=e.amount_kopecks,
            **({} if customer else dict(actor_id=e.actor_id, public=e.public)),
        )
        for e in await db.scalars(events)
    ]
    return data


async def repeat(db, uid, obj, body):
    fingerprint = digest(str(obj) + body.model_dump_json())
    cmd = await db.scalar(select(Command).where(Command.actor_id == uid, Command.key == body.key))
    if cmd:
        require(cmd.fingerprint == fingerprint)
        return cmd.response
    return None


def remember(db, uid, obj, body, response):
    db.add(
        Command(
            actor_id=uid,
            key=body.key,
            fingerprint=digest(str(obj) + body.model_dump_json()),
            response=jsonable_encoder(response),
        )
    )
    return response


def event(db, t, actor, action, message="", public=False, channel="web", email=False):
    eid = uuid4()
    db.add(
        Event(
            id=eid,
            request_id=t.id,
            actor_id=actor,
            action=action,
            status=t.status,
            message=message,
            public=public,
            amount_kopecks=t.amount_kopecks,
        )
    )
    audit(db, "refund." + action, t.id, actor, t.customer_id, channel=channel, result=t.status)
    if public and email and t.customer_id:
        db.add(
            Outbox(
                event_key=str(eid),
                channel="email",
                recipient=str(t.customer_id),
                payload={"event_id": str(eid)},
            )
        )


async def create(db, user, pid, body, mail=False):
    p = await get_by_id(db, pid, for_update=True)
    require(p and (mail or p.user_id == user.id), 404, "Платёж не найден")
    if not mail:
        require(
            await db.scalar(select(P.id).where(P.id == pid, access(user.id))),
            403,
            "Нужна проверка владельца",
        )
    cached = await repeat(db, user.id, pid, body)
    if cached:
        return cached
    require(mail or settings.SUPPORT_REFUNDS, 403, "Приём заявок отключён")
    require(available(p) and p.user_id, 409, "Проверьте статус и остаток платежа")
    require(body.reason != "other" or body.comment, 422, "Добавьте комментарий")
    submitted = body.submitted_at if mail else now()
    require(submitted <= now(), 422, "Время обращения ещё не наступило")
    t = await db.scalar(
        select(Ticket).where(Ticket.payment_id == pid).order_by(Ticket.number.desc()).limit(1)
    )
    source = "mail" if mail else "web"
    if t and t.status not in CLOSED:
        if not mail:
            require(
                t.source == "mail"
                and not await db.scalar(
                    select(Event.id).where(Event.request_id == t.id, Event.action == "web")
                )
            )
        t.submitted_at = min(t.submitted_at, submitted)
        t.version += 1
        if t.status == "waiting_customer":
            t.status = "working"
            notify(db, "reply", uuid4(), ticket_id=str(t.id))
    else:
        require(mail or not t or t.status != "rejected", 409, "Обратитесь в поддержку")
        t = Ticket(
            payment_id=pid,
            customer_id=p.user_id,
            source=source,
            submitted_at=submitted,
            full_name=body.full_name,
            reason=body.reason,
        )
        db.add(t)
        await db.flush()
        notify(db, "new", t.id, ticket_id=str(t.id))
    event(db, t, user.id, source, body.comment, True)
    return remember(db, user.id, pid, body, brief(t))


async def save_operation(db, p, op):
    if (
        op.payment_id != p.provider_payment_id
        or op.currency != p.currency
        or not 0 < op.amount_kopecks <= p.amount_kopecks
    ):
        return None
    row = await db.scalar(
        select(PaymentRefund)
        .where(PaymentRefund.provider == p.provider, PaymentRefund.provider_id == op.id)
        .with_for_update()
    )
    if not row:
        row = PaymentRefund(
            provider=p.provider,
            provider_id=op.id,
            payment_id=p.id,
            amount_kopecks=op.amount_kopecks,
            currency=op.currency,
        )
        db.add(row)
    if row.payment_id != p.id or row.amount_kopecks != op.amount_kopecks:
        return None
    row.status = op.status
    row.checked_at = now()
    return row


async def record_external(db, p, rid):
    try:
        op = await provider.get_refund(rid)
        if op.id == rid and await save_operation(db, p, op):
            return
    except provider.ProviderUnavailable:
        raise
    except provider.ProviderError:
        pass
    p.check_error = "refund_mismatch"


async def verify(db, t, p):
    t.next_check = now() + timedelta(minutes=5)
    t.status = "pending"
    try:
        op = await provider.get_refund(t.provider_refund_id)
        if op.id != t.provider_refund_id or op.amount_kopecks != t.amount_kopecks:
            t.status = "review"
            return None
        row = await save_operation(db, p, op)
        if not row or row.request_id not in (None, t.id) or op.status not in ("pending", "succeeded"):
            t.status = "review"
            return None
        if op.status == "pending":
            return None
        remote = await provider.get_payment(p.provider_payment_id)
        if (
            remote.id != p.provider_payment_id
            or remote.currency != p.currency
            or remote.is_test
            or remote.amount_kopecks != p.amount_kopecks
            or remote.status != "succeeded"
            or not remote.paid
            or remote.refunded_kopecks != t.baseline + t.amount_kopecks
            or remote.refunded_kopecks < p.refunded_kopecks
            or remote.refunded_kopecks > p.amount_kopecks
        ):
            t.status = "review"
            return None
        settlement = await payment_service.settle(db, remote)
        if not settlement or p.refunded_kopecks != remote.refunded_kopecks:
            t.status = "review"
            return settlement
        row.request_id = t.id
        t.status = "completed"
        return settlement
    except provider.ProviderUnavailable:
        return None
    except provider.ProviderError:
        t.status = "review"
        return None
    finally:
        if t.status != "pending":
            t.next_check = None


async def locked(db, tid):
    pid = await db.scalar(select(Ticket.payment_id).where(Ticket.id == tid))
    require(pid, 404, "Заявка не найдена")
    p = await get_by_id(db, pid, for_update=True)
    t = await db.get(Ticket, tid, with_for_update=True, populate_existing=True)
    return t, p


async def act(db, user, tid, body, channel="web", customer=False):
    t, p = await locked(db, tid)
    action = "customer" if customer else body.action
    if customer:
        require(
            t.customer_id == user.id
            and await db.scalar(select(P.id).where(P.id == p.id, access(user.id))),
            404,
            "Заявка не найдена",
        )
    if channel == "telegram":
        require(action == "claim" or (action == "clarify" and body.message == TEMPLATE), 403)
    cached = await repeat(db, user.id, tid, body)
    if cached:
        return cached, None
    require(t.version == body.version and t.status not in CLOSED)
    msg = body.message
    public = email = False
    settlement = None
    if action not in ("claim", "assign", "note", "customer", "mail_reply"):
        require(t.assignee_id == user.id, 403, "Заявку обрабатывает другой сотрудник")
    if action == "claim":
        require(t.status == "new" and not t.assignee_id)
        t.assignee_id = user.id
        t.status = "working"
    elif action == "assign":
        target = await db.get(User, body.assignee_id) if body.assignee_id else None
        require(
            target and target.role == ROLE_ADMIN and target.is_active and allowed(target.id),
            422,
            "Выберите администратора",
        )
        t.assignee_id = target.id
        if t.status == "new":
            t.status = "working"
        msg = str(target.id)
    elif action in ("customer", "mail_reply"):
        require(t.status == "waiting_customer")
        require(msg, 422, "Введите ответ")
        t.status = "working"
        public = True
        notify(db, "reply", uuid4(), ticket_id=str(t.id))
    elif action == "note":
        require(msg, 422, "Введите заметку")
    elif action in ("reply", "clarify", "reject", "approve"):
        require(t.status == "working")
        require(msg, 422, "Введите публичный ответ или обоснование")
        if action == "approve":
            require(p.provider_payment_id, 422, "Нет ID ЮKassa")
            require(
                available(p)
                and body.amount_kopecks
                and body.amount_kopecks <= p.amount_kopecks - p.refunded_kopecks,
                422,
                "Сумма превышает остаток или не указана",
            )
            try:
                remote = await provider.get_payment(p.provider_payment_id)
            except provider.ProviderError as exc:
                raise HTTPException(503, "Не удалось проверить остаток в ЮKassa") from exc
            require(
                remote.id == p.provider_payment_id
                and remote.status == "succeeded"
                and remote.paid
                and not remote.is_test
                and remote.currency == p.currency
                and remote.amount_kopecks == p.amount_kopecks
                and remote.refunded_kopecks == p.refunded_kopecks,
                409,
                "Сначала сверьте платёж",
            )
            t.amount_kopecks = body.amount_kopecks
            t.baseline = p.refunded_kopecks
            t.status = "approved"
        elif action == "reject":
            t.status = "rejected"
        elif action == "clarify":
            t.status = "waiting_customer"
        t.first_reply_at = t.first_reply_at or now()
        public = email = True
    elif action in ("link", "reconcile"):
        if action == "link":
            require(t.status in ("approved", "review"))
            require(
                body.refund_id and (t.status != "review" or msg), 422, "Укажите ID и причину исправления"
            )
            t.provider_refund_id = body.refund_id
        else:
            require(t.status in ("pending", "review"))
        event(db, t, user.id, action, msg, channel=channel)
        settlement = await verify(db, t, p)
        action = "verification"
        msg = ""
        if t.status == "completed":
            public = email = True
            msg = (
                "Подтверждён полный возврат"
                if p.amount_kopecks == p.refunded_kopecks
                else "Подтверждён частичный возврат"
            )
    elif action == "reopen":
        require(t.status == "review" and msg and p.refunded_kopecks == t.baseline)
        try:
            remote = await provider.get_payment(p.provider_payment_id)
            require(remote.id == p.provider_payment_id and remote.refunded_kopecks == t.baseline)
            try:
                op = await provider.get_refund(t.provider_refund_id)
            except provider.ProviderRejected as exc:
                require(exc.status_code == 404)
            else:
                require(
                    op.id == t.provider_refund_id
                    and (op.payment_id != p.provider_payment_id or op.status == "canceled")
                )
        except provider.ProviderError:
            require(False, 503, "Не удалось проверить возврат")
        t.status = "working"
        t.amount_kopecks = t.baseline = t.provider_refund_id = None
    else:
        require(False, 422)
    t.version += 1
    event(db, t, user.id, action, msg, public, channel, email)
    return remember(db, user.id, tid, body, brief(t)), settlement


async def claim_plan(db, user, pid, key, channel="web"):
    plan = await db.get(PlanRequest, pid, with_for_update=True, populate_existing=True)
    require(plan, 404, "Заявка не найдена")
    cached = await repeat(db, user.id, pid, key)
    if cached:
        return cached
    require(plan.status == "pending" and not plan.assignee_id)
    plan.assignee_id = user.id
    audit(db, "plan.claim", pid, user.id, plan.user_id, channel=channel)
    return remember(db, user.id, pid, key, {"assignee_id": user.id})
