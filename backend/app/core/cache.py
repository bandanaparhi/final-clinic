import time
import threading
from typing import Any, Optional

class FastMemoryCache:
    """
    Lightweight, thread-safe in-memory cache with TTL and prefix invalidation.
    Designed to eliminate remote database round-trip latency for frequently read endpoints.
    """
    def __init__(self, default_ttl: float = 60.0):
        self._storage = {}
        self._lock = threading.Lock()
        self.default_ttl = default_ttl

    def get(self, key: str) -> Optional[Any]:
        with self._lock:
            entry = self._storage.get(key)
            if not entry:
                return None
            val, expire_at = entry
            if time.time() > expire_at:
                del self._storage[key]
                return None
            return val

    def set(self, key: str, value: Any, ttl: Optional[float] = None) -> None:
        if ttl is None:
            ttl = self.default_ttl
        expire_at = time.time() + ttl
        with self._lock:
            self._storage[key] = (value, expire_at)

    def invalidate(self, key: str) -> None:
        with self._lock:
            self._storage.pop(key, None)

    def invalidate_prefix(self, prefix: str) -> None:
        with self._lock:
            keys_to_del = [k for k in self._storage if k.startswith(prefix)]
            for k in keys_to_del:
                del self._storage[k]

    def clear(self) -> None:
        with self._lock:
            self._storage.clear()

fast_cache = FastMemoryCache(default_ttl=60.0)

