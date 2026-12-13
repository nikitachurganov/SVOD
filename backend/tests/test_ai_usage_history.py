import unittest
import uuid
from datetime import datetime, timezone
from types import SimpleNamespace
from unittest.mock import AsyncMock, patch

from fastapi import HTTPException

from app.api.routes import billing
from app.services import billing_service


class AiUsageScopeTests(unittest.IsolatedAsyncioTestCase):
    async def test_history_is_limited_to_the_signed_in_member(self):
        team_id = uuid.uuid4()
        user = SimpleNamespace(id=uuid.uuid4())
        session = AsyncMock()
        with (
            patch.object(billing, "_team_model_on", return_value=True),
            patch.object(billing.organization_repository, "get_member", new_callable=AsyncMock) as member,
            patch.object(billing_service, "get_ai_usage", new_callable=AsyncMock) as history,
        ):
            await billing.get_ai_usage(session, user, organization_id=team_id, limit=20)
            member.assert_awaited_once_with(session, team_id, user.id)
            history.assert_awaited_once_with(session, user.id, team_id, limit=20, cursor=None, team_billing=True)

            member.return_value = None
            with self.assertRaises(HTTPException) as error:
                await billing.get_ai_usage(session, user, organization_id=team_id, limit=20)
            self.assertEqual(error.exception.status_code, 403)
            self.assertEqual(history.await_count, 1)

    async def test_usage_totals_keep_charge_units_apart_and_omit_private_fields(self):
        row = SimpleNamespace(
            id=uuid.uuid4(), action="survey_build", model="base/model", prompt_tokens=800,
            completion_tokens=200, charged_tokens=200, charge_unit="tokens_plus",
            created_at=datetime.now(timezone.utc), status="ok", cost_usd=1,
        )
        repo = billing_service.billing_repository
        with (
            patch.object(repo, "list_ai_history", AsyncMock(return_value=[row, row])),
            patch.object(repo, "summarize_ai_history", AsyncMock(return_value=[
                ("tokens_plus", 800, 200, 200), ("tokens", 150, 50, 200), (None, 20, 10, 0),
            ])),
        ):
            result = await billing_service.get_ai_usage(
                AsyncMock(), uuid.uuid4(), uuid.uuid4(), limit=1, cursor=None, team_billing=True
            )
        self.assertEqual(result.next_cursor, row.id)
        self.assertEqual(result.prompt_tokens_30d + result.completion_tokens_30d, 1230)
        self.assertEqual([(charge.unit, charge.amount) for charge in result.charges_30d],
                         [("tokens_plus", 200), ("tokens", 200)])
        self.assertNotIn("cost_usd", result.items[0].model_dump())
