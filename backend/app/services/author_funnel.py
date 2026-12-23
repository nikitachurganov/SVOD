"""First actions belong to the author, never to the browser submitting the answer."""
from contextvars import ContextVar
from dataclasses import dataclass
from datetime import datetime, timezone
from hashlib import sha256
import json
import uuid

from sqlalchemy import text

from app.core.config import settings
from app.core.security import decode_access_token


@dataclass
class Browser:
    excluded: bool
    transition: str
    token: str
    paused: bool
    renew: bool = False
    reset: bool = False
    consumed: bool = False


browser: ContextVar[Browser | None] = ContextVar("funnel_browser", default=None)


def digest(value: str) -> str:
    return sha256(value.encode()).hexdigest()


def start_request(request):
    cookies = request.cookies
    token = request.headers.get("authorization", "").removeprefix("Bearer ")
    return Browser(cookies.get("svod_internal") == "1", cookies.get("svod_transition", ""), token,
                   bool(token) and cookies.get("svod_pause") == digest(token))


def apply_cookies(state, request, response):
    host = request.url.hostname or ""
    public = host == "svodservice.ru" or host.endswith(".svodservice.ru")
    domain = "svodservice.ru" if public else None
    if state.consumed:
        response.delete_cookie("svod_transition", domain=domain)
    if state.reset:
        response.delete_cookie("svod_pause")
    if state.renew:
        response.set_cookie("svod_internal", "1", domain=domain, max_age=365 * 86400,
                            secure=public, samesite="lax", path="/")


def excluded() -> bool:
    state = browser.get()
    return bool(state and state.excluded)


def recognize(user, *, login=False):
    state = browser.get()
    if state and getattr(user, "is_internal", False) is True:
        state.renew = login or not state.paused
        state.reset = login
        state.excluded = True


async def signed_in(session, user):
    state = browser.get()
    if state:
        state.reset = True
        if state.transition and not state.consumed:
            await session.execute(text("DELETE FROM analytics_transitions WHERE key_hash=:key"),
                                  {"key": digest(state.transition)})
            state.consumed = True
    recognize(user, login=True)


async def register(session, user):
    if user.email.casefold() in {x.casefold() for x in settings.METRIKA_INTERNAL_EMAILS}:
        user.is_internal = True
    recognize(user, login=True)
    state = browser.get()
    touch = {}
    if state and state.transition:
        touch = await session.scalar(text("""
            DELETE FROM analytics_transitions
            WHERE key_hash=:key AND created_at > now() - interval '30 days'
            RETURNING touch
        """), {"key": digest(state.transition)}) or {}
        state.consumed = True
    if excluded() or getattr(user, 'is_internal', False):
        touch = {}
    await session.flush()
    await session.execute(text("""
        INSERT INTO analytics_authors(user_id, client_id, touch)
        VALUES (:uid, :cid, CAST(:touch AS jsonb)) ON CONFLICT DO NOTHING
    """), {"uid": user.id, "cid": touch.pop("client_id", None), "touch": json.dumps(touch)})
    await record(session, user.id, 4)


async def record(session, uid, stage, *, at=None, survey=None, payment=None, skip=False):
    if not uid:
        return
    when = at or datetime.now(timezone.utc)
    sid = survey.id if survey is not None else None
    params = dict(uid=uid, stage=stage, at=when, sid=sid,
                  method=(survey.creation_method or "unknown") if stage == 5 else None,
                  skip=skip or (stage != 8 and excluded()),
                  pid=payment.id if payment else None,
                  purchase=("package" if payment.term == "one_off" else "subscription") if payment else None,
                  plan=payment.plan_code if payment else None, term=payment.term if payment else None,
                  amount=payment.amount_kopecks if payment else None,
                  currency=payment.currency if payment else None)
    # No FK to a mutable survey. Deletion or archiving cannot reset a milestone.
    await session.execute(text("""
        INSERT INTO analytics_events
            (user_id, stage, occurred_at, survey_id, method, payment_id, purchase_type,
             plan_code, term, amount_kopecks, currency, excluded, origin)
        SELECT u.id, :stage, :at, :sid, :method, :pid, :purchase, :plan, :term, :amount,
               :currency, (u.is_internal OR :skip),
               CASE WHEN a.legacy THEN 'uncertain' ELSE 'live' END
        FROM users u JOIN analytics_authors a ON a.user_id=u.id WHERE u.id=:uid
        ON CONFLICT (user_id,stage) DO NOTHING
    """), params)
    if stage in (6, 7) and not params["skip"]:
        column = "first_form_published_at" if stage == 6 else "first_form_response_at"
        await session.execute(text(f"""
            UPDATE analytics_authors SET {column}=:at WHERE user_id=:uid AND {column} IS NULL
            AND EXISTS (SELECT 1 FROM analytics_events WHERE user_id=:uid AND stage=5
                        AND survey_id=:sid AND NOT excluded)
        """), params)


async def external_response(session, survey, response):
    if getattr(survey, "is_welcome", False) or not getattr(survey, "created_by_user_id", None) or excluded():
        return
    state = browser.get()
    subject = decode_access_token(state.token) if state and state.token else None
    if subject:
        try:
            viewer = uuid.UUID(subject)
        except ValueError:
            return
        if viewer == survey.created_by_user_id or await session.scalar(text("""
            SELECT EXISTS (SELECT FROM users WHERE id=:viewer AND is_internal
                UNION ALL SELECT FROM organizations WHERE id=:org AND owner_user_id=:viewer
                UNION ALL SELECT FROM organization_members WHERE organization_id=:org AND user_id=:viewer)
        """), {"org": survey.organization_id, "viewer": viewer}):
            return
    await record(session, survey.created_by_user_id, 7, survey=survey, at=response.submitted_at)


async def purchase(session, payment, provider):
    if (not payment.user_id or payment.amount_kopecks <= 0 or payment.term not in {"month", "year", "one_off"}
            or payment.is_test or provider.is_test or not provider.paid
            or payment.amount_kopecks != provider.amount_kopecks or payment.currency != provider.currency):
        return
    when = payment.paid_at
    if provider.captured_at:
        try:
            captured = datetime.fromisoformat(provider.captured_at)
            if captured.tzinfo:
                when = captured
        except (ValueError, TypeError):
            pass
    await record(session, payment.user_id, 8, payment=payment, at=when, skip=payment.analytics_excluded)
