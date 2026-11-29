"""Sliding-window limits, per process. Enough for a single free-tier instance."""

import time
from collections import deque

from fastapi import Request

from app.core.errors import AppError

WINDOW_SECONDS = 60.0


class RateLimiter:
    def __init__(self, per_client: int, overall: int) -> None:
        self._per_client, self._overall = per_client, overall
        self._clients: dict[str, deque[float]] = {}
        self._all: deque[float] = deque()

    def check(self, client: str) -> None:
        now = time.monotonic()
        if len(self._clients) > 5000:
            self._clients = {
                k: v for k, v in self._clients.items() if v and now - v[-1] < WINDOW_SECONDS
            }
        hits = self._clients.setdefault(client, deque())
        for queue in (hits, self._all):
            while queue and now - queue[0] >= WINDOW_SECONDS:
                queue.popleft()
        if len(hits) >= self._per_client or len(self._all) >= self._overall:
            raise AppError(
                "rate_limited",
                "Too many requests. Please wait a minute and try again.",
                429,
                headers={"Retry-After": "60"},
            )
        hits.append(now)
        self._all.append(now)


def _client_id(request: Request) -> str:
    client = request.client.host if request.client else "unknown"
    if request.app.state.settings.trust_proxy_headers:
        # Spoofable, which is why the overall limit also exists.
        client = request.headers.get("x-forwarded-for", client).split(",")[0].strip()
    return client


def limit_requests(request: Request) -> None:
    request.app.state.limiter.check(_client_id(request))


def limit_chat(request: Request) -> None:
    """Stricter, separate budget: each chat costs Gemini quota."""
    request.app.state.chat_limiter.check(_client_id(request))
