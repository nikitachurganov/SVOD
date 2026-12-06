"""OpenRouter goes through the main proxy and falls back to the next one when it is down."""

import unittest
from unittest.mock import patch

import httpx

from app.core.config import settings
from app.services import openrouter_client

MAIN = "http://10.0.0.1:8888"
SPARE = "http://10.0.0.2:8888"


class ProxyFallbackTests(unittest.IsolatedAsyncioTestCase):
    def setUp(self):
        openrouter_client._proxy_down_until.clear()
        self.addCleanup(openrouter_client._proxy_down_until.clear)
        self.used: list[str | None] = []
        self.dead: set[str] = set()

    def network(self, proxies: str):
        """Fake httpx: a request through a dead proxy fails to connect, any other one gets 200."""
        real = httpx.AsyncClient

        def make_client(**kw):
            proxy = kw.pop("proxy", None)

            def handler(request: httpx.Request) -> httpx.Response:
                self.used.append(proxy)
                if proxy in self.dead:
                    raise httpx.ConnectError("proxy is down", request=request)
                return httpx.Response(200, json={"via": proxy})

            return real(transport=httpx.MockTransport(handler), **kw)

        return (
            patch.object(settings, "OPENROUTER_PROXIES", proxies),
            patch.object(openrouter_client.httpx, "AsyncClient", make_client),
        )

    async def get(self) -> httpx.Response:
        return await openrouter_client.send_via_proxies(
            lambda client: client.get("https://openrouter.ai/api/v1/credits"), timeout=5.0
        )

    async def test_the_main_proxy_is_used_while_it_works(self):
        settings_patch, http_patch = self.network(f"{MAIN}, {SPARE}")
        with settings_patch, http_patch:
            response = await self.get()

        self.assertEqual(response.json(), {"via": MAIN})
        self.assertEqual(self.used, [MAIN])

    async def test_a_dead_main_proxy_falls_back_to_the_spare(self):
        self.dead = {MAIN}
        settings_patch, http_patch = self.network(f"{MAIN},{SPARE}")
        with settings_patch, http_patch:
            response = await self.get()

        self.assertEqual(response.json(), {"via": SPARE})
        self.assertEqual(self.used, [MAIN, SPARE])

    async def test_a_dead_proxy_is_skipped_for_a_while_then_tried_again(self):
        self.dead = {MAIN}
        settings_patch, http_patch = self.network(f"{MAIN},{SPARE}")
        with settings_patch, http_patch:
            await self.get()
            self.used.clear()
            await self.get()
            self.assertEqual(self.used, [SPARE])

            # The cooldown is over and the main proxy is back
            self.dead = set()
            openrouter_client._proxy_down_until[MAIN] = 0.0
            self.used.clear()
            response = await self.get()

        self.assertEqual(response.json(), {"via": MAIN})
        self.assertEqual(self.used, [MAIN])

    async def test_when_every_proxy_is_down_the_last_error_is_raised(self):
        self.dead = {MAIN, SPARE}
        settings_patch, http_patch = self.network(f"{MAIN},{SPARE}")
        with settings_patch, http_patch, self.assertRaises(httpx.ConnectError):
            await self.get()

        self.assertEqual(self.used, [MAIN, SPARE])

    async def test_an_error_answer_from_openrouter_is_not_a_reason_to_switch(self):
        real = httpx.AsyncClient
        used = []

        def make_client(**kw):
            used.append(kw.pop("proxy", None))
            return real(transport=httpx.MockTransport(lambda r: httpx.Response(429)), **kw)

        with (
            patch.object(settings, "OPENROUTER_PROXIES", f"{MAIN},{SPARE}"),
            patch.object(openrouter_client.httpx, "AsyncClient", make_client),
        ):
            response = await self.get()

        self.assertEqual(response.status_code, 429)
        self.assertEqual(used, [MAIN])

    async def test_without_proxies_the_environment_decides(self):
        settings_patch, http_patch = self.network("")
        with settings_patch, http_patch:
            response = await self.get()

        self.assertEqual(response.json(), {"via": None})
