import time
import threading
from typing import Any, Optional

from app.core.date_ranges import ist_today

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
            val, expire_at, day = entry
            # Many results depend on "today" (expiry status, today's revenue), so an
            # entry from an earlier calendar day is never served.
            if time.time() > expire_at or day != ist_today():
                del self._storage[key]
                return None
            return val

    def set(self, key: str, value: Any, ttl: Optional[float] = None) -> None:
        if ttl is None:
            ttl = self.default_ttl
        expire_at = time.time() + ttl
        with self._lock:
            self._storage[key] = (value, expire_at, ist_today())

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

# Read caches can live long: SyncOnWriteMiddleware (app/main.py) drops every cache a
# successful write can affect, so entries never outlive the data they show.
# The TTL only bounds staleness from changes made outside the API (scripts, SQL console).
READ_CACHE_TTL = 600.0  # seconds

fast_cache = FastMemoryCache(default_ttl=READ_CACHE_TTL)

# Which cached reads (key prefixes) a write under each API section can change.
# Writes reach across domains, so each entry lists every table the section writes to:
#   appointments  books patients (new UHIDs, updated details) and appointments
#   consultations completes appointments, books follow-ups (APT-FU-...)
#   billing       registers walk-in patients, deducts pharmacy stock, links follow-ups
#   pharmacy      dispensing creates pharmacy invoices and walk-in patients
#   doctors       doctor names appear on appointments; doctors link to user accounts
#   users         user accounts link to doctor profiles; role and permission lists
#   patients      deleting a patient removes their appointments, invoices, dispensing
# The dashboard figures depend on everything. A section not listed here (a new one)
# clears the whole cache, which is always safe.
ALL_CACHES = None
WRITE_INVALIDATES = {
    "appointments": ("appointments", "patients", "dashboard"),
    "consultations": ("appointments", "patients", "dashboard"),
    "billing": ("billing", "patients", "pharmacy", "appointments", "dashboard"),
    "invoices": ("billing", "patients", "pharmacy", "appointments", "dashboard"),
    "pharmacy": ("pharmacy", "billing", "patients", "dashboard"),
    "doctors": ("doctors", "users", "appointments", "dashboard"),
    "users": ("users", "roles", "doctors", "dashboard"),
    "services": ("dashboard",),
    "lab-tests": ("dashboard",),
    "patients": ALL_CACHES,
}


def invalidate_for_write(section: str) -> None:
    """Drop the cached reads that a successful write under `section` can affect."""
    prefixes = WRITE_INVALIDATES.get(section, ALL_CACHES)
    if prefixes is ALL_CACHES:
        fast_cache.clear()
        return
    for prefix in prefixes:
        fast_cache.invalidate_prefix(prefix + ":")

