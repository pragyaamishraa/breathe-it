"""In-memory TTL cache that merges identical in-flight loads and can serve stale data."""

import asyncio
import time
from collections import OrderedDict
from collections.abc import Awaitable, Callable, Hashable
from dataclasses import dataclass
from typing import Generic, TypeVar

from app.core.errors import AppError

T = TypeVar("T")


@dataclass(frozen=True)
class Cached(Generic[T]):
    value: T
    stored_at: float  # unix seconds
    stale: bool = False


class AsyncTTLCache(Generic[T]):
    def __init__(
        self,
        ttl: float,
        max_stale: float = 0,
        max_entries: int = 500,
        failure_ttl: float = 0,
        clock: Callable[[], float] = time.time,
    ) -> None:
        self._ttl, self._max_stale, self._max = ttl, max_stale, max_entries
        self._failure_ttl = failure_ttl
        self._clock = clock
        self._data: OrderedDict[Hashable, Cached[T]] = OrderedDict()
        self._inflight: dict[Hashable, asyncio.Task[Cached[T]]] = {}
        self._failures: OrderedDict[Hashable, tuple[AppError, float]] = OrderedDict()

    async def get(self, key: Hashable, load: Callable[[], Awaitable[T]]) -> Cached[T]:
        entry = self._data.get(key)
        if entry and self._clock() - entry.stored_at < self._ttl:
            return entry
        failure = self._failures.get(key)
        if failure:
            self._failures.move_to_end(key)
            error, expires_at = failure
            if self._clock() < expires_at:
                if entry and self._clock() - entry.stored_at < self._ttl + self._max_stale:
                    return Cached(entry.value, entry.stored_at, stale=True)
                raise error
            self._failures.pop(key, None)
        task = self._inflight.get(key)
        if task is None:
            task = asyncio.create_task(self._load(key, load))
            self._inflight[key] = task
            task.add_done_callback(lambda _: self._inflight.pop(key, None))
        try:
            # shield: one caller disconnecting must not cancel the shared load
            return await asyncio.shield(task)
        except AppError:
            if entry and self._clock() - entry.stored_at < self._ttl + self._max_stale:
                return Cached(entry.value, entry.stored_at, stale=True)
            raise

    async def _load(self, key: Hashable, load: Callable[[], Awaitable[T]]) -> Cached[T]:
        try:
            value = await load()
        except AppError as error:
            retry_after = (error.headers or {}).get("Retry-After")
            try:
                retry_after_seconds = max(0.0, float(retry_after)) if retry_after else 0.0
            except ValueError:
                retry_after_seconds = 0.0
            cooldown = max(self._failure_ttl, retry_after_seconds)
            if cooldown:
                self._failures[key] = (error, self._clock() + cooldown)
                self._failures.move_to_end(key)
                while len(self._failures) > self._max:
                    self._failures.popitem(last=False)
            raise
        entry = Cached(value, self._clock())
        self._failures.pop(key, None)
        self._data[key] = entry
        self._data.move_to_end(key)
        while len(self._data) > self._max:
            self._data.popitem(last=False)
        return entry
