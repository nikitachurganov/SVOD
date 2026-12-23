"""Durable first-touch, author milestones and independent delivery receipts."""
from alembic import op

revision = "062_author_funnel"
down_revision = "061_first_publication"
branch_labels = None
depends_on = None


def upgrade():
    op.execute("ALTER TABLE users ADD COLUMN is_internal boolean NOT NULL DEFAULT false")
    op.execute("ALTER TABLE surveys ADD COLUMN creation_method varchar(16)")
    op.execute("ALTER TABLE payments ADD COLUMN analytics_excluded boolean NOT NULL DEFAULT false")
    op.execute("""
        CREATE TABLE analytics_transitions (
            key_hash text PRIMARY KEY, touch jsonb NOT NULL,
            created_at timestamptz NOT NULL DEFAULT now()
        )
    """)
    op.execute("CREATE INDEX analytics_transition_age ON analytics_transitions(created_at)")
    op.execute("""
        CREATE TABLE analytics_authors (
            user_id uuid PRIMARY KEY REFERENCES users ON DELETE CASCADE,
            client_id text, touch jsonb NOT NULL DEFAULT '{}',
            legacy boolean NOT NULL DEFAULT false,
            first_form_published_at timestamptz, first_form_response_at timestamptz
        )
    """)
    op.execute("CREATE INDEX analytics_client ON analytics_authors(client_id)")
    op.execute("""
        CREATE TABLE analytics_batches (
            id uuid PRIMARY KEY, kind text NOT NULL, created_at timestamptz NOT NULL DEFAULT now(),
            counter_id bigint NOT NULL, upload_id text, status text NOT NULL DEFAULT 'sending',
            remote_status text, updated_at timestamptz NOT NULL DEFAULT now()
        )
    """)
    op.execute("""
        CREATE TABLE analytics_events (
            user_id uuid NOT NULL REFERENCES analytics_authors ON DELETE CASCADE,
            stage smallint NOT NULL CHECK (stage BETWEEN 4 AND 8),
            occurred_at timestamptz, survey_id uuid, method text,
            payment_id uuid, purchase_type text, plan_code text, term text,
            amount_kopecks bigint, currency text,
            origin text NOT NULL DEFAULT 'live', excluded boolean NOT NULL DEFAULT false,
            batch_id uuid REFERENCES analytics_batches,
            params_batch_id uuid REFERENCES analytics_batches,
            PRIMARY KEY (user_id, stage)
        )
    """)
    op.execute("CREATE INDEX analytics_queue ON analytics_events(occurred_at) WHERE batch_id IS NULL AND origin='live'")
    # All pre-existing active accounts are outside the verified cohort until reconciliation.
    op.execute("""
        INSERT INTO analytics_authors(user_id, legacy)
        SELECT id, true FROM users WHERE password_hash <> '!pending-activation'
    """)


def downgrade():
    op.execute("DROP TABLE analytics_events, analytics_batches, analytics_authors, analytics_transitions")
    op.execute("ALTER TABLE payments DROP COLUMN analytics_excluded")
    op.execute("ALTER TABLE surveys DROP COLUMN creation_method")
    op.execute("ALTER TABLE users DROP COLUMN is_internal")
