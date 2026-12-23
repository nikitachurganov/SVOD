"""Track the first self-publication for accounts created by the new application."""
from alembic import op
import sqlalchemy as sa

revision = "061_first_publication"
down_revision = "060_support"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("users", sa.Column("publication_tracking_enabled", sa.Boolean(), nullable=False, server_default=sa.false()))
    op.add_column("users", sa.Column("first_survey_published_at", sa.DateTime(timezone=True)))
    op.add_column("surveys", sa.Column("is_welcome", sa.Boolean(), nullable=False, server_default=sa.false()))


def downgrade() -> None:
    op.drop_column("surveys", "is_welcome")
    op.drop_column("users", "first_survey_published_at")
    op.drop_column("users", "publication_tracking_enabled")
