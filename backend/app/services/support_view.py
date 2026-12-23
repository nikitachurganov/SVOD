"""An allowlisted projection, independent of login, billing initialization and checkout."""

import re
import secrets
from datetime import timedelta

from fastapi import HTTPException
from sqlalchemy import func, select

from app.constants import team_roles
from app.constants.roles import ROLE_ADMIN
from app.core.config import settings
from app.models.organization import Organization as Org
from app.models.organization import OrganizationMember as Member
from app.models.payment import Payment
from app.models.subscription import Subscription
from app.models.support import SupportSession, now
from app.models.survey import Survey, SurveyProject
from app.models.user import User
from app.schemas.support import ViewOptions
from app.repositories import (
    billing_repository,
    token_grant_repository,
)
from app.services import (
    billing_guard,
    billing_service,
    organization_service,
    survey_methodology_service,
    survey_results,
    survey_service,
    survey_template_service,
)
from app.services import team_billing_service as team
from app.services.support_common import allowed, audit, digest, require


def valid(user):
    return user and user.is_active and user.role != ROLE_ADMIN and not user.deletion_requested_at


async def start(db, admin, uid, auth, reason):
    user = await db.get(User, uid)
    if not (settings.SUPPORT_VIEW and allowed(admin.id) and uid != admin.id and valid(user)):
        audit(db, "view.denied", uid, admin.id, uid, reason=reason, result="forbidden")
        await db.commit()
        raise HTTPException(403, "Просмотр этого аккаунта недоступен")
    secret = secrets.token_urlsafe(32)
    s = SupportSession(
        admin_id=admin.id,
        customer_id=uid,
        secret_hash=digest(secret),
        auth_hash=digest(auth),
        reason=reason,
        expires_at=now() + timedelta(minutes=15),
    )
    db.add(s)
    await db.flush()
    audit(db, "view.start", s.id, admin.id, uid, reason=reason)
    await db.commit()
    return dict(id=s.id, session=secret, customer_id=uid, expires_at=s.expires_at)


def close(db, s, result, note=None):
    if not s.ended_at:
        s.ended_at = now()
        s.result = result
        s.note = note
        audit(db, "view.end", s.id, s.admin_id, s.customer_id, result=result or "ended")


async def revoke(db, uid, auth=None):
    stmt = select(SupportSession).where(SupportSession.ended_at.is_(None))
    if auth:
        stmt = stmt.where(SupportSession.admin_id == uid, SupportSession.auth_hash == digest(auth))
    else:
        stmt = stmt.where((SupportSession.admin_id == uid) | (SupportSession.customer_id == uid))
    for s in await db.scalars(stmt.with_for_update()):
        close(db, s, "signed_out" if auth else "revoked")


async def lookup(db, admin, secret, auth):
    s = await db.scalar(
        select(SupportSession)
        .where(
            SupportSession.secret_hash == digest(secret),
            SupportSession.admin_id == admin.id,
            SupportSession.auth_hash == digest(auth),
        )
        .with_for_update()
    )
    if not s:
        audit(db, "view.denied", None, admin.id, result="unbound")
        await db.commit()
        raise HTTPException(410, "Сеанс недоступен")
    return s


async def personal_entitlements(db, uid, current):
    if not settings.BILLING_ENABLED:
        return billing_service.unlimited_entitlements(current)
    sub = await billing_repository.get_subscription(db, uid)
    if not sub:
        sub = Subscription(
            plan_code="start",
            status="active",
            billing_interval="none",
            current_period_start=current,
            current_period_end=current + timedelta(days=30),
            cancel_at_period_end=False,
        )
    return billing_service.resolve_entitlements(sub, current, settings.BILLING_PAST_DUE_GRACE_DAYS)


async def quotas(db, user, oid):
    current = now()
    if oid and settings.BILLING_ENABLED and settings.TEAM_BILLING_ENABLED:
        state = await team.get_state(db, oid, current)
        used, limit, _ = team.spent_of(state)
        return team.entitlements_of(state), dict(used=used, limit=limit, extra=state.purchased_tokens)
    ent = await personal_entitlements(db, user.id, current)
    if not ent.billing_enabled:
        return ent, {}
    usage = await billing_repository.get_usage(db, user.id, ent.ai_window_start)
    return ent, dict(
        used=usage.get(billing_service.METRIC_AI_TOKENS, 0),
        limit=ent.plan.ai_tokens_per_period,
        extra=await token_grant_repository.remaining(db, user.id, current),
    )


# Strip saved values, URLs and file metadata from form definitions.
# Responses are read separately through the same scoped services as the customer's UI.
SAFE_KEYS = set(
    "id title fields next ending type label description required options children config isOther min max minLabel maxLabel jumps rules logic show fallback branches when then to op match values conditions target operator optionId fieldId mode methodology step scale from to".split()
)


def clean(value):
    if isinstance(value, list):
        return [clean(item) for item in value]
    if isinstance(value, dict):
        result = {k: clean(v) for k, v in value.items() if k in SAFE_KEYS}
        if "fieldId" in value and "operator" in value and isinstance(value.get("value"), str):
            result["value"] = clean(value["value"])
        if isinstance(value.get("jumps"), dict):
            result["jumps"] = {
                k: clean(v)
                for k, v in value["jumps"].items()
                if isinstance(v, str) and re.fullmatch(r"[\w-]+", k)
            }
        return result
    if isinstance(value, str):
        return re.sub(r"https?://\S+|\S+@\S+|<[^>]*>", "…", value, flags=re.I)
    return value


def question_counts(pages, results):
    def fields(blocks):
        for block in blocks:
            if isinstance(block, dict):
                yield block
                yield from fields(block.get("children") or [])

    labels = {}
    for page in pages:
        for field in fields(page.get("fields") or []):
            labels[field.get("id")] = {
                o.get("label")
                for o in field.get("options") or []
                if isinstance(o, dict) and isinstance(o.get("label"), str)
            }
            if field.get("type") == "yesNo":
                labels[field.get("id")].update(["Да", "Нет"])
    for q in results:
        # Unknown option values can contain free text. Only authored labels are safe.
        item = q.model_dump(include={
            "field_id", "label", "type", "methodology", "answered", "shown", "mean",
            "median", "kind", "mode", "std", "distribution",
        })
        item["samples"] = []
        item["options"] = [o.model_dump() for o in q.options if o.label in labels.get(q.field_id, set())]
        yield item


async def projection(db, user, resource, oid, project_id, survey_id, exclude_flagged):
    memberships = [
        dict(row._mapping)
        for row in await db.execute(
            select(Org.id, Org.name, Member.role_tag, Member.token_plus_limit, Member.token_plus_used)
            .join(Member, Member.organization_id == Org.id)
            .where(Member.user_id == user.id, Org.service == "surveys")
            .order_by(Org.name, Org.id)
        )
    ]
    selected = (
        next((m for m in memberships if m["id"] == oid), None) if oid else next(iter(memberships), None)
    )
    require(not oid or selected, 404, "Команда недоступна")
    oid = selected["id"] if selected else None
    role = team_roles.normalize_role(selected["role_tag"]) if selected else None
    ent, balance = await quotas(db, user, oid)
    data = dict(
        teams=memberships,
        team_id=oid,
        role=role,
        can_edit=bool(role and team_roles.can_edit(role)),
        ai_enabled=user.ai_enabled,
        plan=billing_service.plan_info(ent.plan),
        balance=balance,
        enforced=ent.billing_enabled and settings.BILLING_ENFORCE,
    )
    if resource == "profile":
        where = Payment.user_id == user.id
        if settings.BILLING_ENABLED and settings.TEAM_BILLING_ENABLED:
            where = (
                ((Payment.organization_id == oid) & (Payment.status == "succeeded"))
                if oid and team_roles.can_manage_billing(role)
                else False
            )
        data["payments"] = [
            dict(r._mapping)
            for r in await db.execute(
                select(
                    Payment.plan_code,
                    Payment.term,
                    Payment.amount_kopecks,
                    Payment.currency,
                    Payment.status,
                    Payment.refunded_kopecks,
                    Payment.created_at,
                )
                .where(where, Payment.status.not_in(("new", "failed")))
                .order_by(Payment.created_at.desc(), Payment.id.desc())
            )
        ]
    elif resource == "surveys":
        projects = [
            dict(row._mapping)
            for row in await db.execute(
                select(SurveyProject.id, SurveyProject.name)
                .where(SurveyProject.organization_id == oid)
                .order_by(SurveyProject.name)
            )
        ]
        require(not project_id or any(p["id"] == project_id for p in projects), 404, "Проект недоступен")
        data["projects"] = projects
        stmt = select(Survey.id, Survey.name, Survey.project_id, Survey.status).where(
            Survey.organization_id == oid
        )
        if project_id:
            stmt = stmt.where(Survey.project_id == project_id)
        data["surveys"] = [
            dict(r._mapping)
            for r in await db.execute(stmt.order_by(Survey.updated_at.desc(), Survey.id))
        ]
    elif resource in ("survey", "results"):
        require(oid and survey_id, 404, "Опрос недоступен")
        row = (
            await db.execute(
                select(
                    Survey.name,
                    Survey.status,
                    Survey.pages,
                    Survey.project_id,
                    Survey.anonymous,
                    Survey.closes_at,
                ).where(Survey.id == survey_id, Survey.organization_id == oid, Survey.kind == "survey")
            )
        ).first()
        require(row and (not project_id or row.project_id == project_id), 404, "Опрос недоступен")
        data["survey"] = dict(row._mapping)
        data["survey"]["pages"] = clean(row.pages)
        if resource == "results":
            enforced = data["enforced"]
            analysis = await billing_guard.load_analysis(
                db, user, survey_id, ceiling=survey_service.MAX_RESULTS_ROWS,
                exclude_flagged=exclude_flagged, organization_id=oid, resolved_entitlements=ent,
            )
            permitted = not enforced or billing_guard.FEATURE_QUALITY_FILTER in ent.plan.features
            result = survey_results.build_results(
                data["survey"]["pages"], analysis.rows, exclude_flagged=analysis.exclude_flagged
            )
            data["results"] = result.model_dump(
                include={
                    "used",
                    "total",
                    "excluded",
                    "exclude_flagged",
                    "completion_rate",
                    "median_duration_seconds",
                    "mean_duration_seconds",
                    "first_response_at",
                    "last_response_at",
                    "responses_by_day",
                    "metrics",
                }
            )
            data["results"]["questions"] = list(
                question_counts(data["survey"]["pages"], result.questions)
            )
            data["can_filter"] = permitted
    else:
        raise HTTPException(404, "Раздел недоступен")
    return data


def safe_survey(row):
    item = row.model_dump(exclude={"author", "public_token", "pages", "methodology_meta"})
    author = row.author.model_dump(exclude={"email"}) if row.author else None
    if author:
        author["email"] = ""
    item.update(author=author, public_token="")
    if hasattr(row, "pages"):
        item.update(pages=clean(row.pages), methodology_meta=None)
    return item


async def workspace(db, user, screen, filters, template_id, oid, project_id, survey_id, exclude_flagged, options: ViewOptions):
    """Normal UI response shapes. Only explicit read operations can run for the customer."""
    if screen == "account":
        return dict(
            id=user.id, firstName=user.first_name, lastName=user.last_name, middleName=user.middle_name,
            email="", phoneNumber="", avatarUrl=None, avatarColor=user.avatar_color,
            createdAt=user.created_at, role="user", emailVerified=user.email_verified_at is not None,
        )
    if screen == "subscription":
        ent = await personal_entitlements(db, user.id, now())
        summary = await billing_service.read_subscription_summary(db, user, ent)
        return summary.model_copy(update={"plan_request": None})
    if screen == "plans":
        from app.api.routes.billing import get_plans

        return await get_plans()
    if screen == "templates":
        return survey_template_service.list_templates()
    if screen == "template":
        require(template_id, 404)
        return survey_template_service.get_template(template_id)
    if screen == "methodologies":
        return survey_methodology_service.get_catalog()

    membership = (
        select(Org.id, Org.name, Org.created_at, Org.updated_at, Org.owner_user_id, Member.role_tag)
        .join(Member, Member.organization_id == Org.id)
        .where(Member.user_id == user.id, Org.service == "surveys")
    )
    if screen == "teams":
        teams = []
        for org in await db.execute(membership.order_by(Org.created_at, Org.id)):
            if settings.BILLING_ENABLED and settings.TEAM_BILLING_ENABLED:
                ent = await team.entitlements(db, org.id)
            else:
                ent = await personal_entitlements(db, org.owner_user_id, now())
            teams.append(dict(
                id=org.id, name=org.name, description=None, owner_user_id=org.owner_user_id,
                my_role=team_roles.normalize_role(org.role_tag),
                members_count=await db.scalar(select(func.count()).where(Member.organization_id == org.id)),
                plan_code=ent.plan.code if ent.billing_enabled else None,
                created_at=org.created_at, updated_at=org.updated_at,
            ))
        return teams

    require(oid, 404, "Команда недоступна")
    org = (await db.execute(membership.where(Org.id == oid))).first()
    require(org, 404, "Команда недоступна")
    if screen == "members":
        members = await organization_service.list_members(db, oid, user)
        return [
            dict(id=m.id, role_tag=m.role_tag, joined_at=m.joined_at, token_plus_limit=m.token_plus_limit,
                 user=m.user.model_copy(update={"email": ""}))
            for m in members
        ]
    if screen == "billing":
        if not (settings.BILLING_ENABLED and settings.TEAM_BILLING_ENABLED):
            return None
        state = await team.get_state(db, oid)
        return team.build_summary(oid, state, can_buy=team_roles.can_manage_billing(org.role_tag))
    if screen == "projects":
        return await survey_service.list_projects(db, user, oid)
    pid = str(project_id) if project_id else None
    if screen == "project":
        require(pid, 404)
        project = await survey_service.get_project(db, user, pid)
        require(project.organization_id == str(oid), 404)
        return project
    if screen == "counts":
        return await survey_service.get_counts(db, user, oid, pid)
    if screen == "list":
        surveys = await survey_service.list_surveys(db, user, oid, project_id=pid, **filters)
        return [safe_survey(row) for row in surveys]
    require(survey_id, 404, "Опрос недоступен")
    sid = str(survey_id)
    if screen == "detail":
        return safe_survey(await survey_service.get_survey(db, user, sid, organization_id=oid))
    if screen == "responses":
        return await survey_service.list_responses(
            db, user, sid, organization_id=oid, limit=options.limit or 50, offset=options.offset,
            flagged=options.flagged, newest_first=options.order == "newest",
        )
    if screen == "response" and options.response_id:
        return await survey_service.get_response_detail(
            db, user, sid, str(options.response_id), organization_id=oid
        )
    if screen == "summary":
        return await survey_service.get_ai_summary(db, user, sid, organization_id=oid)
    if screen == "external":
        require(not options.limit or options.limit <= 10, 422)
        return await survey_service.list_external_analyses(
            db, user, sid, organization_id=oid, limit=options.limit or 5, offset=options.offset
        )
    if screen in ("analytics", "answers", "crosstab"):
        # The normal personal billing lookup can create a subscription. Resolve it read-only.
        ent, _ = await quotas(db, user, oid)
        analysis = dict(organization_id=oid, exclude_flagged=exclude_flagged, resolved_entitlements=ent)
        if screen == "analytics":
            return await survey_service.get_results(db, user, sid, **analysis)
        if screen == "answers" and options.field_id:
            return await survey_service.get_question_answers(
                db, user, sid, options.field_id, limit=options.limit or 20, offset=options.offset, **analysis
            )
        if screen == "crosstab" and options.row and options.col:
            return await survey_service.get_crosstab(db, user, sid, options.row, options.col, **analysis)
    raise HTTPException(404, "Раздел недоступен")


async def view(db, admin, secret, auth, resource, *, options, screen="", filters=None, template_id=None, **params):
    s = await lookup(db, admin, secret, auth)
    user = await db.get(User, s.customer_id)
    if (
        s.ended_at
        or s.expires_at <= now()
        or not (allowed(admin.id) and settings.SUPPORT_VIEW and valid(user))
    ):
        close(db, s, "expired" if s.expires_at <= now() else "revoked")
        await db.commit()
        raise HTTPException(410, "Просмотр завершён")
    data = dict(name=user.full_name, expires_at=s.expires_at, server_time=now())
    if resource != "session":
        try:
            if resource == "workspace":
                data["payload"] = await workspace(db, user, screen, filters, template_id, options=options, **params)
            else:
                data.update(await projection(db, user, resource, **params))
        except HTTPException as exc:
            audit(db, "view.denied", s.id, admin.id, user.id, result=str(exc.status_code))
            await db.commit()
            raise
        if s.expires_at <= now():
            close(db, s, "expired")
            await db.commit()
            raise HTTPException(410, "Просмотр завершён")
        target = params.get("survey_id") or params.get("project_id") or params.get("oid") or data.get("team_id")
        if resource == "workspace" and screen == "response":
            target = options.response_id
        data["request_id"] = audit(
            db,
            "view." + (screen if resource == "workspace" else resource),
            s.id,
            admin.id,
            user.id,
            reason=str(target or ""),
        )
    await db.commit()
    return data
