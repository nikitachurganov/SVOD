from __future__ import annotations

import unittest
import uuid
from datetime import date, datetime, timedelta, timezone
from types import SimpleNamespace
from unittest.mock import AsyncMock, MagicMock, patch

from app.repositories import user_repository
from app.repositories.admin_repository import UserEvents
from app.services import admin_service

MOSCOW = timezone(timedelta(hours=3))
# 01:30 on 9 December in Moscow, still 8 December in UTC
NOW = datetime(2026, 12, 8, 22, 30, tzinfo=timezone.utc)
ANNA, BORIS = uuid.uuid4(), uuid.uuid4()


def moscow(day: int, hour: int = 12) -> datetime:
    return datetime(2026, 12, day, hour, tzinfo=MOSCOW)


EVENTS = UserEvents(
    created=[moscow(4), moscow(4, 13), moscow(9, 0)],
    verified=[moscow(5)],
    # Anna signs in twice on the 8th, Boris once
    logins=[(ANNA, moscow(8, 9)), (ANNA, moscow(8, 18)), (BORIS, moscow(8))],
)


class UserDynamicsTest(unittest.IsolatedAsyncioTestCase):
    async def collect(self, journal_start: datetime | None = moscow(7)):
        repository = admin_service.admin_repository
        counts = AsyncMock(return_value={"total": 10, "new": 3, "verified": 1})
        with (
            patch.object(repository, "period_counts", counts),
            patch.object(repository, "user_events", AsyncMock(return_value=EVENTS)),
            patch.object(repository, "count_seen_since", AsyncMock(return_value=5)),
            patch.object(repository, "count_logged_in", AsyncMock(return_value=4)),
        ):
            return await admin_service.user_dynamics(object(), NOW, journal_start), counts

    async def test_the_periods_are_one_seven_and_thirty_days(self):
        result, _ = await self.collect()
        self.assertEqual([period.days for period in result], [1, 7, 30])

    async def test_a_week_is_seven_moscow_days_ending_today_and_the_seven_before(self):
        result, _ = await self.collect()
        week = result[1]
        self.assertEqual((week.current.date_from, week.current.date_to), (date(2026, 12, 3), date(2026, 12, 9)))
        self.assertEqual((week.previous.date_from, week.previous.date_to), (date(2026, 11, 26), date(2026, 12, 2)))

    async def test_the_windows_touch_without_overlapping_and_the_current_one_ends_now(self):
        _, counts = await self.collect()
        # Two calls per period, current first: the week is the third and the fourth
        current, previous = counts.await_args_list[2].kwargs, counts.await_args_list[3].kwargs
        self.assertEqual(current["start"], moscow(3, 0))
        self.assertEqual(current["end"], NOW)
        self.assertEqual(previous["end"], current["start"])

    async def test_a_day_is_drawn_by_the_hours_that_have_begun(self):
        result, _ = await self.collect()
        self.assertEqual([point.at for point in result[0].points], [moscow(9, 0), moscow(9, 1)])
        self.assertEqual([point.new for point in result[0].points], [1, 0])

    async def test_a_week_is_drawn_by_days_with_a_running_total(self):
        result, _ = await self.collect()
        points = result[1].points
        self.assertEqual([point.at.day for point in points], [3, 4, 5, 6, 7, 8, 9])
        self.assertEqual([point.new for point in points], [0, 2, 0, 0, 0, 0, 1])
        self.assertEqual([point.verified for point in points], [0, 0, 1, 0, 0, 0, 0])
        # Ten people now, three of them came this week
        self.assertEqual([point.total for point in points], [7, 9, 9, 9, 9, 9, 10])

    async def test_a_person_counts_once_a_day_and_days_before_the_journal_are_unknown(self):
        result, _ = await self.collect()
        self.assertEqual([point.logins for point in result[1].points], [None, None, None, None, 0, 2, 0])

    async def test_logins_have_no_comparison_until_the_journal_covers_the_previous_period(self):
        result, _ = await self.collect()
        day, week = result[0], result[1]
        self.assertEqual((day.current.logins, day.previous.logins), (5, 4))
        self.assertEqual((week.current.logins, week.previous.logins), (5, None))

    async def test_without_a_journal_nothing_is_drawn_for_logins(self):
        result, _ = await self.collect(journal_start=None)
        self.assertTrue(all(point.logins is None for point in result[1].points))
        self.assertIsNone(result[0].previous.logins)


class RecordLoginTest(unittest.TestCase):
    def test_a_login_updates_the_account_and_writes_the_journal(self):
        session, user = MagicMock(), SimpleNamespace(id=ANNA, last_login_at=None)
        user_repository.record_login(session, user, NOW)
        self.assertEqual(user.last_login_at, NOW)
        row = session.add.call_args.args[0]
        self.assertEqual((row.user_id, row.logged_at), (ANNA, NOW))


if __name__ == "__main__":
    unittest.main()
