from datetime import timedelta

from sqlalchemy import String, and_, cast, func, or_, select

from app.models.organization import Organization
from app.models.payment import Payment as P
from app.models.support import Audit, PaymentRefund, RefundRequest, now
from app.models.user import User
from app.services import payment_service, yookassa_client
from app.services.support_common import MSK, page_of, period, require


def summary(p):
    return {
        name: getattr(p, name)
        for name in (
            "id",
            "provider_payment_id",
            "plan_code",
            "term",
            "seats",
            "amount_kopecks",
            "currency",
            "status",
            "created_at",
            "paid_at",
            "applied_at",
            "refunded_kopecks",
            "refunded_at",
            "is_test",
            "organization_id",
            "purchase_model",
        )
    }


def line(p, name, team):
    return dict(
        **summary(p),
        user_id=p.user_id,
        payer_name=p.payer_name or name,
        payer_email=p.payer_email,
        organization=team,
        failure_reason=p.failure_reason,
        check_error=p.check_error,
        team_review_by=p.team_review_by,
        team_review_note=p.team_review_note,
    )


async def payments(db, f):
    stamp = func.coalesce(P.paid_at, P.created_at)
    today = now().astimezone(MSK).date()
    start = f.start or (None if f.end else today - timedelta(days=29))
    end = f.end or today
    cond = []
    if f.q.strip() or f.user_id:
        start = end = None
    if f.q.strip():
        q = f.q.strip()
        cond.append(
            or_(
                P.payer_email.icontains(q, autoescape=True) if not f.ids_only else False,
                P.provider_payment_id == q,
                cast(P.id, String).startswith(q, autoescape=True),
                cast(P.user_id, String) == q,
            )
        )
    cond.extend(period(stamp, start, end))
    if f.mode == "income":
        cond.extend([P.status == "succeeded", P.is_test.is_(False)])
    if f.mode == "review":
        cond.append(
            or_(
                P.status == "mismatch",
                P.check_error.is_not(None),
                and_(P.status == "succeeded", P.applied_at.is_(None)),
                and_(P.purchase_model == "team", P.refunded_kopecks > 0, P.team_review_by.is_(None)),
                P.purchase_model == "unknown",
                P.id.in_(select(RefundRequest.payment_id).where(RefundRequest.status == "review")),
            )
        )
    for field, value in [
        (P.status, f.status),
        (P.organization_id, f.organization_id),
        (P.user_id, f.user_id),
        (P.plan_code, f.plan),
        (P.is_test, f.test),
    ]:
        if value is not None:
            cond.append(field == value)
    if f.applied is not None:
        cond.extend(
            [P.status == "succeeded", P.applied_at.is_not(None) if f.applied else P.applied_at.is_(None)]
        )
    if f.refund:
        cond.append(
            {
                "none": P.refunded_kopecks == 0,
                "full": P.refunded_kopecks == P.amount_kopecks,
                "partial": and_(P.refunded_kopecks > 0, P.refunded_kopecks < P.amount_kopecks),
            }[f.refund]
        )
    query = (
        select(P, User.full_name, Organization.name)
        .outerjoin(User, P.user_id == User.id)
        .outerjoin(Organization, P.organization_id == Organization.id)
        .where(*cond)
        .order_by(stamp.desc(), P.id.desc())
    )
    result = await page_of(db, query, f.page, f.page_size)
    totals = await db.execute(
        select(P.currency, func.count(), func.sum(P.amount_kopecks), func.sum(P.refunded_kopecks))
        .where(*cond, P.is_test.is_(False), P.status == "succeeded")
        .group_by(P.currency)
    )
    result.update(
        items=[line(*row) for row in result["items"]],
        start=start,
        end=end,
        totals=[
            dict(currency=c, count=n, amount_kopecks=a, refunded_kopecks=r, net_kopecks=a - r)
            for c, n, a, r in totals
        ],
    )
    return result


async def detail(db, pid):
    p = await db.get(P, pid)
    require(p, 404, "Платёж не найден")
    data = line(
        p,
        await db.scalar(select(User.full_name).where(User.id == p.user_id)),
        await db.scalar(select(Organization.name).where(Organization.id == p.organization_id)),
    )
    data["account_email"] = await db.scalar(select(User.email).where(User.id == p.user_id))
    data["checks"] = list(
        await db.scalars(select(Audit).where(Audit.object_id == pid).order_by(Audit.created_at.desc()))
    )
    data["refunds"] = list(
        await db.scalars(select(PaymentRefund).where(PaymentRefund.payment_id == pid))
    )
    data["requests"] = [
        dict(r._mapping)
        for r in await db.execute(
            select(RefundRequest.id, RefundRequest.number, RefundRequest.status).where(
                RefundRequest.payment_id == pid
            )
        )
    ]
    return data


async def reconcile(db, p):
    require(p.provider_payment_id, 422, "Нет ID ЮKassa")
    try:
        provider = await yookassa_client.get_payment(p.provider_payment_id)
        if provider.id != p.provider_payment_id:
            p.check_error = "wrong_payment"
            return None
        return await payment_service.settle(db, provider)
    except yookassa_client.ProviderError:
        p.check_error = "provider_error"
        return None
