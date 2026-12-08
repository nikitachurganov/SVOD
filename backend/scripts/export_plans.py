"""Print the public price list (GET /api/billing/plans) as JSON, without a database or a server.

The catalogue in app/constants/billing_plans.py is the one source of prices and plan contents.
The landing keeps a snapshot of this output for its prerender; regenerate it after a price change:

    python scripts/export_plans.py > ../../svodservice-landing/src/data/plans.json

The switches (BILLING_ENABLED, SEAT_PRICING_ENABLED, TEAM_BILLING_ENABLED) are read from the
environment like in the service, so set them as in production before exporting (the team model:
BILLING_ENABLED=true TEAM_BILLING_ENABLED=true).
"""

from __future__ import annotations

import os
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

# Settings require these, the price list does not use them
for name, value in {
    "OPENROUTER_API_KEY": "unused",
    "DATABASE_URL": "postgresql+asyncpg://unused/unused",
    "JWT_SECRET_KEY": "unused-unused-unused-unused-unused",
}.items():
    os.environ.setdefault(name, value)

import asyncio  # noqa: E402

from app.api.routes.billing import get_plans  # noqa: E402

if __name__ == "__main__":
    print(asyncio.run(get_plans()).model_dump_json(indent=2))
