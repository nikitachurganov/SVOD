"""Only a holder of the per-tab run secret can move its cursor forward."""

import hashlib
import json
from datetime import UTC, datetime, timedelta
from uuid import UUID, uuid4

from fastapi import HTTPException

from app.services import billing_guard, storage_service, survey_answers
from app.services.screen_studies import one, query, rows, study


def asset_for(step, device, scale):
    variants = step["assets"]
    if device in variants:
        return variants[device]
    if variants and scale:
        return next(iter(variants.values()))
    raise HTTPException(422, "unsupported_device")


def public_step(step, *, ended=False):
    # Never reveal recall questions or scoring criteria during a timed/click task.
    fields = [
        {k: v for k, v in f.items() if k not in ("criteria", "metric")}
        for f in step.get("fields", [])
    ]
    if step["type"] == "questions" or ended:
        return {"id": step["id"], "type": "questions", "fields": fields}
    result = {k: v for k, v in step.items() if k not in ("assets", "fields")}
    if step["end"]["mode"] == "manual" and fields:
        result["fields"] = fields
    return result


async def publication(db, token, device, lock=False):
    item = await study(db, None, token=token, lock=lock)
    if item.status != "open":
        raise HTTPException(
            410 if item.status == "closed" else 404, "collection_closed"
        )
    v = await one(
        db,
        """SELECT v.* FROM screen_versions v JOIN screen_studies s
        ON s.survey_id=v.survey_id AND s.current_version=v.number WHERE v.survey_id=:s""",
        s=item.id,
    )
    if not v:
        raise HTTPException(404, "study_not_found")
    if device not in v.snapshot["devices"]:
        raise HTTPException(422, "unsupported_device")
    for step in v.snapshot["steps"]:
        if step["type"] == "material":
            asset_for(step, device, v.snapshot["scale"])
    return v


def digest(secret):
    if not 32 <= len(secret) <= 128:
        raise HTTPException(403, "invalid_session")
    return hashlib.sha256(secret.encode()).hexdigest()


async def start(db, token, body, secret):
    # The random secret is both a retry key and a bearer credential, never part of a URL.
    key = digest(secret)
    await query(db, "SELECT pg_advisory_xact_lock(hashtext(:key))", key=key)
    old = await one(
        db,
        """SELECT r.id,s.public_token FROM screen_runs r JOIN screen_versions v ON v.id=r.version_id
        JOIN surveys s ON s.id=v.survey_id WHERE r.credential_hash=:key""",
        key=key,
    )
    if old:
        if old.public_token != token:
            raise HTTPException(409, "key_conflict")
        return await read(db, old.id, secret)
    v = await publication(db, token, body.device, lock=True)
    if v.number != body.version:
        raise HTTPException(409, "version_changed")
    rid = uuid4()
    await query(
        db,
        """INSERT INTO screen_runs(id,version_id,credential_hash,device)
        VALUES(:r,:v,:key,:d)""",
        r=rid,
        v=v.id,
        key=key,
        d=body.device,
    )
    return await read(db, rid, secret)


async def load(db, rid, secret):
    run = await one(
        db,
        """SELECT r.*, v.snapshot, v.number, v.survey_id, s.status
        FROM screen_runs r JOIN screen_versions v ON v.id=r.version_id JOIN surveys s ON s.id=v.survey_id
        WHERE r.id=:r AND r.credential_hash=:key FOR UPDATE OF r""",
        r=rid,
        key=digest(secret),
    )
    if not run:
        raise HTTPException(404, "unknown_run")
    now = datetime.now(UTC)
    if run.state == "active":
        stopped = (run.deadline_at and now >= run.deadline_at) or (
            run.status != "open" and not run.deadline_at
        )
        if stopped or (
            not run.deadline_at and now - run.last_seen_at >= timedelta(minutes=30)
        ):
            await interrupt(db, rid, "stopped" if stopped else "inactive")
            raise HTTPException(410, "run_expired")
    if run.state == "interrupted":
        raise HTTPException(410, "run_expired")
    return run


async def interrupt(db, rid, reason):
    await query(
        db,
        """UPDATE screen_runs SET state='interrupted',end_reason=:why,finished_at=now()
        WHERE id=:r AND state='active'""",
        r=rid,
        why=reason,
    )
    await db.commit()


async def state(db, run):
    steps = run.snapshot["steps"]
    result = {
        "id": run.id,
        "version": run.number,
        "index": run.step_index,
        "total": len(steps),
        "seq": run.last_seq,
        "completed": run.state == "completed",
        "step": None,
        "deadline": run.deadline_at,
    }
    if not result["completed"] and run.step_index < len(steps):
        step = steps[run.step_index]
        if step["type"] == "material":
            view = await one(
                db,
                "SELECT outcome FROM screen_views WHERE run_id=:r AND step_id=:s",
                r=run.id,
                s=step["id"],
            )
            result["step"] = public_step(step, ended=bool(view and view.outcome))
            if result["step"]["type"] == "material":
                aid = asset_for(step, run.device, run.snapshot["scale"])
                asset = await one(
                    db, "SELECT object_key FROM screen_assets WHERE id=:id", id=UUID(aid)
                )
                result["step"]["url"] = await storage_service.create_download_url(
                    asset.object_key
                )
                result["shown"] = bool(view)
        else:
            result["step"] = public_step(step)
    await db.commit()
    return result


async def read(db, rid, secret):
    return await state(db, await load(db, rid, secret))


async def advance(db, run, secret, *, move=True, seq=None):
    idx = run.step_index + int(move)
    done = idx == len(run.snapshot["steps"])
    locked = False
    if done:
        item = await study(db, run.survey_id)
        locked = await billing_guard.register_response(db, item)
    await query(
        db,
        """UPDATE screen_runs SET step_index=:i,last_seq=:seq,last_seen_at=now(),
        state=:state,locked=:locked,finished_at=CASE WHEN :done THEN now() END WHERE id=:r""",
        r=run.id,
        i=idx,
        seq=seq if seq is not None else run.last_seq,
        locked=locked,
        state="completed" if done else "active",
        done=done,
    )
    return await read(db, run.id, secret)


def outcome(step, event):
    mode = step["end"]["mode"]
    limit = step["end"]["timeoutMs"] if mode != "manual" else None
    if event.type == "tap":
        if (
            event.x is None
            or event.y is None
            or (mode != "first_click" and not step["maps"]["clicks"])
        ):
            raise HTTPException(422, "invalid_tap")
        if limit and event.elapsedMs >= limit:
            raise HTTPException(422, "late_tap")
        return "click" if mode == "first_click" else None
    if event.type == "end":
        if event.reason == "timeout" and limit and event.elapsedMs >= limit:
            return "timeout"
        if event.reason == "manual" and mode == "manual":
            return "manual"
        if (
            event.reason == "not_found"
            and mode == "first_click"
            and step["end"]["allowNotFound"]
            and (not limit or event.elapsedMs < limit)
        ):
            return "not_found"
        raise HTTPException(422, "invalid_end")
    if event.type == "scroll" and not step["maps"]["scroll"]:
        raise HTTPException(422, "scroll_disabled")
    return None


async def events(db, rid, secret, payload):
    run = await load(db, rid, secret)
    seq = run.last_seq
    step = next(
        (
            s
            for s in run.snapshot["steps"]
            if s["id"] == payload.stepId and s["type"] == "material"
        ),
        None,
    )
    if not step:
        raise HTTPException(422, "unknown_step")
    inline = bool(step.get("fields")) and step["end"]["mode"] == "manual"
    final = payload.events[-1]
    if (payload.answers is not None) != (inline and final.type == "end"):
        raise HTTPException(422, "unexpected_answers")
    cleaned = validate(step, payload.answers) if payload.answers is not None else None
    view = await one(
        db,
        """SELECT id, duration_ms, outcome FROM screen_views
        WHERE run_id=:r AND step_id=:s""",
        r=rid,
        s=payload.stepId,
    )
    vid = view.id if view else None
    elapsed = view.duration_ms if view else 0
    ended = view.outcome if view else None
    for event in payload.events:
        data = event.model_dump(mode="json")
        if event.seq <= seq:
            old = await one(
                db,
                "SELECT payload,view_id FROM screen_events WHERE run_id=:r AND seq=:seq",
                r=rid,
                seq=event.seq,
            )
            if not old or old.view_id != vid or old.payload != data:
                raise HTTPException(409, "event_conflict")
            continue
        if (
            ended
            or run.state != "active"
            or run.snapshot["steps"][run.step_index] != step
            or event.seq != seq + 1
            or event.elapsedMs < elapsed
        ):
            raise HTTPException(409, {"code": "out_of_order", "expected_seq": seq + 1})
        if (event.type == "shown") != (vid is None):
            raise HTTPException(409, "show_once")
        if not vid:
            vid = uuid4()
            aid = asset_for(step, run.device, run.snapshot["scale"])
            await query(
                db,
                """INSERT INTO screen_views(id,run_id,step_id,asset_id)
                VALUES(:v,:r,:s,:a)""",
                v=vid,
                r=rid,
                s=step["id"],
                a=UUID(aid),
            )
        ended = outcome(step, event)
        seq, elapsed = event.seq, event.elapsedMs
        added = await one(
            db,
            """INSERT INTO screen_events(run_id,view_id,seq,event_id,type,elapsed_ms,payload)
            VALUES(:r,:v,:seq,:id,:t,:ms,CAST(:p AS jsonb)) ON CONFLICT DO NOTHING RETURNING seq""",
            r=rid,
            v=vid,
            seq=seq,
            id=event.id,
            t=event.type,
            ms=elapsed,
            p=json.dumps(data),
        )
        if not added:
            raise HTTPException(409, "event_conflict")
        await query(
            db,
            """UPDATE screen_views SET duration_ms=:ms,outcome=:outcome,
            max_depth=greatest(max_depth,:depth),
            visible_marks=ARRAY(SELECT DISTINCT unnest(visible_marks || CAST(:marks AS integer[])))
            WHERE id=:v""",
            v=vid,
            ms=elapsed,
            outcome=ended,
            depth=event.maxDepth if event.type == "scroll" else 0,
            marks=event.marks if event.type == "scroll" else [],
        )
    if cleaned is not None:
        await store_answers(db, rid, step["id"], cleaned, retry=seq == run.last_seq)
    if seq == run.last_seq:
        return await state(db, run)
    # Timed/click pages keep the same cursor until their questions are answered.
    move = bool(ended) and (not step.get("fields") or inline)
    return await advance(db, run, secret, move=move, seq=seq)


def validate(step, values):
    fields = {f["id"]: f for f in step["fields"]}
    if values.keys() - fields.keys():
        raise HTTPException(422, "unknown_question")
    if any(
        isinstance(value, str) and len(value) > survey_answers.MAX_TEXT_LENGTH
        for value in values.values()
    ):
        raise HTTPException(422, "answer_too_long")
    try:
        cleaned = survey_answers.validate_answers([step], values)
    except survey_answers.AnswersError as exc:
        raise HTTPException(422, {"code": exc.code, "missing": exc.missing}) from exc
    for key, v in cleaned.items():
        f = fields[key]
        options = {o["id"] for o in f["options"]}
        kind = f["type"]
        valid = False
        if kind in ("shortText", "longText"):
            valid = isinstance(v, str)
        elif kind == "rating":
            valid = type(v) is int and 1 <= v <= 5
        elif kind == "checkbox":
            valid = isinstance(v, list) and all(
                isinstance(a, str) and a in options for a in v
            )
        elif kind in ("yesNo", "radio"):
            valid = isinstance(v, str) and v in (
                {"yes", "no"} if kind == "yesNo" else options
            )
        if not valid:
            raise HTTPException(422, "invalid_answer")
    return cleaned


async def answers(db, rid, secret, body):
    run = await load(db, rid, secret)
    steps = run.snapshot["steps"]
    index = next(
        (
            i
            for i, s in enumerate(steps)
            if s["id"] == body.stepId
        ),
        -1,
    )
    if index < 0 or index > run.step_index:
        raise HTTPException(409, "unexpected_step")
    step = steps[index]
    if step["type"] == "material":
        if not step.get("fields") or step["end"]["mode"] == "manual":
            raise HTTPException(409, "unexpected_step")
        if index == run.step_index:
            view = await one(
                db,
                "SELECT outcome FROM screen_views WHERE run_id=:r AND step_id=:s",
                r=rid,
                s=body.stepId,
            )
            if not view or not view.outcome:
                raise HTTPException(409, "unexpected_step")
    cleaned = validate(step, body.answers)
    await store_answers(db, rid, body.stepId, cleaned, retry=index < run.step_index)
    if index < run.step_index:
        return await state(db, run)
    return await advance(db, run, secret)


async def store_answers(db, rid, step_id, cleaned, *, retry):
    if retry:
        old = await rows(
            db,
            "SELECT question_id,value FROM screen_answers WHERE run_id=:r AND step_id=:s",
            r=rid,
            s=step_id,
        )
        if {a.question_id: a.value for a in old} != cleaned:
            raise HTTPException(409, "answer_conflict")
        return
    for k, v in cleaned.items():
        await query(
            db,
            """INSERT INTO screen_answers(id,run_id,step_id,question_id,value)
            VALUES(:id,:r,:s,:q,CAST(:data AS jsonb))""",
            id=uuid4(),
            r=rid,
            s=step_id,
            q=k,
            data=json.dumps(v),
        )
