import uuid
from datetime import datetime, timezone

from sqlalchemy import Boolean, DateTime, ForeignKey, Index, Integer, String, Text, false
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base

SURVEY_STATUSES = ("draft", "open", "closed", "archived")


def _now() -> datetime:
    return datetime.now(timezone.utc)


class SurveyProject(Base):
    """A folder that groups surveys of one topic; a survey belongs to exactly one project."""

    __tablename__ = "survey_projects"

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    organization_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("organizations.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    created_by_user_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )
    name: Mapped[str] = mapped_column(String(200), nullable=False)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    # A key of the folder palette (see FOLDER_COLORS in schemas); empty — the client picks one
    color: Mapped[str | None] = mapped_column(String(20), nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=_now
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=_now, onupdate=_now
    )


class Survey(Base):
    __tablename__ = "surveys"
    kind: Mapped[str] = mapped_column(String(12), nullable=False, default="survey", server_default="survey")

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    organization_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("organizations.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    # RESTRICT: a project is never deleted together with its surveys
    project_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("survey_projects.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )
    created_by_user_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="SET NULL"), nullable=True, index=True
    )
    name: Mapped[str] = mapped_column(String(500), nullable=False)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    pages: Mapped[list] = mapped_column(JSONB, nullable=False, default=list)
    methodology_meta: Mapped[dict | None] = mapped_column(JSONB, nullable=True)
    # Cached AI summary of the results: {bullets, generated_at, responses_used, exclude_flagged}
    ai_summary: Mapped[dict | None] = mapped_column(JSONB(none_as_null=True), nullable=True)
    status: Mapped[str] = mapped_column(String(16), nullable=False, default="draft", index=True)
    creation_method: Mapped[str | None] = mapped_column(String(16))
    is_welcome: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False, server_default=false())
    public_token: Mapped[str] = mapped_column(String(64), nullable=False, unique=True, index=True)
    anonymous: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    closes_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=_now
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=_now, onupdate=_now
    )

    author: Mapped["User | None"] = relationship(lazy="selectin")  # noqa: F821
    organization: Mapped["Organization"] = relationship(lazy="selectin")  # noqa: F821
    project: Mapped["SurveyProject"] = relationship(lazy="selectin")


class SurveyResponse(Base):
    __tablename__ = "survey_responses"
    __table_args__ = (Index("ix_survey_responses_survey_id_locked", "survey_id", "locked"),)

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    survey_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("surveys.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    answers: Mapped[dict] = mapped_column(JSONB, nullable=False, default=dict)
    # Survey pages at the moment of submission — the survey can be edited later
    schema_snapshot: Mapped[list] = mapped_column(JSONB, nullable=False, default=list)
    quality_flags: Mapped[dict | None] = mapped_column(JSONB(none_as_null=True), nullable=True)
    # Received beyond the owner's response quota: kept, but hidden from lists and analysis until
    # the plan grows (see billing_guard.register_response)
    locked: Mapped[bool] = mapped_column(
        Boolean, nullable=False, default=False, server_default=false()
    )
    respondent_meta: Mapped[dict | None] = mapped_column(JSONB(none_as_null=True), nullable=True)
    # A keyed hash of the cookie of the browser that sent it (app.services.respondent_key); None for
    # responses from before the key existed and for browsers that refuse tracking
    respondent_key: Mapped[str | None] = mapped_column(String(64), nullable=True, index=True)
    duration_seconds: Mapped[int | None] = mapped_column(Integer, nullable=True)
    submitted_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=_now
    )
