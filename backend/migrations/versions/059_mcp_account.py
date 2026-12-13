"""Distinguish account consent from a single membership or a declined ticket."""

import sqlalchemy as sa
from alembic import op

revision = "059_mcp_account"
down_revision = "058_team_quota_schedule"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("mcp_grants", sa.Column("all_teams", sa.Boolean(), nullable=False, server_default=sa.false()))
    op.create_check_constraint("ck_mcp_grants_scope", "mcp_grants", "NOT all_teams OR organization_id IS NULL")


def downgrade() -> None:
    op.drop_constraint("ck_mcp_grants_scope", "mcp_grants", type_="check")
    op.drop_column("mcp_grants", "all_teams")
