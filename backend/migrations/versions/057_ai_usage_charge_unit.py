"""Record the unit of AI usage charges.

Revision ID: 057_ai_usage_charge_unit
Revises: 056_mcp
"""

import sqlalchemy as sa
from alembic import op

revision = "057_ai_usage_charge_unit"
down_revision = "056_mcp"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("ai_usage_log", sa.Column("charge_unit", sa.String(16), nullable=True))


def downgrade() -> None:
    op.drop_column("ai_usage_log", "charge_unit")
