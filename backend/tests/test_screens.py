"""Run PostgreSQL checks with SCREENS_TEST_DB=1 against isolated screens_test only."""

import asyncio
import io
import json
import os
import unittest
from types import SimpleNamespace
from unittest.mock import AsyncMock, patch
from uuid import uuid4

from app.core.database import async_session_factory, engine
from app.models.organization import Organization, OrganizationMember
from app.models.user import User
from app.repositories import survey_repository
from app.schemas.screens import (
    Analysis,
    Answers,
    Batch,
    Correction,
    Creation,
    Draft,
    Event,
    Start,
)
from app.services import screen_results as report
from app.services import screen_runs as run
from app.services import screen_studies as study
from fastapi import HTTPException
from PIL import Image


def material():
    return {
        "id": "offer",
        "type": "material",
        "assets": {},
        "instruction": "Начните пробный период",
        "end": {"mode": "first_click", "allowNotFound": True, "timeoutMs": 5000},
        "maps": {"clicks": True, "scroll": True},
    }


def event(seq, kind, ms, **kwargs):
    return Event(seq=seq, id=uuid4(), type=kind, elapsedMs=ms, **kwargs)


class Rules(unittest.TestCase):
    def test_questions_before_image_compile_to_participant_steps(self):
        step = material()
        step["assets"]["desktop"] = uuid4()
        step["beforeFields"] = [dict(id="before", type="shortText", label="Что ожидаете?")]
        step["fields"] = [dict(id="after", type="shortText", label="Что запомнилось?")]
        draft = Draft(name="Макет", welcome="", devices=["desktop"], scale=False, steps=[step])
        self.assertEqual(len(draft.verify(False)["steps"]), 1)
        before, image = draft.publication_snapshot()["steps"]
        self.assertEqual((before["id"], before["type"]), ("before", "questions"))
        self.assertEqual(run.validate(before, {"before": "Ответ"}), {"before": "Ответ"})
        self.assertNotIn("beforeFields", image)
        self.assertNotIn("fields", run.public_step(image))
        self.assertEqual(run.public_step(image, ended=True)["fields"][0]["id"], "after")
        draft.steps[0].beforeFields[0].id = "after"
        with self.assertRaises(HTTPException):
            draft.verify(False)

    def test_welcome_title(self):
        from app.api.routes.screens import welcome

        legacy = dict(name="Тест", welcome="Текст", devices=["desktop"], scale=False, steps=[])
        for title in (None, "", "Привет!"):
            with self.subTest(title=title):
                draft = Draft(**legacy, welcomeTitle=title)
                snapshot = draft.model_dump(exclude_none=True)
                self.assertEqual(snapshot["name"], "Тест")
                version = SimpleNamespace(snapshot=snapshot, number=1)
                with patch.object(run, "publication", AsyncMock(return_value=version)):
                    intro = asyncio.run(welcome("token", "desktop", None))
                self.assertEqual(intro["name"], "Тест" if title is None else title)
                self.assertEqual(intro["welcome"], "Текст")

    def test_questions_on_material(self):
        step = material()
        step["assets"]["desktop"] = uuid4()
        field = dict(id="price", type="shortText", label="Цена?", criteria="секрет", required=True)
        step["fields"] = [field, dict(id="clear", type="yesNo", label="Понятно?")]
        draft = Draft(name="Макет", welcome="", devices=["desktop"], scale=False, steps=[step])
        saved = draft.verify(True)["steps"][0]
        self.assertNotIn("fields", run.public_step(saved))
        self.assertNotIn("url", run.public_step(saved, ended=True))
        self.assertNotIn("criteria", run.public_step(saved, ended=True)["fields"][0])
        saved["end"]["mode"] = "manual"
        self.assertNotIn("metric", run.public_step(saved)["fields"][0])
        values = {"price": "100", "clear": "yes"}
        self.assertEqual(run.validate(saved, values), values)
        with self.assertRaises(HTTPException):
            run.validate(saved, {"clear": "yes"})
        draft.steps[0].fields[1].id = "price"
        with self.assertRaises(HTTPException):
            draft.verify(False)

    def test_outcome(self):
        step = material()
        self.assertEqual(run.outcome(step, event(1, "tap", 4999, x=0, y=1)), "click")
        self.assertEqual(
            run.outcome(step, event(1, "end", 5000, reason="timeout")), "timeout"
        )
        self.assertEqual(
            run.outcome(step, event(1, "end", 70, reason="not_found")), "not_found"
        )
        for e in [
            event(1, "tap", 5000, x=0, y=1),
            event(1, "end", 4999, reason="timeout"),
            event(1, "tap", 2),
        ]:
            with self.assertRaises(HTTPException):
                run.outcome(step, e)
        step["end"]["allowNotFound"] = False
        with self.assertRaises(HTTPException):
            run.outcome(step, event(1, "end", 0, reason="not_found"))

    def test_independent_end_controls(self):
        for button in (True, False):
            for timer in (True, False):
                with self.subTest(button=button, timer=timer):
                    step = material()
                    step["end"].update(
                        allowNotFound=button, timeoutMs=5000 if timer else None
                    )
                    for enabled, reason, ms in [
                        (button, "not_found", 100),
                        (timer, "timeout", 5000),
                    ]:
                        e = event(2, "end", ms, reason=reason)
                        if enabled:
                            self.assertEqual(run.outcome(step, e), reason)
                        else:
                            with self.assertRaises(HTTPException):
                                run.outcome(step, e)
                    self.assertEqual(
                        run.outcome(step, event(2, "tap", 123, x=0.1, y=0.2)), "click"
                    )

    def test_files(self):
        for fmt in ["PNG", "JPEG", "WEBP"]:
            f = io.BytesIO()
            Image.new("RGB", (4, 16)).save(f, fmt)
            self.assertEqual(study.normalize(f.getvalue())[2:], (4, 16))
        with self.assertRaises(HTTPException):
            study.normalize(b"not an image")

    def test_variants(self):
        step = material()
        step["assets"]["desktop"] = "d"
        self.assertEqual(run.asset_for(step, "mobile", True), "d")
        with self.assertRaises(HTTPException):
            run.asset_for(step, "mobile", False)
        step["assets"]["mobile"] = "m"
        self.assertEqual(run.asset_for(step, "mobile", True), "m")


@unittest.skipUnless(
    os.getenv("SCREENS_TEST_DB") == "1" and engine.url.database == "screens_test",
    "isolated PG only",
)
class Database(unittest.IsolatedAsyncioTestCase):
    async def asyncTearDown(self):
        await engine.dispose()

    async def create_owner(self, db):
        user = User(
            first_name="Test",
            last_name="User",
            full_name="Test User",
            phone_number="",
            email=f"{uuid4()}@example.org",
            password_hash="test",
        )
        org = Organization(name="Team", owner=user, service="surveys")
        db.add_all([org, user])
        await db.flush()
        db.add(
            OrganizationMember(
                organization_id=org.id, user_id=user.id, role_tag="owner"
            )
        )
        await db.commit()
        return user, org

    async def test_material_with_questions(self):
        from app.schemas.screens import Save

        async with async_session_factory() as db:
            user, org = await self.create_owner(db)
            steps = []
            for mode in ("manual", "first_click", "timer"):
                step = material()
                step["id"] = mode
                step["end"] = dict(mode=mode, timeoutMs=5000 if mode != "manual" else None)
                step["fields"] = [
                    dict(id=mode + "_text", type="shortText", label="Цена?", required=True),
                    dict(id=mode + "_clear", type="yesNo", label="Понятно?"),
                ]
                steps.append(step)
            draft = Draft(name="Макеты", welcome="", devices=["desktop"], scale=False, steps=steps)
            creation = Creation(organization_id=org.id, draft=draft)
            sid = (await study.create(db, user, creation, uuid4()))["id"]
            item = await study.study(db, sid, user, write=True)
            aid = uuid4()
            await study.query(
                db,
                """INSERT INTO screen_assets(id,survey_id,object_key,mime,byte_size,width,height)
                VALUES(:id,:s,:k,'image/png',100,400,1600)""",
                id=aid, s=sid, k=str(aid),
            )
            for step in draft.steps:
                step.assets["desktop"] = aid
            await study.save(db, item, Save(revision=1, draft=draft))
            await study.publish(db, user, item, 2)
            key = uuid4().hex
            with patch.object(study.storage_service, "create_download_url", AsyncMock(return_value="test-url")):
                current = await run.start(db, item.public_token, Start(device="desktop", version=1), key)
                rid = current["id"]
                self.assertEqual(len(current["step"]["fields"]), 2)
                manual = Batch(
                    stepId="manual",
                    events=[event(1, "shown", 0), event(2, "end", 500, reason="manual")],
                    answers={},
                )
                with self.assertRaises(HTTPException):
                    await run.events(db, rid, key, manual)
                self.assertEqual((await run.read(db, rid, key))["seq"], 0)
                manual.answers = {"manual_text": "100", "manual_clear": "yes"}
                current = await run.events(db, rid, key, manual)
                self.assertEqual(current, await run.events(db, rid, key, manual))
                manual.answers["manual_text"] = "200"
                with self.assertRaises(HTTPException) as conflict:
                    await run.events(db, rid, key, manual)
                self.assertEqual(conflict.exception.status_code, 409)
                for index, mode in enumerate(("first_click", "timer"), start=1):
                    self.assertNotIn("fields", current["step"])
                    reply = Answers(stepId=mode, answers={mode + "_text": "100"})
                    with self.assertRaises(HTTPException):
                        await run.answers(db, rid, key, reply)
                    end = event(4, "tap", 100, x=0.1, y=0.9) if index == 1 else event(6, "end", 5000, reason="timeout")
                    batch = Batch(stepId=mode, events=[event(end.seq - 1, "shown", 0), end])
                    waiting = await run.events(db, rid, key, batch)
                    self.assertEqual(waiting["index"], index)
                    self.assertEqual(waiting["step"]["type"], "questions")
                    self.assertEqual(waiting, await run.read(db, rid, key))
                    self.assertEqual(waiting, await run.events(db, rid, key, batch))
                    current = await run.answers(db, rid, key, reply)
                    self.assertEqual(current, await run.answers(db, rid, key, reply))
                self.assertTrue(current["completed"])
                result = await report.results(db, user, item, 1)
                self.assertEqual(len(result["runs"][0]["answers"]), 4)
                self.assertEqual(len(result["runs"][0]["views"]), 3)

    async def test_run(self):
        async with async_session_factory() as db:
            user, org = await self.create_owner(db)
            body = Creation.model_validate(
                {
                    "organization_id": org.id,
                    "draft": {
                        "name": "Первый клик",
                        "welcome": "",
                        "scale": True,
                        "devices": ["mobile"],
                        "steps": [
                            material(),
                            {
                                "id": "ask",
                                "type": "questions",
                                "fields": [
                                    {
                                        "id": "q",
                                        "type": "longText",
                                        "label": "Почему?",
                                        "required": True,
                                        "criteria": "цена",
                                        "metric": "accuracy",
                                    }
                                ],
                            },
                        ],
                    },
                }
            )
            sid = (await study.create(db, user, body, uuid4()))["id"]
            self.assertIsNone(await survey_repository.get_by_id(db, sid))
            item = await study.study(db, sid, user, write=True)
            token = item.public_token
            reader = User(
                first_name="Test",
                last_name="Reader",
                full_name="Test Reader",
                phone_number="",
                email=f"{uuid4()}@example.org",
                password_hash="test",
            )
            db.add(reader)
            await db.flush()
            with self.assertRaises(HTTPException) as foreign:
                await study.study(db, sid, reader)
            self.assertEqual(foreign.exception.status_code, 403)
            db.add(
                OrganizationMember(
                    organization_id=org.id, user_id=reader.id, role_tag="reader"
                )
            )
            await db.flush()
            self.assertEqual((await study.study(db, sid, reader)).id, sid)
            with self.assertRaises(HTTPException) as denied:
                await study.study(db, sid, reader, write=True)
            self.assertEqual(denied.exception.status_code, 403)
            self.assertIsNone(await survey_repository.get_by_token(db, token))
            aid = uuid4()
            await study.query(
                db,
                """INSERT INTO screen_assets(id,survey_id,object_key,mime,byte_size,width,height)
                VALUES(:id,:s,:k,'image/png',100,400,1600)""",
                id=aid,
                s=sid,
                k=str(aid),
            )
            body.draft.steps[0].assets["desktop"] = aid
            from app.schemas.screens import Save

            await study.save(db, item, Save(revision=1, draft=body.draft))
            with self.assertRaises(HTTPException) as conflict:
                await study.publish(db, user, item, 1)
            self.assertEqual(conflict.exception.status_code, 409)
            published = await study.publish(db, user, item, 2)
            self.assertEqual(published, await study.publish(db, user, item, 2))
            key = uuid4().hex
            with patch.object(
                study.storage_service,
                "create_download_url",
                AsyncMock(return_value="test-url"),
            ):
                args = Start(device="mobile", version=1)
                rid = (await run.start(db, token, args, key))["id"]
                self.assertEqual((await run.start(db, token, args, key))["id"], rid)
                batch = Batch(
                    stepId="offer",
                    events=[
                        event(1, "shown", 0),
                        event(2, "scroll", 300, marks=[25, 50]),
                        event(3, "tap", 2400, x=0.25, y=0.75, pointer="touch"),
                    ],
                )

                async def send():
                    async with async_session_factory() as conn:
                        return await run.events(conn, rid, key, batch)

                first, second = await asyncio.gather(send(), send())
                self.assertEqual(first, second)
                self.assertNotIn("criteria", first["step"]["fields"][0])
                body.draft.steps.pop()
                await study.save(db, item, Save(revision=2, draft=body.draft))
                self.assertEqual(
                    (await study.publish(db, user, item, 3))["token"],
                    published["token"],
                )
                second_key = uuid4().hex
                new = (
                    await run.start(
                        db, token, Start(device="mobile", version=2), second_key
                    )
                )["id"]
                self.assertTrue(
                    (await run.events(db, new, second_key, batch))["completed"]
                )
                self.assertIn(
                    sid,
                    await survey_repository.list_open_survey_ids_by_activity(
                        db, user.id
                    ),
                )
                stale_key = uuid4().hex
                stale = (
                    await run.start(
                        db, token, Start(device="mobile", version=2), stale_key
                    )
                )["id"]
                deadline = await study.stop(db, item)
                self.assertEqual(await study.stop(db, item), deadline)
                await study.query(
                    db, "UPDATE screen_runs SET deadline_at=now() WHERE id=:r", r=stale
                )
                await db.commit()
                with self.assertRaises(HTTPException) as expired:
                    await run.events(db, stale, stale_key, batch)
                self.assertEqual(expired.exception.status_code, 410)
                response = Answers(stepId="ask", answers={"q": "цена"})

                async def finish():
                    async with async_session_factory() as conn:
                        return await run.answers(conn, rid, key, response)

                a, b = await asyncio.gather(finish(), finish())
                self.assertEqual(a, b)
                self.assertTrue(a["completed"])
                results = await report.results(db, user, item, 1)
                self.assertEqual(len(results["runs"]), 1)
                self.assertEqual(results["runs"][0]["answers"][0]["value"], "цена")
                self.assertEqual(len(results["runs"][0]["views"][0]["taps"]), 1)
                self.assertEqual(results["runs"][0]["views"][0]["duration_ms"], 2400)
                self.assertEqual(
                    (await study.catalog(db, user, org.id, None, None, False, False))[
                        0
                    ]["completed"],
                    2,
                )

                aid = results["runs"][0]["answers"][0]["id"]
                evaluation = Analysis(version=1, kind="evaluate")
                estimate = await report.analyse(db, user, item, evaluation)
                self.assertEqual(estimate["batch"], 1)
                evaluation.revision = estimate["revision"]
                key_ai = uuid4()
                reply = json.dumps({"grades": {str(aid): {"accuracy": "partial"}}})
                with patch.object(
                    report.openrouter_client,
                    "post_chat_completion",
                    AsyncMock(return_value=reply),
                ) as ai:
                    outcome = await report.analyse(db, user, item, evaluation, key_ai)
                    self.assertEqual(
                        outcome,
                        await report.analyse(db, user, item, evaluation, key_ai),
                    )
                    ai.assert_awaited_once()
                results = await report.results(db, user, item, 1)
                grade = results["runs"][0]["answers"][0]["grades"]["accuracy"]
                self.assertEqual(grade["value"], "partial")
                change = Correction(
                    criterion="accuracy", value="exact", revision=grade["revision"]
                )
                await report.correct(db, user, item, aid, change, 1)
                self.assertEqual(
                    (await report.analyse(db, user, item, evaluation))["batch"], 0
                )
                summary = Analysis(version=1, kind="summary")
                summary.revision = (await report.analyse(db, user, item, summary))[
                    "revision"
                ]
                reply = json.dumps(
                    {"observations": ["Цена"], "hypotheses": [], "quotes": [str(aid)]}
                )
                with patch.object(
                    report.openrouter_client,
                    "post_chat_completion",
                    AsyncMock(return_value=reply),
                ):
                    await report.analyse(db, user, item, summary, uuid4())
                results = await report.results(db, user, item, 1)
                self.assertEqual(results["summary"]["quotes"], [str(aid)])
                self.assertTrue(
                    results["runs"][0]["answers"][0]["grades"]["accuracy"]["manual"]
                )
                await study.query(
                    db, "UPDATE screen_runs SET locked=true WHERE id=:r", r=rid
                )
                blocked = await report.results(db, user, item, 1)
                self.assertEqual(blocked["runs"], [])
                self.assertIsNone(blocked["summary"])
                self.assertTrue(blocked["restricted"])
                self.assertEqual(
                    await survey_repository.count_locked_for_owner(db, user.id), 1
                )
                self.assertEqual(
                    await survey_repository.unlock_responses_for_owner(db, user.id), 1
                )
                self.assertEqual(
                    await survey_repository.count_locked_for_owner(db, user.id), 0
                )
                with self.assertRaises(HTTPException) as closed:
                    await run.start(
                        db, token, Start(device="mobile", version=2), uuid4().hex
                    )
                self.assertEqual(closed.exception.status_code, 410)
