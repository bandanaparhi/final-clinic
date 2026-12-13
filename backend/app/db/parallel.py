"""Run independent read queries at the same time, each on its own connection.

Every query is a full network round trip to the database (~110-180 ms), so an
endpoint that needs eight independent result sets spends most of its time waiting.
Running them concurrently on the autocommit read pool turns N round trips into
roughly one.

Use only for reads whose results are used after the query returns: each task's
session is closed when it finishes, so lazy-loaded relationships or deferred
columns on the returned objects are not available (load what you need up front).
"""
from concurrent.futures import Future, ThreadPoolExecutor
from typing import Any, Callable, Dict

from sqlalchemy.orm import Session

from app.db.session import ReadSessionLocal

_executor = ThreadPoolExecutor(max_workers=8, thread_name_prefix="db-read")


def _run(task: Callable[[Session], Any]) -> Any:
    session = ReadSessionLocal()
    try:
        return task(session)
    finally:
        session.close()


def run_parallel_reads(tasks: Dict[str, Callable[[Session], Any]]) -> Dict[str, Any]:
    """Run `{name: fn(session) -> result}` concurrently and return `{name: result}`.

    A task that raises returns its exception object instead of a result, so the caller
    can keep its own per-query fallback. Use `result_or_raise` to re-raise it.
    """
    futures = {name: _executor.submit(_run, fn) for name, fn in tasks.items()}
    results: Dict[str, Any] = {}
    for name, future in futures.items():
        try:
            results[name] = future.result()
        except Exception as err:  # handed back to the caller, see docstring
            results[name] = err
    return results


def submit_read(task: Callable[[Session], Any]) -> "Future[Any]":
    """Start one read on its own autocommit connection and return its Future.

    Lets an endpoint overlap an independent read with work on its own session (for
    example a write transaction), so the two round trips happen at the same time.
    """
    return _executor.submit(_run, task)


def result_or_raise(results: Dict[str, Any], name: str) -> Any:
    value = results[name]
    if isinstance(value, Exception):
        raise value
    return value
