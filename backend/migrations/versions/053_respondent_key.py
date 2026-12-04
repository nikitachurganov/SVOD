"""survey_responses.respondent_key: an anonymous key of the browser that sent the response

The key is a keyed hash of a random cookie of the respondent's browser (see app.services.respondent_key).
It carries no name, e-mail or address; it only tells that two responses came from the same browser, so
the administrator can see repeats and how many different people answered. Responses that came before
this migration, and those of people who refuse tracking, have no key.

Revision ID: 053_respondent_key
Revises: 052_drop_requests_module
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "053_respondent_key"
down_revision: Union[str, None] = "052_drop_requests_module"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column("survey_responses", sa.Column("respondent_key", sa.String(length=64), nullable=True))
    op.create_index("ix_survey_responses_respondent_key", "survey_responses", ["respondent_key"])


def downgrade() -> None:
    op.drop_index("ix_survey_responses_respondent_key", table_name="survey_responses")
    op.drop_column("survey_responses", "respondent_key")
