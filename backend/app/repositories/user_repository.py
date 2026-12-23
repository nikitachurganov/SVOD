import uuid
from datetime import datetime

from sqlalchemy import func, select, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.user import User
from app.models.user_login import UserLogin


async def record_first_publication(
    session: AsyncSession, user_id: uuid.UUID, published_at: datetime
) -> datetime | None:
    """Only the transaction that wins the first publication receives the signup time."""
    statement = (
        update(User)
        .where(
            User.id == user_id,
            User.publication_tracking_enabled.is_(True),
            User.first_survey_published_at.is_(None),
        )
        .values(first_survey_published_at=published_at, updated_at=User.updated_at)
        .returning(User.created_at)
    )
    return await session.scalar(statement)


async def get_by_id(session: AsyncSession, user_id: uuid.UUID) -> User | None:
    return await session.get(User, user_id)


async def get_by_email(session: AsyncSession, email: str) -> User | None:
    stmt = select(User).where(User.email == email)
    result = await session.execute(stmt)
    return result.scalar_one_or_none()


async def get_by_email_ignore_case(session: AsyncSession, email: str) -> User | None:
    """For operator tools, where the address is typed by hand."""
    stmt = select(User).where(func.lower(User.email) == email.lower())
    result = await session.execute(stmt)
    return result.scalars().first()


async def list_active_ids(
    session: AsyncSession, *, after_id: uuid.UUID | None = None, limit: int = 200
) -> list[uuid.UUID]:
    """Ids of the active accounts in a stable order, for batch operator commands."""
    stmt = select(User.id).where(User.is_active.is_(True))
    if after_id is not None:
        stmt = stmt.where(User.id > after_id)
    result = await session.execute(stmt.order_by(User.id).limit(limit))
    return list(result.scalars().all())


def record_login(session: AsyncSession, user: User, now: datetime) -> None:
    """Mark a sign-in on the account and in the journal (no commit)."""
    user.last_login_at = now
    session.add(UserLogin(user_id=user.id, logged_at=now))


async def create(session: AsyncSession, user: User) -> User:
    session.add(user)
    await session.flush()
    await session.refresh(user)
    from app.services.support_common import notify
    notify(session, "registration", user.id, user_id=str(user.id))
    return user
