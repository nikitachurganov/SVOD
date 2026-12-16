"""Financial records outlive the account. Support session secrets are never persisted."""

from datetime import datetime, timezone
from uuid import UUID, uuid4

import sqlalchemy as sa
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped
from sqlalchemy.orm import mapped_column as col

from app.core.database import Base


def now():
    return datetime.now(timezone.utc)


class Record:
    id: Mapped[UUID] = col(primary_key=True, default=uuid4)
    created_at: Mapped[datetime] = col(sa.DateTime(timezone=True), default=now, index=True)


class SupportSession(Record, Base):
    __tablename__ = "support_sessions"
    admin_id: Mapped[UUID] = col(index=True)
    customer_id: Mapped[UUID] = col(index=True)
    auth_hash: Mapped[str]
    secret_hash: Mapped[str] = col(unique=True)
    reason: Mapped[str]
    expires_at: Mapped[datetime] = col(sa.DateTime(timezone=True), index=True)
    ended_at: Mapped[datetime | None] = col(sa.DateTime(timezone=True))
    result: Mapped[str | None]
    note: Mapped[str | None]


class Audit(Record, Base):
    __tablename__ = "support_audit"
    actor_id: Mapped[UUID | None] = col(index=True)
    customer_id: Mapped[UUID | None] = col(index=True)
    channel: Mapped[str] = col(default="web")
    event: Mapped[str] = col(index=True)
    object_id: Mapped[UUID | None] = col(index=True)
    reason: Mapped[str | None]
    result: Mapped[str] = col(default="ok")
    request_id: Mapped[UUID] = col(default=uuid4)


class RefundRequest(Record, Base):
    __tablename__ = "refund_requests"
    __table_args__ = (
        sa.Index(
            "uq_refund_open",
            "payment_id",
            unique=True,
            postgresql_where=sa.text("status NOT IN ('completed','rejected')"),
        ),
        sa.Index("ix_refund_queue", "status", "submitted_at"),
    )
    number: Mapped[int] = col(sa.Identity(start=1001), unique=True)
    payment_id: Mapped[UUID] = col(sa.ForeignKey("payments.id"), index=True)
    customer_id: Mapped[UUID | None] = col(sa.ForeignKey("users.id", ondelete="SET NULL"), index=True)
    assignee_id: Mapped[UUID | None] = col(sa.ForeignKey("users.id", ondelete="SET NULL"), index=True)
    source: Mapped[str]
    full_name: Mapped[str]
    reason: Mapped[str]
    status: Mapped[str] = col(default="new")
    amount_kopecks: Mapped[int | None]
    baseline: Mapped[int | None]
    provider_refund_id: Mapped[str | None]
    version: Mapped[int] = col(default=1)
    submitted_at: Mapped[datetime] = col(sa.DateTime(timezone=True))
    first_reply_at: Mapped[datetime | None] = col(sa.DateTime(timezone=True))
    next_check: Mapped[datetime | None] = col(sa.DateTime(timezone=True), index=True)
    overdue_sent: Mapped[bool] = col(default=False)


class RefundEvent(Record, Base):
    __tablename__ = "refund_events"
    request_id: Mapped[UUID] = col(sa.ForeignKey("refund_requests.id"), index=True)
    actor_id: Mapped[UUID | None]
    action: Mapped[str]
    status: Mapped[str]
    public: Mapped[bool]
    message: Mapped[str]
    amount_kopecks: Mapped[int | None]


class Command(Record, Base):
    __tablename__ = "support_commands"
    __table_args__ = (sa.UniqueConstraint("actor_id", "key"),)
    actor_id: Mapped[UUID]
    key: Mapped[UUID]
    fingerprint: Mapped[str]
    response: Mapped[dict] = col(JSONB)


class PaymentRefund(Record, Base):
    __tablename__ = "payment_refunds"
    __table_args__ = (sa.UniqueConstraint("provider", "provider_id"),)
    provider: Mapped[str]
    provider_id: Mapped[str]
    payment_id: Mapped[UUID] = col(sa.ForeignKey("payments.id"), index=True)
    request_id: Mapped[UUID | None] = col(sa.ForeignKey("refund_requests.id"))
    amount_kopecks: Mapped[int]
    currency: Mapped[str]
    status: Mapped[str]
    checked_at: Mapped[datetime] = col(sa.DateTime(timezone=True))


class TelegramLink(Record, Base):
    __tablename__ = "telegram_admin_links"
    admin_id: Mapped[UUID] = col(sa.ForeignKey("users.id", ondelete="CASCADE"), unique=True)
    telegram_id: Mapped[int | None] = col(sa.BigInteger, unique=True)
    code_hash: Mapped[str | None] = col(unique=True)
    expires_at: Mapped[datetime | None] = col(sa.DateTime(timezone=True))
    linked_at: Mapped[datetime | None] = col(sa.DateTime(timezone=True))
    preferences: Mapped[list] = col(JSONB, default=list)
    search: Mapped[str | None]


class BotState(Base):
    __tablename__ = "support_bot_state"
    key: Mapped[str] = col(primary_key=True)
    value: Mapped[int] = col(sa.BigInteger)
    updated_at: Mapped[datetime] = col(sa.DateTime(timezone=True), default=now, onupdate=now)


class BotButton(Record, Base):
    __tablename__ = "support_bot_buttons"
    link_id: Mapped[UUID] = col(sa.ForeignKey("telegram_admin_links.id", ondelete="CASCADE"))
    action: Mapped[dict] = col(JSONB)
    used: Mapped[bool] = col(default=False)


class Outbox(Record, Base):
    __tablename__ = "notification_outbox"
    __table_args__ = (sa.UniqueConstraint("event_key", "channel", "recipient"),)
    event_key: Mapped[str]
    channel: Mapped[str]
    recipient: Mapped[str]
    payload: Mapped[dict] = col(JSONB)
    attempts: Mapped[int] = col(default=0)
    next_try: Mapped[datetime | None] = col(sa.DateTime(timezone=True), default=now, index=True)
    result: Mapped[str] = col(default="pending")
