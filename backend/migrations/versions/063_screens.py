"""Versioned screen studies and anonymous runs."""

from alembic import op

revision = "063_screens"
down_revision = "062_author_funnel"
branch_labels = None
depends_on = None


def upgrade():
    op.execute(
        "ALTER TABLE surveys ADD COLUMN kind varchar(12) NOT NULL DEFAULT 'survey' CHECK (kind IN ('survey','screens'))"
    )
    op.execute("""
        CREATE TABLE screen_studies (
            survey_id uuid PRIMARY KEY REFERENCES surveys ON DELETE CASCADE,
            draft jsonb NOT NULL, revision integer NOT NULL DEFAULT 1,
            current_version integer, stopped_at timestamptz,
            create_key uuid NOT NULL UNIQUE
        )
    """)
    op.execute("""
        CREATE TABLE screen_versions (
            id uuid PRIMARY KEY, survey_id uuid NOT NULL REFERENCES screen_studies ON DELETE CASCADE,
            number integer NOT NULL, source_revision integer NOT NULL, snapshot jsonb NOT NULL,
            published_at timestamptz NOT NULL DEFAULT now(), published_by uuid NOT NULL,
            UNIQUE (survey_id, number), UNIQUE(survey_id, source_revision)
        )
    """)
    op.execute("""
        CREATE TABLE screen_assets (
            id uuid PRIMARY KEY, survey_id uuid NOT NULL REFERENCES screen_studies ON DELETE CASCADE,
            object_key text NOT NULL UNIQUE, mime text NOT NULL, byte_size integer NOT NULL,
            width integer NOT NULL, height integer NOT NULL, created_at timestamptz NOT NULL DEFAULT now(),
            UNIQUE(survey_id, id)
        )
    """)
    op.execute("""
        CREATE TABLE screen_version_assets (
            version_id uuid REFERENCES screen_versions ON DELETE CASCADE,
            step_id text, variant text, asset_id uuid NOT NULL REFERENCES screen_assets,
            PRIMARY KEY(version_id, step_id, variant)
        )
    """)
    op.execute("""
        CREATE TABLE screen_runs (
            id uuid PRIMARY KEY, version_id uuid NOT NULL REFERENCES screen_versions ON DELETE CASCADE,
            credential_hash text UNIQUE NOT NULL, device text NOT NULL CHECK (device IN ('mobile','desktop')),
            state text DEFAULT 'active' NOT NULL CHECK(state IN ('active','completed','interrupted')),
            step_index integer DEFAULT 0 NOT NULL, last_seq integer DEFAULT 0 NOT NULL,
            started_at timestamptz NOT NULL DEFAULT now(), last_seen_at timestamptz NOT NULL DEFAULT now(),
            finished_at timestamptz, deadline_at timestamptz, end_reason text, locked boolean DEFAULT false NOT NULL
        )
    """)
    op.execute(
        "CREATE INDEX screen_run_filter ON screen_runs(version_id,device,state,started_at,id)"
    )
    op.execute(
        "CREATE INDEX screen_run_expiry ON screen_runs(deadline_at,last_seen_at) WHERE state='active'"
    )
    op.execute("""
        CREATE TABLE screen_views (
            id uuid PRIMARY KEY, run_id uuid NOT NULL REFERENCES screen_runs ON DELETE CASCADE,
            step_id text NOT NULL, asset_id uuid NOT NULL REFERENCES screen_assets,
            shown_at timestamptz NOT NULL DEFAULT now(), duration_ms integer, outcome text,
            visible_marks integer[] NOT NULL DEFAULT '{}', max_depth double precision DEFAULT 0 NOT NULL,
            UNIQUE(run_id,step_id)
        )
    """)
    op.execute(
        "CREATE INDEX screen_view_filter ON screen_views(step_id,asset_id,run_id)"
    )
    op.execute("""
        CREATE TABLE screen_events (
            run_id uuid REFERENCES screen_runs ON DELETE CASCADE, view_id uuid NOT NULL REFERENCES screen_views ON DELETE CASCADE,
            seq integer, event_id uuid NOT NULL, type text NOT NULL, elapsed_ms integer NOT NULL,
            payload jsonb NOT NULL, PRIMARY KEY(run_id,seq), UNIQUE(run_id,event_id)
        )
    """)
    op.execute("CREATE INDEX screen_event_filter ON screen_events(view_id,type,seq)")
    op.execute("""
        CREATE TABLE screen_answers (
            id uuid PRIMARY KEY, run_id uuid NOT NULL REFERENCES screen_runs ON DELETE CASCADE,
            step_id text NOT NULL, question_id text NOT NULL, value jsonb NOT NULL,
            saved_at timestamptz NOT NULL DEFAULT now(), UNIQUE(run_id,question_id)
        )
    """)
    op.execute("""
        CREATE TABLE screen_evaluations (
            answer_id uuid REFERENCES screen_answers ON DELETE CASCADE, criterion_id text,
            ai_value text, manual_value text, edited_by uuid, edited_at timestamptz,
            revision integer DEFAULT 1 NOT NULL, PRIMARY KEY(answer_id,criterion_id)
        )
    """)
    op.execute("""
        CREATE TABLE screen_analyses (
            id uuid PRIMARY KEY, version_id uuid NOT NULL REFERENCES screen_versions ON DELETE CASCADE,
            kind text NOT NULL, request_key uuid NOT NULL UNIQUE, input_revision text NOT NULL,
            state text NOT NULL, result jsonb, created_by uuid NOT NULL, created_at timestamptz NOT NULL DEFAULT now()
        )
    """)
    op.execute(
        "CREATE UNIQUE INDEX screen_analysis_running ON screen_analyses(version_id,kind) WHERE state='running'"
    )
    op.execute(
        "CREATE INDEX screen_analysis_history ON screen_analyses(version_id,kind,created_at)"
    )


def downgrade():
    op.execute("""
        DO $$ BEGIN
            IF EXISTS (SELECT 1 FROM surveys WHERE kind='screens') THEN
                RAISE EXCEPTION 'Cannot remove schema while screen studies exist';
            END IF;
        END $$;
    """)
    op.execute(
        "DROP TABLE screen_analyses, screen_evaluations, screen_answers, screen_events, screen_views, screen_runs, screen_version_assets, screen_assets, screen_versions, screen_studies"
    )
    op.execute("ALTER TABLE surveys DROP COLUMN kind")
