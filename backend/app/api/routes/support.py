from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, BackgroundTasks, Depends, Header, Response
from sqlalchemy import and_, func, or_, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import aliased

from app.api.deps import AdminUser, CurrentUser, DbSession
from app.constants.roles import ROLE_ADMIN
from app.core.config import settings
from app.models.support import Audit, Outbox, RefundRequest, SupportSession, now
from app.models.user import User
from app.repositories.payment_repository import get_by_id
from app.schemas import support as schema
from app.services import payment_log, payment_service, support_view
from app.services import refund_service as refunds
from app.services.support_common import allowed, audit, page_of, period, require


async def private(response: Response):
    response.headers["Cache-Control"] = "private, no-store"


async def staff(user: AdminUser):
    require(allowed(user.id), 403, "Нет доступа к поддержке")


admin = APIRouter(dependencies=[Depends(private), Depends(staff)])
billing = APIRouter(dependencies=[Depends(private)])
Secret = Annotated[str, Header(alias="X-Support-Session")]
Auth = Annotated[str, Header(alias="Authorization")]


async def commit(db):
    try:
        await db.commit()
    except IntegrityError as exc:
        await db.rollback()
        from fastapi import HTTPException

        raise HTTPException(409, "Команда уже обработана. Обновите статус") from exc


@admin.get("/support")
async def support(db: DbSession, user: AdminUser):
    admins = await db.execute(
        select(User.id, User.full_name).where(User.role == ROLE_ADMIN, User.is_active)
    )
    total = await db.scalar(
        select(func.count())
        .select_from(RefundRequest)
        .where(RefundRequest.status == "new")
    )
    return dict(
        view=settings.SUPPORT_VIEW,
        payments=settings.SUPPORT_PAYMENTS,
        refunds=settings.SUPPORT_REFUNDS,
        telegram=settings.SUPPORT_TELEGRAM,
        new=total,
        user_id=user.id,
        admins=[dict(id=i, name=n) for i, n in admins if allowed(i)],
    )


@admin.post("/support-sessions/sign-out")
async def sign_out(db: DbSession, user: AdminUser, auth: Auth):
    await support_view.revoke(db, user.id, auth)
    await commit(db)
    return {"ok": True}


@admin.post("/users/{uid}/support-sessions")
async def start(
    uid: UUID, body: schema.Start, db: DbSession, user: AdminUser, auth: Auth
):
    return await support_view.start(db, user, uid, auth, body.reason)


@admin.get("/support-view/{resource}")
async def view(
    resource: str,
    db: DbSession,
    user: AdminUser,
    auth: Auth,
    secret: Secret,
    options: Annotated[schema.ViewOptions, Depends()],
    organization_id: UUID | None = None,
    project_id: UUID | None = None,
    survey_id: UUID | None = None,
    exclude_flagged: bool = True,
    screen: str = "",
    status: str | None = None,
    mine: bool = False,
    include_archived: bool = False,
    template_id: str | None = None,
):
    return await support_view.view(
        db,
        user,
        secret,
        auth,
        resource,
        options=options,
        screen=screen,
        filters=dict(status_filter=status, mine=mine, include_archived=include_archived),
        template_id=template_id,
        oid=organization_id,
        project_id=project_id,
        survey_id=survey_id,
        exclude_flagged=exclude_flagged,
    )


@admin.post("/support-sessions/{sid}/end")
async def end(
    sid: UUID,
    body: schema.End,
    db: DbSession,
    user: AdminUser,
    auth: Auth,
    secret: Secret,
):
    s = await support_view.lookup(db, user, secret, auth)
    require(s.id == sid, 404)
    support_view.close(db, s, body.result or "ended", body.note)
    await commit(db)
    return {"ok": True}


@admin.get("/payments")
async def payments(db: DbSession, f: Annotated[schema.Payments, Depends()]):
    require(settings.SUPPORT_PAYMENTS, 403)
    return await payment_log.payments(db, f)


@admin.get("/payments/{pid}")
async def payment(pid: UUID, db: DbSession):
    require(settings.SUPPORT_PAYMENTS, 403)
    return await payment_log.detail(db, pid)


@admin.post("/payments/{pid}/reconcile")
async def reconcile(pid: UUID, db: DbSession, user: AdminUser, tasks: BackgroundTasks):
    require(settings.SUPPORT_PAYMENTS, 403)
    p = await get_by_id(db, pid, for_update=True)
    require(p, 404, "Платёж не найден")
    settlement = await payment_log.reconcile(db, p)
    audit(
        db,
        "payment.reconcile",
        pid,
        user.id,
        p.user_id,
        result=p.check_error or p.failure_reason or p.status,
    )
    await commit(db)
    tasks.add_task(payment_service.announce, settlement)
    return await payment_log.detail(db, pid)


@admin.post("/payments/{pid}/team-review")
async def team_review(pid: UUID, body: schema.Start, db: DbSession, user: AdminUser):
    require(settings.SUPPORT_PAYMENTS, 403)
    p = await get_by_id(db, pid, for_update=True)
    require(p and p.purchase_model == "team" and p.refunded_kopecks > 0)
    p.team_review_by = user.id
    p.team_review_note = body.reason
    audit(db, "payment.team_review", pid, user.id, p.user_id, reason=body.reason)
    await commit(db)
    return await payment_log.detail(db, pid)


@billing.post("/payments/{pid}/refund-requests")
async def apply(pid: UUID, body: schema.Apply, db: DbSession, user: CurrentUser):
    result = await refunds.create(db, user, pid, body)
    await commit(db)
    return result


@billing.get("/refund-requests")
async def mine(
    db: DbSession,
    user: CurrentUser,
    f: Annotated[schema.Page, Depends()],
    payment_id: UUID | None = None,
):
    return await refunds.queue(
        db,
        schema.Refunds(**f.model_dump(), payment_id=payment_id, status="all"),
        user.id,
    )


@billing.get("/refund-requests/{tid}")
async def own_ticket(tid: UUID, db: DbSession, user: CurrentUser):
    return await refunds.detail(db, tid, user.id)


@billing.post("/refund-requests/{tid}/replies")
async def reply(tid: UUID, body: schema.Reply, db: DbSession, user: CurrentUser):
    result, _ = await refunds.act(db, user, tid, body, customer=True)
    await commit(db)
    return result


@admin.get("/refund-requests")
async def queue(db: DbSession, f: Annotated[schema.Refunds, Depends()]):
    return await refunds.queue(db, f)


@admin.post("/refund-requests")
async def mail(body: schema.Mail, db: DbSession, user: AdminUser):
    result = await refunds.create(db, user, body.payment_id, body, mail=True)
    await commit(db)
    return result


@admin.get("/refund-requests/{tid}")
async def ticket(tid: UUID, db: DbSession):
    return await refunds.detail(db, tid)


@admin.post("/refund-requests/{tid}/actions")
async def action(
    tid: UUID,
    body: schema.Action,
    db: DbSession,
    user: AdminUser,
    tasks: BackgroundTasks,
):
    result, settlement = await refunds.act(db, user, tid, body)
    await commit(db)
    tasks.add_task(payment_service.announce, settlement)
    return result


@admin.post("/plan-requests/{pid}/claim")
async def claim(pid: UUID, body: schema.CommandInput, db: DbSession, user: AdminUser):
    result = await refunds.claim_plan(db, user, pid, body)
    await commit(db)
    return result


@admin.get("/support-audit")
async def log(
    db: DbSession,
    f: Annotated[schema.Page, Depends()],
    actor_id: UUID | None = None,
    customer_id: UUID | None = None,
    event: str | None = None,
    object_id: UUID | None = None,
    channel: str | None = None,
    search: str = "",
):
    actor, customer = aliased(User), aliased(User)
    q = (
        select(
            Audit,
            actor.full_name,
            customer.full_name,
            RefundRequest.number,
            SupportSession.note,
        )
        .outerjoin(actor, Audit.actor_id == actor.id)
        .outerjoin(customer, Audit.customer_id == customer.id)
        .outerjoin(
            RefundRequest,
            and_(
                Audit.event.startswith("refund."), Audit.object_id == RefundRequest.id
            ),
        )
        .outerjoin(
            SupportSession,
            and_(Audit.event == "view.end", Audit.object_id == SupportSession.id),
        )
        .where(*period(Audit.created_at, f.start, f.end))
    )
    term = search.strip()
    if term:
        matches = [
            actor.full_name.icontains(term, autoescape=True),
            customer.full_name.icontains(term, autoescape=True),
        ]
        number = term.upper().removeprefix("№").removeprefix("В-")
        if number.isdecimal() and len(number) <= 10 and int(number) <= 2_147_483_647:
            matches.append(RefundRequest.number == int(number))
        try:
            uid = UUID(term)
        except ValueError:
            pass
        else:
            matches.extend(
                col == uid
                for col in (
                    Audit.actor_id,
                    Audit.customer_id,
                    Audit.object_id,
                    Audit.request_id,
                    Audit.id,
                )
            )
        q = q.where(or_(*matches))
    for k, v in [
        (Audit.channel, channel),
        (Audit.actor_id, actor_id),
        (Audit.customer_id, customer_id),
        (Audit.event, event),
        (Audit.object_id, object_id),
    ]:
        if v is not None:
            q = q.where(k == v)
    data = await page_of(
        db, q.order_by(Audit.created_at.desc(), Audit.id.desc()), f.page, f.page_size
    )
    data["items"] = [
        {
            **{c.name: getattr(item, c.name) for c in Audit.__table__.columns},
            "actor_name": actor_name,
            "customer_name": customer_name,
            "ticket_number": number,
            "note": note,
        }
        for item, actor_name, customer_name, number, note in data["items"]
    ]
    return data


@admin.get("/deliveries")
async def deliveries(db: DbSession, f: Annotated[schema.Page, Depends()]):
    q = (
        select(
            Outbox.id,
            Outbox.channel,
            Outbox.result,
            Outbox.attempts,
            Outbox.next_try,
            Outbox.created_at,
            Outbox.event_key,
        )
        .where(Outbox.result.not_in(("sent", "skipped")))
        .order_by(Outbox.created_at, Outbox.id)
    )
    data = await page_of(db, q, f.page, f.page_size)
    data["items"] = [dict(row._mapping) for row in data["items"]]
    return data


@admin.post("/deliveries/{oid}/retry")
async def retry(oid: UUID, db: DbSession, user: AdminUser):
    row = await db.get(Outbox, oid, with_for_update=True)
    require(row and row.result == "failed")
    row.next_try = now()
    row.attempts = 0
    row.result = "pending"
    audit(db, "delivery.retry", oid, user.id)
    await commit(db)
    return {"ok": True}


@admin.get("/telegram")
async def telegram_status(db: DbSession, user: AdminUser):
    from app.services.support_telegram import state

    return await state(db, user)


@admin.post("/telegram/{action}")
async def telegram(action: str, body: schema.Telegram, db: DbSession, user: AdminUser):
    from app.services.support_telegram import manage

    result = await manage(db, user, action, body)
    await commit(db)
    return result
