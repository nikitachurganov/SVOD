"""An anonymous key of the respondent's browser: who answers, the same people or different ones.

The browser gets a random cookie (``svod_rid``) when it sends its first response. Only a keyed hash of
it is stored with the response, never the cookie itself, and nothing else is tied to it: no name, no
e-mail, no IP address. The key answers one question — did two responses come from the same browser.

A browser that sends "Do Not Track" or "Global Privacy Control" gets no cookie and no key. The cookie
lives a year (the policy says so) and is set with the first response only, not renewed by later ones.
"""

from __future__ import annotations

import hashlib
import hmac
import re
import secrets

from fastapi import Request, Response

from app.core.config import settings

COOKIE = "svod_rid"
MAX_AGE_SECONDS = 365 * 24 * 60 * 60

_FORMAT = re.compile(r"^[A-Za-z0-9_-]{20,64}$")
_CONTEXT = b"respondent-key:"


def tracking_refused(request: Request) -> bool:
    """The browser asks not to be tracked (DNT or GPC): no cookie, no key."""
    return request.headers.get("dnt") == "1" or request.headers.get("sec-gpc") == "1"


def hash_of(cookie_value: str) -> str:
    """The key that is stored: a keyed hash, so the cookie cannot be rebuilt from the database."""
    return hmac.new(
        settings.SECRET_KEY.encode(), _CONTEXT + cookie_value.encode(), hashlib.sha256
    ).hexdigest()


def code_of(key: str | None) -> str | None:
    """The short code the administrator sees, enough to tell people apart: Р-4F2A91."""
    return f"Р-{key[:6].upper()}" if key else None


def _secure() -> bool:
    return any(
        url.strip().lower().startswith("https://")
        for url in (settings.SURVEYS_APP_PUBLIC_URL, settings.APP_PUBLIC_URL)
    )


def identify(request: Request, response: Response) -> str | None:
    """The key of the browser behind the request; sets the cookie on ``response`` when it is new.

    None when the browser refuses tracking.
    """
    if tracking_refused(request):
        return None
    cookie = request.cookies.get(COOKIE)
    if cookie is None or not _FORMAT.match(cookie):
        cookie = secrets.token_urlsafe(24)
        response.set_cookie(
            COOKIE,
            cookie,
            max_age=MAX_AGE_SECONDS,
            httponly=True,
            secure=_secure(),
            samesite="lax",
            path="/",
        )
    return hash_of(cookie)
