"""user_logins: one row for every sign-in

``users.last_login_at`` keeps only the latest one, so it cannot show how sign-ins change over time.
The journal starts empty with this migration: earlier sign-ins are not known.

Revision ID: 055_user_logins
Revises: 054_user_avatar_color
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql


revision: str = "055_user_logins"
down_revision: Union[str, None] = "054_user_avatar_color"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "user_logins",
        sa.Column("id", sa.BigInteger(), sa.Identity(), primary_key=True),
        sa.Column(
            "user_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("users.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("logged_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
    )
    op.create_index("ix_user_logins_logged_at", "user_logins", ["logged_at"])
    op.create_index("ix_user_logins_user_id", "user_logins", ["user_id"])


def downgrade() -> None:
    op.drop_table("user_logins")
