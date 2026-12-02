"""Drop the requests module: requests, forms, stages, tasks, contractors, public request links, Telegram

The service keeps only surveys. Everything of the requests platform is removed without a copy:
the notifications about requests and stages go with it. Take a backup before upgrading if any of it
is still needed.

Revision ID: 052_drop_requests_module
Revises: 051_team_billing
"""

from typing import Sequence, Union

from alembic import op


revision: str = "052_drop_requests_module"
down_revision: Union[str, None] = "051_team_billing"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

# Children before parents; CASCADE takes care of any constraint left out of this order
_TABLES = (
    "telegram_messages",
    "telegram_chats",
    "telegram_request_suggestions",
    "telegram_link_tokens",
    "telegram_accounts",
    "ai_jobs",
    "form_files",
    "performer_selection_analytics",
    "request_ai_stage_plans",
    "request_execution_events",
    "request_history_events",
    "request_stage_handoffs",
    "request_stage_specifications",
    "request_stage_artifacts",
    "request_tasks",
    "request_stages",
    "requests",
    "external_contractors",
    "forms",
    "public_request_links",
)


def upgrade() -> None:
    op.execute("DELETE FROM notifications WHERE request_id IS NOT NULL OR stage_id IS NOT NULL")
    op.execute("ALTER TABLE notifications DROP COLUMN IF EXISTS stage_id")
    op.execute("ALTER TABLE notifications DROP COLUMN IF EXISTS request_id")
    op.execute("ALTER TABLE notifications DROP COLUMN IF EXISTS telegram_sent_at")
    for table in _TABLES:
        op.execute(f"DROP TABLE IF EXISTS {table} CASCADE")


def downgrade() -> None:
    raise NotImplementedError("The requests module was removed without a copy; restore it from a backup")
