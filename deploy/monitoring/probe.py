"""Run inside the SVOD API container, using its production configuration."""

import asyncio
import json
import logging
import sys

import httpx


async def check_postgres() -> None:
    from sqlalchemy import text

    from app.core.database import engine

    try:
        async with engine.connect() as connection:
            if await connection.scalar(text("SELECT 1")) != 1:
                raise ValueError("unexpected database response")
    finally:
        await engine.dispose()


async def check_openrouter() -> None:
    from app.services.openrouter_client import post_chat_completion, strip_json_fence

    answer = await post_chat_completion(
        [{"role": "user", "content": 'Reply with this JSON object only: {"ok": true}'}],
        max_tokens=128,
        temperature=0,
        timeout=40,
    )
    payload = json.loads(strip_json_fence(answer))
    if not isinstance(payload, dict) or payload.get("ok") is not True:
        raise ValueError("unexpected model response")


async def main(probe: str) -> None:
    if probe == "postgres":
        await asyncio.wait_for(check_postgres(), timeout=10)
    else:
        await asyncio.wait_for(check_openrouter(), timeout=70)


if __name__ == "__main__":
    if len(sys.argv) != 2 or sys.argv[1] not in {"postgres", "openrouter"}:
        raise SystemExit("usage: probe.py {postgres|openrouter}")

    # Keep provider URLs, response content, and database connection details out of cron logs.
    logging.disable(logging.CRITICAL)
    probe = sys.argv[1]
    try:
        asyncio.run(main(probe))
    except httpx.HTTPStatusError as error:
        raise SystemExit(f"{probe}: HTTP {error.response.status_code}") from None
    except Exception as error:
        raise SystemExit(f"{probe}: {type(error).__name__}") from None
