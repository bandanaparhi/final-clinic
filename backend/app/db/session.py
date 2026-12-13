import time
from typing import Generator

from fastapi import Request
from sqlalchemy import create_engine, event, exc
from sqlalchemy.engine import make_url
from sqlalchemy.orm import sessionmaker, Session

from app.core.config import settings

db_url = settings.DATABASE_URL
if db_url.startswith("postgres://"):
    db_url = db_url.replace("postgres://", "postgresql://", 1)

# Every database round trip crosses the Pacific (~110-180 ms), so the pools below are
# tuned to avoid round trips that do no useful work:
#
# 1. No health check on every checkout. `pool_pre_ping=True` cost one extra round trip per
#    request. Instead a connection is pinged only when it has sat unused for a while (the
#    case where the network or pooler may have dropped it), and a dead one is replaced
#    transparently.
# 2. Read-only requests (GET/HEAD/OPTIONS) use autocommit connections. A normal
#    transaction adds BEGIN before the first query and ROLLBACK when the connection is
#    returned: two round trips that a read doesn't need. Writes keep full transactions
#    (and the deferred foreign keys, which are checked at COMMIT).
#
# The two pools are separate so autocommit never has to be switched on and off per
# request (switching back costs another round trip).
IDLE_PING_AFTER_SECONDS = 60


def _ping_connections_after_idle(engine) -> None:
    @event.listens_for(engine, "checkin")
    def _remember_last_use(dbapi_connection, connection_record):
        connection_record.info["last_used"] = time.monotonic()

    @event.listens_for(engine, "checkout")
    def _ping_if_idle(dbapi_connection, connection_record, connection_proxy):
        last_used = connection_record.info.get("last_used")
        if last_used is not None and time.monotonic() - last_used < IDLE_PING_AFTER_SECONDS:
            return
        try:
            cursor = dbapi_connection.cursor()
            cursor.execute("SELECT 1")
            cursor.close()
        except Exception as err:
            # Tells the pool to discard this connection and retry with a new one.
            raise exc.DisconnectionError() from err


if db_url.startswith("sqlite"):
    connect_args = {"check_same_thread": False}
    engine = create_engine(db_url, connect_args=connect_args, echo=False)
    read_engine = engine
else:
    connect_args = {
        "connect_timeout": 10,
        "keepalives": 1,
        "keepalives_idle": 30,
        "keepalives_interval": 10,
        "keepalives_count": 5,
    }
    # psycopg2 sends an executemany UPDATE/DELETE as one statement (one round trip) per
    # row. "values_plus_batch" pages them through execute_batch: one round trip per 100
    # rows, e.g. all batches and all medicines of a sale in one UPDATE each. INSERTs are
    # batched in either mode. Only psycopg2 knows this option.
    write_engine_options = (
        {"executemany_mode": "values_plus_batch"}
        if make_url(db_url).get_driver_name() == "psycopg2"
        else {}
    )
    # Writes (POST/PUT/PATCH/DELETE), startup and background jobs.
    engine = create_engine(
        db_url,
        connect_args=connect_args,
        **write_engine_options,
        pool_recycle=1800,
        pool_size=5,
        max_overflow=15,
        pool_use_lifo=True,  # reuse the most recent connection; idle extras age out
        echo=False,
    )
    # Reads. Connections stay in autocommit mode for their whole life.
    read_engine = create_engine(
        db_url,
        connect_args=connect_args,
        isolation_level="AUTOCOMMIT",
        pool_recycle=1800,
        pool_size=10,
        max_overflow=15,
        pool_use_lifo=True,
        echo=False,
    )
    _ping_connections_after_idle(engine)
    _ping_connections_after_idle(read_engine)

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
ReadSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=read_engine)

READ_ONLY_METHODS = {"GET", "HEAD", "OPTIONS"}


def get_db(request: Request) -> Generator[Session, None, None]:
    """
    Database session for one request, shared by the endpoint and its dependencies.

    GET requests get an autocommit session: no BEGIN/ROLLBACK round trips. A GET that
    does write something (a few seed or link-up steps do) still works, each statement
    committing on its own. Every other method gets a normal transactional session.
    """
    factory = ReadSessionLocal if request.method in READ_ONLY_METHODS else SessionLocal
    db = factory()
    try:
        yield db
    finally:
        db.close()
