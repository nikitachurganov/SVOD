from __future__ import annotations

import uuid
from datetime import datetime, timezone

from fastapi import HTTPException, status
from sqlalchemy import func, or_, select, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.core import request_service as calling_service
from app.models.notification import Notification
from app.models.organization import Organization
from app.models.user import User
from app.schemas.notification import NotificationListResponse, NotificationResponse
from app.core.metrics import NOTIFICATION_SKIPPED


def _to_response(row: Notification) -> NotificationResponse:
    return NotificationResponse(
        id=str(row.id),
        organization_id=str(row.organization_id) if row.organization_id else None,
        type=row.type,
        title=row.title,
        body=row.body,
        payload=row.payload,
        read_at=row.read_at.isoformat() if row.read_at else None,
        created_at=row.created_at.isoformat(),
    )


async def create_notification(
    session: AsyncSession,
    *,
    recipient_user_id: uuid.UUID | None,
    notification_type: str,
    title: str,
    body: str | None = None,
    payload: dict | None = None,
    unique_key: str | None = None,
    organization_id: uuid.UUID | None = None,
) -> bool:
    if recipient_user_id is None:
        NOTIFICATION_SKIPPED.labels(notification_type).inc()
        return False
    if unique_key:
        exists = await session.scalar(select(Notification.id).where(Notification.unique_key == unique_key))
        if exists is not None:
            return False
    session.add(
        Notification(
            recipient_user_id=recipient_user_id,
            organization_id=organization_id,
            type=notification_type,
            title=title,
            body=body,
            payload=payload,
            unique_key=unique_key,
        )
    )
    return True


def _visible_in_service(user: User) -> list:
    """The conditions of the notifications the calling service shows to the person."""
    service = calling_service.current_service()
    # The teams of the two services do not mix: the news of a team shows only in the service it lives in
    teams_of_service = select(Organization.id).where(Organization.service == service)
    conditions = [
        Notification.recipient_user_id == user.id,
        or_(Notification.organization_id.is_(None), Notification.organization_id.in_(teams_of_service)),
    ]
    return conditions


async def list_notifications(
    session: AsyncSession, user: User, *, limit: int = 50
) -> NotificationListResponse:
    visible = _visible_in_service(user)
    result = await session.execute(
        select(Notification)
        .where(*visible)
        .order_by(Notification.created_at.desc())
        .limit(min(max(limit, 1), 100))
    )
    rows = list(result.scalars().all())
    unread = await session.scalar(
        select(func.count(Notification.id)).where(*visible, Notification.read_at.is_(None))
    )
    return NotificationListResponse(items=[_to_response(row) for row in rows], unread_count=int(unread or 0))


async def mark_read(session: AsyncSession, notification_id: uuid.UUID, user: User) -> None:
    row = await session.scalar(
        select(Notification).where(
            Notification.id == notification_id,
            Notification.recipient_user_id == user.id,
        )
    )
    if row is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Notification not found")
    if row.read_at is None:
        row.read_at = datetime.now(timezone.utc)
        await session.commit()


async def mark_all_read(session: AsyncSession, user: User) -> None:
    await session.execute(
        update(Notification)
        .where(*_visible_in_service(user), Notification.read_at.is_(None))
        .values(read_at=datetime.now(timezone.utc))
    )
    await session.commit()
