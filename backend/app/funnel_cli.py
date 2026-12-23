"""Offline reconciliation and aggregate CSVs. No calls to Yandex."""
import argparse
import asyncio
import csv
from datetime import datetime
import sys
import uuid

from sqlalchemy import text

from app.core.config import settings
from app.core.database import async_session_factory
from app.repositories.survey_repository import WELCOME_PROJECT_NAME, WELCOME_SURVEY_NAME
from app.services.metrika_export import candidates, csv_file

# Timestamps from surviving objects are evidence, not proof of the first event.
BACKFILL = [
    """INSERT INTO analytics_authors(user_id,legacy)
       SELECT id,true FROM users WHERE password_hash<>'!pending-activation' ON CONFLICT DO NOTHING""",
    """INSERT INTO analytics_events(user_id,stage,occurred_at,origin)
       SELECT u.id,4,u.created_at,'history' FROM users u JOIN analytics_authors a ON a.user_id=u.id
       WHERE a.legacy ON CONFLICT DO NOTHING""",
    """CREATE TEMP TABLE surviving_forms ON COMMIT DROP AS
       SELECT s.* FROM surveys s JOIN survey_projects p ON p.id=s.project_id
       JOIN analytics_authors a ON a.user_id=s.created_by_user_id
       WHERE a.legacy AND NOT s.is_welcome AND NOT (s.name=:sample AND p.name=:project)
       AND (jsonb_path_exists(s.pages, '$[*].fields[*] ? (@.type != "textBlock" && @.type != "group")')
            OR jsonb_path_exists(s.pages, '$.**.children[*] ? (@.type != "textBlock" && @.type != "group")'))""",
    """INSERT INTO analytics_events(user_id,stage,occurred_at,survey_id,method,origin)
       SELECT DISTINCT ON (s.created_by_user_id) s.created_by_user_id,5,s.created_at,s.id,
         CASE WHEN d.id IS NOT NULL THEN 'demo' ELSE coalesce(s.creation_method,'unknown') END,'uncertain'
       FROM surviving_forms s LEFT JOIN landing_demo_drafts d ON d.survey_id=s.id
       ORDER BY s.created_by_user_id,s.created_at,s.id ON CONFLICT DO NOTHING""",
    """INSERT INTO analytics_events(user_id,stage,occurred_at,origin)
       SELECT u.id,6,u.first_survey_published_at,'uncertain' FROM users u
       JOIN analytics_authors a ON a.user_id=u.id WHERE a.legacy AND
       (u.first_survey_published_at IS NOT NULL OR EXISTS(
         SELECT FROM surviving_forms s WHERE s.created_by_user_id=u.id AND s.status IN ('open','closed')))
       ON CONFLICT DO NOTHING""",
    """INSERT INTO analytics_events(user_id,stage,occurred_at,survey_id,origin)
       SELECT DISTINCT ON (s.created_by_user_id) s.created_by_user_id,7,r.submitted_at,s.id,'uncertain'
       FROM surviving_forms s JOIN survey_responses r ON r.survey_id=s.id
       WHERE coalesce(r.respondent_meta->>'demo','false')<>'true'
       ORDER BY s.created_by_user_id,r.submitted_at,r.id ON CONFLICT DO NOTHING""",
    """INSERT INTO analytics_events(user_id,stage,occurred_at,payment_id,purchase_type,plan_code,
                                    term,amount_kopecks,currency,origin)
       SELECT DISTINCT ON (p.user_id) p.user_id,8,p.paid_at,p.id,
       CASE WHEN p.term='one_off' THEN 'package' ELSE 'subscription' END,
       p.plan_code,p.term,p.amount_kopecks,p.currency,'history'
       FROM payments p JOIN analytics_authors a ON a.user_id=p.user_id
       WHERE a.legacy AND p.paid_at IS NOT NULL AND p.amount_kopecks>0 AND NOT p.is_test
       AND NOT p.analytics_excluded AND p.term IN ('one_off','month','year')
       ORDER BY p.user_id,p.paid_at,p.id ON CONFLICT DO NOTHING""",
]

BASE = """
WITH funnel AS (
  SELECT a.user_id, a.touch, r.occurred_at AS registered, c.occurred_at AS created,
         CASE WHEN c.user_id IS NULL THEN 'no_survey' ELSE c.method END AS method,
         p.occurred_at AS published, f.occurred_at AS responded, b.occurred_at AS paid,
         a.first_form_published_at, a.first_form_response_at
  FROM analytics_authors a JOIN users u ON u.id=a.user_id
  JOIN analytics_events r ON r.user_id=u.id AND r.stage=4 AND NOT r.excluded
  LEFT JOIN analytics_events c ON c.user_id=u.id AND c.stage=5 AND NOT c.excluded
  LEFT JOIN analytics_events p ON p.user_id=u.id AND p.stage=6 AND NOT p.excluded
  LEFT JOIN analytics_events f ON f.user_id=u.id AND f.stage=7 AND NOT f.excluded
  LEFT JOIN analytics_events b ON b.user_id=u.id AND b.stage=8 AND NOT b.excluded
  WHERE NOT a.legacy AND NOT u.is_internal
)
"""
REPORTS = {
    "funnel": BASE + """
      SELECT date_trunc('week',registered AT TIME ZONE 'UTC') AS signup_week_utc,method,
      count(*) AS registrations,count(created) AS surveys,count(published) AS publications,
      count(responded) AS responses,count(paid) AS payments,
      count(first_form_published_at) AS first_form_published,count(first_form_response_at) AS first_form_answered,
      count(*) FILTER (WHERE mature) AS mature_7d,
      avg((coalesce(published BETWEEN created AND created+interval '168 hours',false))::int)
        FILTER (WHERE mature) AS published_share_7d,
      avg((coalesce(responded BETWEEN created AND created+interval '168 hours',false))::int)
        FILTER (WHERE mature) AS response_share_7d,
      count(*) FILTER (WHERE method='unknown')::numeric /
        nullif(sum(count(created)) OVER (PARTITION BY date_trunc('week',registered AT TIME ZONE 'UTC')),0)
        AS unknown_method_share_of_week
      FROM (SELECT *,created<=now()-interval '168 hours' AS mature FROM funnel) cohort
      GROUP BY 1,2 ORDER BY 1,2""",
    "channels": BASE + """
      SELECT coalesce(touch->>'source','unknown') AS source,touch->'tags'->>'utm_medium' AS medium,
      touch->'tags'->>'utm_campaign' AS campaign,touch->>'entry' AS entry,
      count(*) AS registrations,count(responded) AS activated,count(paid) AS payers,
      count(paid)::numeric/count(*) AS payer_share FROM funnel GROUP BY 1,2,3,4 ORDER BY 1,2,3,4""",
    "delivery": """
      SELECT stage,origin,CASE WHEN u.is_internal OR e.excluded OR EXISTS (SELECT FROM analytics_events r
       WHERE r.user_id=e.user_id AND r.stage=4 AND r.excluded) THEN 'excluded'
       WHEN a.client_id IS NULL THEN 'no_client_id' ELSE coalesce(b.status,'unbatched') END AS delivery,
       b.upload_id, b.remote_status, params.status AS visitor_params, b.id AS batch_id,
       params.id AS params_batch, params.upload_id AS params_upload_id, count(*) AS events
      FROM analytics_events e JOIN users u ON u.id=e.user_id JOIN analytics_authors a USING(user_id)
      LEFT JOIN analytics_batches b ON e.batch_id=b.id LEFT JOIN analytics_batches params ON e.params_batch_id=params.id
      GROUP BY 1,2,3,4,5,6,7,8,9 ORDER BY 1,2,3""",
    "history": """
      SELECT stage,coalesce(e.origin,'missing') AS evidence,coalesce(method,'unknown') AS method,count(*) AS accounts
      FROM analytics_authors a CROSS JOIN generate_series(4,8) g(stage)
      LEFT JOIN analytics_events e USING(user_id,stage) JOIN users u ON u.id=a.user_id
      WHERE a.legacy AND NOT u.is_internal GROUP BY 1,2,3 ORDER BY 1,2,3""",
}


async def reconcile(session):
    for sql in BACKFILL:
        await session.execute(text(sql), {"sample": WELCOME_SURVEY_NAME, "project": WELCOME_PROJECT_NAME})


async def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("command", choices=[*REPORTS, "backfill", "internal", "preview"])
    parser.add_argument("--apply", action="store_true", help="Commit internal/backfill changes")
    parser.add_argument("--user", type=uuid.UUID, action="append", default=[])
    args = parser.parse_args()
    async with async_session_factory() as session:
        if args.command == "internal":
            result = await session.execute(text("""
                UPDATE users SET is_internal=true WHERE NOT is_internal AND
                (id=ANY(CAST(:ids AS uuid[])) OR lower(email)=ANY(CAST(:emails AS text[])))
            """), {"ids": args.user, "emails": [x.casefold() for x in settings.METRIKA_INTERNAL_EMAILS]})
            print("Accounts marked:", result.rowcount)
        elif args.command == "preview":
            for kind in ("offline_conversions", "user_params"):
                rows = await candidates(session, kind, datetime.fromisoformat("1970-01-01T00:00:00+00:00"))
                print(kind, len(rows), "rows,", len(csv_file(kind, rows)), "bytes, no network")
            return
        else:
            if args.command == "backfill":
                await reconcile(session)
            result = await session.execute(text(REPORTS.get(args.command, REPORTS["history"])))
            writer = csv.writer(sys.stdout, lineterminator="\n")
            writer.writerow(result.keys())
            for row in result:
                writer.writerow("'" + x if isinstance(x,str) and x.startswith(("=", "+","-","@")) else x for x in row)
        if args.command in {"backfill", "internal"}:
            if args.apply:
                await session.commit()
            else:
                print("Dry run, rolling back", file=sys.stderr)


if __name__ == "__main__":
    asyncio.run(main())
