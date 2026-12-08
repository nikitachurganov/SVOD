"""Test package setup: runs before any test module imports the app.

- ``OPENROUTER_API_KEY`` is required by the app settings; tests never talk to OpenRouter,
  so a placeholder lets them run without a real key (locally and in CI).
- Outgoing connections are refused: a test that forgets to mock httpx fails loudly
  instead of quietly calling a real service.
"""

from __future__ import annotations

import os
import socket

os.environ.setdefault("OPENROUTER_API_KEY", "test-key-not-used")

_LOCAL_HOSTS = {"localhost", "127.0.0.1", "::1"}
_real_connect = socket.socket.connect
_real_connect_ex = socket.socket.connect_ex


def _check(address) -> None:
    if isinstance(address, tuple) and address and address[0] not in _LOCAL_HOSTS:
        raise RuntimeError(f"Tests must not use the network (tried to connect to {address[0]})")


def _guarded_connect(self, address):
    _check(address)
    return _real_connect(self, address)


def _guarded_connect_ex(self, address):
    _check(address)
    return _real_connect_ex(self, address)


socket.socket.connect = _guarded_connect
socket.socket.connect_ex = _guarded_connect_ex
