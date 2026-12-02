"""Queries behind full account deletion.

Order matters: surveys go before their projects (surveys.project_id is RESTRICT); everything hanging
off an organization or the user itself goes with them through ON DELETE CASCADE.
"""

import uuid

from sqlalchemy import delete, func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.organization import Organization, OrganizationInvitation, OrganizationMember
from app.models.survey import Survey, SurveyProject
from app.models.user import User


async def list_users_with_scheduled_deletion(
    session: AsyncSession, *, after_id: uuid.UUID | None = None, limit: int = 1
) -> list[User]:
    """People who asked to be deleted when their paid period ends, in a stable order for paging."""
    stmt = select(User).where(User.deletion_requested_at.is_not(None))
    if after_id is not None:
        stmt = stmt.where(User.id > after_id)
    result = await session.execute(stmt.order_by(User.id).limit(limit))
    return list(result.scalars().all())


async def list_owned_organizations(session: AsyncSession, user_id: uuid.UUID) -> list[Organization]:
    result = await session.execute(
        select(Organization)
        .where(Organization.owner_user_id == user_id)
        .order_by(Organization.created_at)
    )
    return list(result.scalars().all())


async def count_other_members(session: AsyncSession, org_id: uuid.UUID, user_id: uuid.UUID) -> int:
    result = await session.execute(
        select(func.count())
        .select_from(OrganizationMember)
        .where(OrganizationMember.organization_id == org_id, OrganizationMember.user_id != user_id)
    )
    return result.scalar_one()


async def delete_organization_content(session: AsyncSession, org_ids: list[uuid.UUID]) -> None:
    """Surveys (with answers) and survey projects of the organizations, then the organizations."""
    if not org_ids:
        return
    await session.execute(delete(Survey).where(Survey.organization_id.in_(org_ids)))
    await session.execute(delete(SurveyProject).where(SurveyProject.organization_id.in_(org_ids)))
    await session.execute(delete(Organization).where(Organization.id.in_(org_ids)))


async def delete_invitations_for(session: AsyncSession, user_id: uuid.UUID, email: str) -> None:
    """Invitations addressed to the person (by account or by email) must not outlive the account."""
    await session.execute(
        delete(OrganizationInvitation).where(
            or_(
                OrganizationInvitation.invited_user_id == user_id,
                func.lower(OrganizationInvitation.email) == email.lower(),
            )
        )
    )


async def delete_user(session: AsyncSession, user_id: uuid.UUID) -> None:
    await session.execute(delete(User).where(User.id == user_id))
