"""customer_support

Revision ID: 060_support
Revises: 059_mcp_account
Create Date: 2026-12-16 21:44:15.289676

"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

# revision identifiers, used by Alembic.
revision: str = "060_support"
down_revision: Union[str, None] = "059_mcp_account"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "notification_outbox",
        sa.Column("event_key", sa.String(), nullable=False),
        sa.Column("channel", sa.String(), nullable=False),
        sa.Column("recipient", sa.String(), nullable=False),
        sa.Column("payload", postgresql.JSONB(astext_type=sa.Text()), nullable=False),
        sa.Column("attempts", sa.Integer(), nullable=False),
        sa.Column("next_try", sa.DateTime(timezone=True), nullable=True),
        sa.Column("result", sa.String(), nullable=False),
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("event_key", "channel", "recipient"),
    )
    op.create_index(
        op.f("ix_notification_outbox_created_at"), "notification_outbox", ["created_at"], unique=False
    )
    op.create_index(
        op.f("ix_notification_outbox_next_try"), "notification_outbox", ["next_try"], unique=False
    )
    op.create_table(
        "support_audit",
        sa.Column("actor_id", sa.Uuid(), nullable=True),
        sa.Column("customer_id", sa.Uuid(), nullable=True),
        sa.Column("channel", sa.String(), nullable=False),
        sa.Column("event", sa.String(), nullable=False),
        sa.Column("object_id", sa.Uuid(), nullable=True),
        sa.Column("reason", sa.String(), nullable=True),
        sa.Column("result", sa.String(), nullable=False),
        sa.Column("request_id", sa.Uuid(), nullable=False),
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(op.f("ix_support_audit_actor_id"), "support_audit", ["actor_id"], unique=False)
    op.create_index(op.f("ix_support_audit_created_at"), "support_audit", ["created_at"], unique=False)
    op.create_index(op.f("ix_support_audit_customer_id"), "support_audit", ["customer_id"], unique=False)
    op.create_index(op.f("ix_support_audit_event"), "support_audit", ["event"], unique=False)
    op.create_index(op.f("ix_support_audit_object_id"), "support_audit", ["object_id"], unique=False)
    op.create_table(
        "support_bot_state",
        sa.Column("key", sa.String(), nullable=False),
        sa.Column("value", sa.BigInteger(), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.PrimaryKeyConstraint("key"),
    )
    op.create_table(
        "support_commands",
        sa.Column("actor_id", sa.Uuid(), nullable=False),
        sa.Column("key", sa.Uuid(), nullable=False),
        sa.Column("fingerprint", sa.String(), nullable=False),
        sa.Column("response", postgresql.JSONB(astext_type=sa.Text()), nullable=False),
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("actor_id", "key"),
    )
    op.create_index(
        op.f("ix_support_commands_created_at"), "support_commands", ["created_at"], unique=False
    )
    op.create_table(
        "support_sessions",
        sa.Column("admin_id", sa.Uuid(), nullable=False),
        sa.Column("customer_id", sa.Uuid(), nullable=False),
        sa.Column("auth_hash", sa.String(), nullable=False),
        sa.Column("secret_hash", sa.String(), nullable=False),
        sa.Column("reason", sa.String(), nullable=False),
        sa.Column("expires_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("ended_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("result", sa.String(), nullable=True),
        sa.Column("note", sa.String(), nullable=True),
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("secret_hash"),
    )
    op.create_index(op.f("ix_support_sessions_admin_id"), "support_sessions", ["admin_id"], unique=False)
    op.create_index(
        op.f("ix_support_sessions_created_at"), "support_sessions", ["created_at"], unique=False
    )
    op.create_index(
        op.f("ix_support_sessions_customer_id"), "support_sessions", ["customer_id"], unique=False
    )
    op.create_index(
        op.f("ix_support_sessions_expires_at"), "support_sessions", ["expires_at"], unique=False
    )
    op.create_table(
        "telegram_admin_links",
        sa.Column("admin_id", sa.UUID(), nullable=False),
        sa.Column("telegram_id", sa.BigInteger(), nullable=True),
        sa.Column("code_hash", sa.String(), nullable=True),
        sa.Column("expires_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("linked_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("preferences", postgresql.JSONB(astext_type=sa.Text()), nullable=False),
        sa.Column("search", sa.String(), nullable=True),
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(["admin_id"], ["users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("admin_id"),
        sa.UniqueConstraint("code_hash"),
        sa.UniqueConstraint("telegram_id"),
    )
    op.create_index(
        op.f("ix_telegram_admin_links_created_at"), "telegram_admin_links", ["created_at"], unique=False
    )
    op.create_table(
        "support_bot_buttons",
        sa.Column("link_id", sa.Uuid(), nullable=False),
        sa.Column("action", postgresql.JSONB(astext_type=sa.Text()), nullable=False),
        sa.Column("used", sa.Boolean(), nullable=False),
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(["link_id"], ["telegram_admin_links.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(
        op.f("ix_support_bot_buttons_created_at"), "support_bot_buttons", ["created_at"], unique=False
    )
    op.create_table(
        "refund_requests",
        sa.Column("number", sa.Integer(), sa.Identity(always=False, start=1001), nullable=False),
        sa.Column("payment_id", sa.UUID(), nullable=False),
        sa.Column("customer_id", sa.UUID(), nullable=True),
        sa.Column("assignee_id", sa.UUID(), nullable=True),
        sa.Column("source", sa.String(), nullable=False),
        sa.Column("full_name", sa.String(), nullable=False),
        sa.Column("reason", sa.String(), nullable=False),
        sa.Column("status", sa.String(), nullable=False),
        sa.Column("amount_kopecks", sa.Integer(), nullable=True),
        sa.Column("baseline", sa.Integer(), nullable=True),
        sa.Column("provider_refund_id", sa.String(), nullable=True),
        sa.Column("version", sa.Integer(), nullable=False),
        sa.Column("submitted_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("first_reply_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("next_check", sa.DateTime(timezone=True), nullable=True),
        sa.Column("overdue_sent", sa.Boolean(), nullable=False),
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(["assignee_id"], ["users.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["customer_id"], ["users.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(
            ["payment_id"],
            ["payments.id"],
        ),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("number"),
    )
    op.create_index("ix_refund_queue", "refund_requests", ["status", "submitted_at"], unique=False)
    op.create_index(
        op.f("ix_refund_requests_assignee_id"), "refund_requests", ["assignee_id"], unique=False
    )
    op.create_index(
        op.f("ix_refund_requests_created_at"), "refund_requests", ["created_at"], unique=False
    )
    op.create_index(
        op.f("ix_refund_requests_customer_id"), "refund_requests", ["customer_id"], unique=False
    )
    op.create_index(
        op.f("ix_refund_requests_next_check"), "refund_requests", ["next_check"], unique=False
    )
    op.create_index(
        op.f("ix_refund_requests_payment_id"), "refund_requests", ["payment_id"], unique=False
    )
    op.create_index(
        "uq_refund_open",
        "refund_requests",
        ["payment_id"],
        unique=True,
        postgresql_where=sa.text("status NOT IN ('completed','rejected')"),
    )
    op.create_table(
        "payment_refunds",
        sa.Column("provider", sa.String(), nullable=False),
        sa.Column("provider_id", sa.String(), nullable=False),
        sa.Column("payment_id", sa.UUID(), nullable=False),
        sa.Column("request_id", sa.Uuid(), nullable=True),
        sa.Column("amount_kopecks", sa.Integer(), nullable=False),
        sa.Column("currency", sa.String(), nullable=False),
        sa.Column("status", sa.String(), nullable=False),
        sa.Column("checked_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(
            ["payment_id"],
            ["payments.id"],
        ),
        sa.ForeignKeyConstraint(
            ["request_id"],
            ["refund_requests.id"],
        ),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("provider", "provider_id"),
    )
    op.create_index(
        op.f("ix_payment_refunds_created_at"), "payment_refunds", ["created_at"], unique=False
    )
    op.create_index(
        op.f("ix_payment_refunds_payment_id"), "payment_refunds", ["payment_id"], unique=False
    )
    op.create_table(
        "refund_events",
        sa.Column("request_id", sa.Uuid(), nullable=False),
        sa.Column("actor_id", sa.Uuid(), nullable=True),
        sa.Column("action", sa.String(), nullable=False),
        sa.Column("status", sa.String(), nullable=False),
        sa.Column("public", sa.Boolean(), nullable=False),
        sa.Column("message", sa.String(), nullable=False),
        sa.Column("amount_kopecks", sa.Integer(), nullable=True),
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(
            ["request_id"],
            ["refund_requests.id"],
        ),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(op.f("ix_refund_events_created_at"), "refund_events", ["created_at"], unique=False)
    op.create_index(op.f("ix_refund_events_request_id"), "refund_events", ["request_id"], unique=False)
    op.add_column(
        "payments",
        sa.Column("purchase_model", sa.String(length=12), server_default="unknown", nullable=False),
    )
    op.add_column("payments", sa.Column("payer_name", sa.String(length=255), nullable=True))
    op.add_column("payments", sa.Column("check_error", sa.String(length=100), nullable=True))
    op.add_column("payments", sa.Column("team_review_by", sa.UUID(), nullable=True))
    op.add_column("payments", sa.Column("team_review_note", sa.Text(), nullable=True))
    op.execute("""UPDATE payments SET purchase_model = CASE
        WHEN organization_id IS NOT NULL OR plan_code IN ('plus','pro','team_pack') THEN 'team'
        WHEN plan_code IN ('researcher','pack','addon') THEN 'personal'
        ELSE 'unknown' END""")
    op.create_index("ix_payments_paid_at", "payments", ["paid_at", "id"], unique=False)
    op.add_column("plan_requests", sa.Column("assignee_id", sa.UUID(), nullable=True))
    op.create_foreign_key(
        "fk_plan_requests_assignee",
        "plan_requests",
        "users",
        ["assignee_id"],
        ["id"],
        ondelete="SET NULL",
    )


def downgrade() -> None:
    op.drop_constraint("fk_plan_requests_assignee", "plan_requests", type_="foreignkey")
    op.drop_column("plan_requests", "assignee_id")
    op.drop_index("ix_payments_paid_at", table_name="payments")
    op.drop_column("payments", "team_review_note")
    op.drop_column("payments", "team_review_by")
    op.drop_column("payments", "check_error")
    op.drop_column("payments", "payer_name")
    op.drop_column("payments", "purchase_model")
    op.drop_index(op.f("ix_refund_events_request_id"), table_name="refund_events")
    op.drop_index(op.f("ix_refund_events_created_at"), table_name="refund_events")
    op.drop_table("refund_events")
    op.drop_index(op.f("ix_payment_refunds_payment_id"), table_name="payment_refunds")
    op.drop_index(op.f("ix_payment_refunds_created_at"), table_name="payment_refunds")
    op.drop_table("payment_refunds")
    op.drop_index(
        "uq_refund_open",
        table_name="refund_requests",
        postgresql_where=sa.text("status NOT IN ('completed','rejected')"),
    )
    op.drop_index(op.f("ix_refund_requests_payment_id"), table_name="refund_requests")
    op.drop_index(op.f("ix_refund_requests_next_check"), table_name="refund_requests")
    op.drop_index(op.f("ix_refund_requests_customer_id"), table_name="refund_requests")
    op.drop_index(op.f("ix_refund_requests_created_at"), table_name="refund_requests")
    op.drop_index(op.f("ix_refund_requests_assignee_id"), table_name="refund_requests")
    op.drop_index("ix_refund_queue", table_name="refund_requests")
    op.drop_table("refund_requests")
    op.drop_index(op.f("ix_support_bot_buttons_created_at"), table_name="support_bot_buttons")
    op.drop_table("support_bot_buttons")
    op.drop_index(op.f("ix_telegram_admin_links_created_at"), table_name="telegram_admin_links")
    op.drop_table("telegram_admin_links")
    op.drop_index(op.f("ix_support_sessions_expires_at"), table_name="support_sessions")
    op.drop_index(op.f("ix_support_sessions_customer_id"), table_name="support_sessions")
    op.drop_index(op.f("ix_support_sessions_created_at"), table_name="support_sessions")
    op.drop_index(op.f("ix_support_sessions_admin_id"), table_name="support_sessions")
    op.drop_table("support_sessions")
    op.drop_index(op.f("ix_support_commands_created_at"), table_name="support_commands")
    op.drop_table("support_commands")
    op.drop_table("support_bot_state")
    op.drop_index(op.f("ix_support_audit_object_id"), table_name="support_audit")
    op.drop_index(op.f("ix_support_audit_event"), table_name="support_audit")
    op.drop_index(op.f("ix_support_audit_customer_id"), table_name="support_audit")
    op.drop_index(op.f("ix_support_audit_created_at"), table_name="support_audit")
    op.drop_index(op.f("ix_support_audit_actor_id"), table_name="support_audit")
    op.drop_table("support_audit")
    op.drop_index(op.f("ix_notification_outbox_next_try"), table_name="notification_outbox")
    op.drop_index(op.f("ix_notification_outbox_created_at"), table_name="notification_outbox")
    op.drop_table("notification_outbox")
    # ### end Alembic commands ###
