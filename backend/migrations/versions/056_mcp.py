"""MCP connections and external survey analysis.

Revision ID: 056_mcp
Revises: 055_user_logins
"""

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision = "056_mcp"
down_revision = "055_user_logins"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "mcp_grants",
        sa.Column("id", postgresql.UUID(), primary_key=True),
        sa.Column("user_id", postgresql.UUID(), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("organization_id", postgresql.UUID(), sa.ForeignKey("organizations.id", ondelete="CASCADE")),
        sa.Column("client_digest", sa.String(64), nullable=False),
        sa.Column("client_name", sa.String(100), nullable=False),
        sa.Column("resource", sa.String(500), nullable=False),
        sa.Column("allow_write", sa.Boolean(), nullable=False),
        sa.Column("scope", sa.String(100), nullable=False),
        sa.Column("redirect_uri", sa.Text()),
        sa.Column("challenge", sa.String(43)),
        sa.Column("code_digest", sa.String(64), unique=True),
        sa.Column("access_digest", sa.String(64), unique=True),
        sa.Column("refresh_digest", sa.String(64), unique=True),
        sa.Column("access_expires_at", sa.DateTime(timezone=True)),
        sa.Column("expires_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(
            ["organization_id", "user_id"],
            ["organization_members.organization_id", "organization_members.user_id"],
            ondelete="CASCADE",
            name="fk_mcp_grants_membership",
        ),
    )
    for column in ("user_id", "organization_id", "expires_at"):
        op.create_index(f"ix_mcp_grants_{column}", "mcp_grants", [column])
    op.create_table(
        "survey_external_analyses",
        sa.Column("id", postgresql.UUID(), primary_key=True),
        sa.Column("survey_id", postgresql.UUID(), sa.ForeignKey("surveys.id", ondelete="CASCADE"), nullable=False),
        sa.Column("author_id", postgresql.UUID(), sa.ForeignKey("users.id", ondelete="SET NULL")),
        sa.Column("title", sa.String(200), nullable=False),
        sa.Column("body", sa.Text(), nullable=False),
        sa.Column("client_name", sa.String(100), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_survey_external_analyses_survey_created", "survey_external_analyses", ["survey_id", "created_at", "id"])
    op.create_index("ix_survey_external_analyses_author_id", "survey_external_analyses", ["author_id"])


def downgrade() -> None:
    op.drop_table("survey_external_analyses")
    op.drop_table("mcp_grants")
