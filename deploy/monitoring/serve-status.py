"""Serve the last successful probe timestamps through the internal Docker network."""

import json
import time
from http import HTTPStatus
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.error import URLError
from urllib.request import ProxyHandler, build_opener

STATUS_DIR = Path("/srv/status")
MAX_AGE = {"postgres": 7 * 60, "openrouter": 47 * 60}
API_HEALTH = "http://api:8000/health"


def probe_is_fresh(probe: str) -> bool:
    try:
        checked_at = int((STATUS_DIR / probe).read_text(encoding="ascii"))
    except (OSError, ValueError):
        return False
    return checked_at > 0 and 0 <= time.time() - checked_at <= MAX_AGE[probe]


def api_is_healthy() -> bool:
    try:
        with build_opener(ProxyHandler({})).open(API_HEALTH, timeout=1) as response:
            return response.status == HTTPStatus.OK and json.loads(response.read(256)) == {"status": "ok"}
    except (URLError, OSError, ValueError):
        return False


class StatusHandler(BaseHTTPRequestHandler):
    def do_GET(self) -> None:
        self.serve_status(send_body=True)

    def do_HEAD(self) -> None:
        self.serve_status(send_body=False)

    def serve_status(self, *, send_body: bool) -> None:
        path = self.path.partition("?")[0]
        probe = path.removeprefix("/_health/")
        if path != f"/_health/{probe}" or (probe not in MAX_AGE and probe != "backend"):
            self.send_error(HTTPStatus.NOT_FOUND)
            return

        if probe == "backend":
            checks = {"api": api_is_healthy(), "postgres": probe_is_fresh("postgres")}
        else:
            checks = {probe: probe_is_fresh(probe)}
        failed = [name for name, healthy in checks.items() if not healthy]
        status = HTTPStatus.SERVICE_UNAVAILABLE if failed else HTTPStatus.OK
        body = f"unavailable: {', '.join(failed)}\n".encode("ascii") if failed else b"SVOD_MONITOR_READY\n"
        self.send_response_only(status)
        self.send_header("Content-Type", "text/plain; charset=utf-8")
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        if send_body:
            self.wfile.write(body)

    def log_message(self, format: str, *args: object) -> None:
        # Health polling is already logged by the external monitor.
        pass


if __name__ == "__main__":
    with ThreadingHTTPServer(("0.0.0.0", 8080), StatusHandler) as server:
        server.serve_forever()
