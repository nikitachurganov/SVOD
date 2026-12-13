"""Keep monthly quota windows for annual team subscriptions."""

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects.postgresql import JSONB

revision = "058_team_quota_schedule"
down_revision = "057_ai_usage_charge_unit"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("team_billing", sa.Column("quota_schedule", JSONB(), nullable=True))


def downgrade() -> None:
    op.drop_column("team_billing", "quota_schedule")
