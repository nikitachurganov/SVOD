"""users.avatar_color: the colour a person chose for the letter avatar

A key of the folder palette (see FOLDER_COLORS in app.schemas.survey). None means no choice: the
avatar is drawn in the default colour.

Revision ID: 054_user_avatar_color
Revises: 053_respondent_key
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "054_user_avatar_color"
down_revision: Union[str, None] = "053_respondent_key"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column("users", sa.Column("avatar_color", sa.String(length=16), nullable=True))


def downgrade() -> None:
    op.drop_column("users", "avatar_color")
