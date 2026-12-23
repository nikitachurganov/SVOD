"""Exercise the actual conditional UPDATE against a disposable database."""
import unittest
import uuid
from datetime import datetime, timezone
from types import SimpleNamespace
from unittest.mock import AsyncMock

from sqlalchemy import create_engine, insert, select

from app.models.user import User
from app.repositories.user_repository import record_first_publication


class FirstPublicationTests(unittest.IsolatedAsyncioTestCase):
    def setUp(self):
        engine = create_engine("sqlite://")
        self.addCleanup(engine.dispose)
        User.__table__.create(engine)
        self.conn = engine.connect()
        self.addCleanup(self.conn.close)
        self.session = SimpleNamespace(scalar=AsyncMock(side_effect=self.conn.scalar))
        self.now = datetime.now(timezone.utc)

    def account(self, **overrides):
        uid = uuid.uuid4()
        self.conn.execute(insert(User.__table__).values(
            id=uid, full_name="Test", first_name="Test", last_name="Test",
            email=f"{uid}@example.invalid", phone_number="", password_hash="",
            **overrides,
        ))
        self.conn.commit()
        return uid

    async def test_only_one_update_per_author_and_rollback_allows_retry(self):
        uid = self.account()
        self.assertIsNotNone(await record_first_publication(self.session, uid, self.now))
        self.conn.rollback()
        self.assertIsNotNone(await record_first_publication(self.session, uid, self.now))
        self.conn.commit()
        self.assertIsNone(await record_first_publication(self.session, uid, self.now))
        value = self.conn.scalar(select(User.first_survey_published_at).where(User.id == uid))
        self.assertEqual(value.replace(tzinfo=timezone.utc), self.now)
        self.assertIsNotNone(await record_first_publication(self.session, self.account(), self.now))

    async def test_legacy_accounts_do_not_emit_first_publication(self):
        uid = self.account(publication_tracking_enabled=False)
        self.assertIsNone(await record_first_publication(self.session, uid, self.now))
