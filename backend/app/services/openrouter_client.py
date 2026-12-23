import logging
import time
from collections.abc import Awaitable, Callable
from urllib.parse import urlsplit

import httpx

from app.core.config import settings
from app.services import ai_usage

logger = logging.getLogger(__name__)

_OPENROUTER_COMPLETIONS_URL = "https://openrouter.ai/api/v1/chat/completions"
_SELECTEL_COMPLETIONS_URL = "https://api.selectel.ru/aig/v1/chat/completions"

# A proxy that could not be reached is tried last for this long, so requests do not wait on it each time
PROXY_COOLDOWN_SECONDS = 120.0
# A dead proxy must fail fast: the next one still has the rest of the request's time
_CONNECT_TIMEOUT = 10.0
# Failures that happen before the request reaches OpenRouter: nothing was paid, another proxy is safe
_PROXY_FAILURES = (httpx.ProxyError, httpx.ConnectError, httpx.ConnectTimeout)

_proxy_down_until: dict[str, float] = {}


def _configured_proxies() -> list[str]:
    return [p.strip() for p in settings.OPENROUTER_PROXIES.split(",") if p.strip()]


def _proxy_order(proxies: list[str]) -> list[str]:
    """Configured order, with proxies that failed recently moved to the end (still tried as a last resort)."""
    now = time.monotonic()
    healthy = [p for p in proxies if _proxy_down_until.get(p, 0.0) <= now]
    resting = [p for p in proxies if p not in healthy]
    return healthy + resting


def _host(proxy: str) -> str:
    return urlsplit(proxy).hostname or proxy


async def send_via_proxies(
    send: Callable[[httpx.AsyncClient], Awaitable[httpx.Response]],
    *,
    timeout: float,
) -> httpx.Response:
    """Send a request to OpenRouter through OPENROUTER_PROXIES, falling back to the next proxy when one is down.

    Without configured proxies the client works as before (HTTPS_PROXY from the environment applies).
    """
    proxies = _configured_proxies()
    client_timeout = httpx.Timeout(timeout, connect=min(timeout, _CONNECT_TIMEOUT))
    if not proxies:
        async with httpx.AsyncClient(timeout=client_timeout) as client:
            return await send(client)

    last_error: httpx.HTTPError | None = None
    for proxy in _proxy_order(proxies):
        try:
            async with httpx.AsyncClient(proxy=proxy, timeout=client_timeout) as client:
                response = await send(client)
        except _PROXY_FAILURES as exc:
            _proxy_down_until[proxy] = time.monotonic() + PROXY_COOLDOWN_SECONDS
            logger.warning(
                "OpenRouter proxy %s is unreachable (%s), trying the next one", _host(proxy), exc.__class__.__name__
            )
            last_error = exc
            continue
        if _proxy_down_until.pop(proxy, None) is not None:
            logger.info("OpenRouter proxy %s works again", _host(proxy))
        return response
    assert last_error is not None
    raise last_error

async def post_chat_completion(
    messages: list[dict[str, str]],
    *,
    max_tokens: int = 512,
    temperature: float = 0.2,
    timeout: float = 60.0,
    reasoning_effort: str | None = None,
) -> str:
    """Call the configured provider's OpenAI-compatible chat completions API.

    Reasoning models may spend the whole ``max_tokens`` budget on hidden reasoning and
    return an empty answer (finish_reason=length); in that case retry once with a doubled budget.
    """
    try:
        return await _request_completion(messages, max_tokens, temperature, timeout, reasoning_effort)
    except _TruncatedCompletion:
        logger.warning("%s completion was truncated at %s tokens, retrying", settings.AI_PROVIDER, max_tokens)
        try:
            return await _request_completion(messages, max_tokens * 2, temperature, timeout, reasoning_effort)
        except _TruncatedCompletion as exc:
            raise RuntimeError(str(exc)) from exc


class _TruncatedCompletion(RuntimeError):
    pass


async def _request_completion(
    messages: list[dict[str, str]],
    max_tokens: int,
    temperature: float,
    timeout: float,
    reasoning_effort: str | None,
) -> str:
    selectel = settings.AI_PROVIDER == "selectel"
    requested_model = ai_usage.requested_model() or settings.OPENROUTER_MODEL
    model = requested_model
    if selectel and model == settings.OPENROUTER_MODEL:
        model = settings.SELECTEL_MODEL.strip() or model

    body: dict = {
        "model": model,
        "messages": messages,
        "temperature": temperature,
        "max_tokens": max_tokens,
    }
    effort = (reasoning_effort or settings.OPENROUTER_REASONING_EFFORT).strip()
    if effort:
        body["reasoning"] = {"effort": effort}
        if not selectel:
            body["reasoning"]["exclude"] = True

    async def send(client: httpx.AsyncClient) -> httpx.Response:
        key = settings.SELECTEL_API_KEY.get_secret_value().strip() if selectel else settings.OPENROUTER_API_KEY
        return await client.post(
            _SELECTEL_COMPLETIONS_URL if selectel else _OPENROUTER_COMPLETIONS_URL,
            headers={
                "Content-Type": "application/json",
                "Accept": "application/json",
                "Authorization": f"Bearer {key}",
            },
            json=body,
        )

    if selectel:
        client_timeout = httpx.Timeout(timeout, connect=min(timeout, _CONNECT_TIMEOUT))
        async with httpx.AsyncClient(timeout=client_timeout, trust_env=False) as client:
            response = await send(client)
    else:
        response = await send_via_proxies(send, timeout=timeout)
    response.raise_for_status()

    data = response.json()
    if isinstance(data, dict):
        # Counted before the answer is checked: a truncated or empty completion was still paid for
        # Selectel may return a provider alias for the same model, so keep the ID used by SVOD's quotas.
        usage_model = requested_model if selectel else data.get("model") or requested_model
        ai_usage.record(data.get("usage"), usage_model)
    try:
        choice = data["choices"][0]
        content = choice["message"]["content"]
    except (KeyError, IndexError, TypeError) as exc:
        raise RuntimeError(f"{settings.AI_PROVIDER} returned an invalid completion payload") from exc

    finish_reason = choice.get("finish_reason", "unknown")
    if finish_reason == "length":
        # All our prompts expect complete JSON — a cut-off answer is unusable
        raise _TruncatedCompletion(f"{settings.AI_PROVIDER} completion was truncated (finish_reason=length)")

    if not isinstance(content, str) or not content.strip():
        raise RuntimeError(
            f"{settings.AI_PROVIDER} returned an empty completion (finish_reason={finish_reason})"
        )

    return content


def strip_json_fence(content: str) -> str:
    cleaned = content.strip()
    if cleaned.startswith("```"):
        cleaned = cleaned.split("\n", 1)[1] if "\n" in cleaned else cleaned[3:]
        cleaned = cleaned.rsplit("```", 1)[0]
    return cleaned.strip()
