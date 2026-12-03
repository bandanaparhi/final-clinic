import asyncio
import json
import logging
import time
from contextlib import asynccontextmanager
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse

from app.core.config import settings
from app.core.realtime import realtime_manager
from app.db.base import Base
from app.db.session import engine, SessionLocal
from app.db.init_db import init_db
from app.api.v1.router import api_router


@asynccontextmanager
async def lifespan(app: FastAPI):
    """
    Application lifespan context:
    - Creates database tables on startup if they don't exist.
    - Seeds initial clinic dataset (doctors, patients, medicines, services, appointments).
    """
    # Create tables
    Base.metadata.create_all(bind=engine)
    
    # Seed data
    db = SessionLocal()
    try:
        init_db(db)
    finally:
        db.close()
        
    # Register running loop for realtime broadcasting
    try:
        realtime_manager.set_loop(asyncio.get_running_loop())
    except Exception:
        pass

    yield


app = FastAPI(
    title=settings.PROJECT_NAME,
    description="Production-grade RESTful API backend for Arogya Clinic Management System & Outpatient Department (OPD) built with FastAPI, SQLAlchemy, and Pydantic.",
    version="1.0.0",
    docs_url="/docs",
    redoc_url="/redoc",
    openapi_url=f"{settings.API_V1_STR}/openapi.json",
    lifespan=lifespan,
)

# Compress larger JSON responses before they leave FastAPI. Browsers advertise
# gzip support automatically; the middleware skips small/already encoded data.
app.add_middleware(GZipMiddleware, minimum_size=500, compresslevel=5)

_perf_logger = logging.getLogger("clinic.api.performance")
_perf_window_started = time.monotonic()
_perf_window = {}


class ApiPerformanceMiddleware:
    """Count response bytes at ASGI send time without wrapping response iterators."""

    def __init__(self, app):
        self.app = app

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return

        started = time.perf_counter()
        response_bytes = 0
        status_code = 500

        async def measured_send(message):
            nonlocal response_bytes, status_code
            if message["type"] == "http.response.start":
                status_code = message["status"]
            elif message["type"] == "http.response.body":
                response_bytes += len(message.get("body", b""))
            await send(message)
            if message["type"] == "http.response.body" and not message.get("more_body", False):
                route = scope.get("route")
                route_name = getattr(route, "path", "unmatched")
                method = scope.get("method", "GET")
                key = f"{method} {route_name} {status_code}"
                item = _perf_window.setdefault(key, {"requests": 0, "response_bytes": 0, "total_ms": 0.0})
                item["requests"] += 1
                item["response_bytes"] += response_bytes
                item["total_ms"] += round((time.perf_counter() - started) * 1000, 1)

                global _perf_window_started
                now = time.monotonic()
                if now - _perf_window_started >= 60:
                    _perf_logger.info("api_performance_window %s", json.dumps({"window_seconds": round(now - _perf_window_started), "routes": _perf_window}, separators=(",", ":")))
                    _perf_window.clear()
                    _perf_window_started = now

        await self.app(scope, receive, measured_send)


app.add_middleware(ApiPerformanceMiddleware)

# Set up CORS middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.BACKEND_CORS_ORIGINS,
    allow_origin_regex=r"https://.*\.vercel\.app",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Global Request Validation Exception Handler
@app.exception_handler(RequestValidationError)
async def validation_exception_handler(request: Request, exc: RequestValidationError):
    errors = exc.errors()
    error_messages = []
    sanitized_errors = []
    for err in errors:
        loc = " -> ".join(str(l) for l in err.get("loc", []) if l != "body")
        msg = str(err.get("msg", "Invalid value"))
        error_messages.append(f"{loc}: {msg}" if loc else msg)
        sanitized_errors.append({
            "loc": [str(l) for l in err.get("loc", [])],
            "msg": msg,
            "type": str(err.get("type", "")),
        })
    readable_detail = "; ".join(error_messages)
    print(f"Validation error on {request.method} {request.url}: {readable_detail}")

    origin = request.headers.get("origin") or "*"
    headers = {
        "Access-Control-Allow-Origin": origin,
        "Access-Control-Allow-Credentials": "true",
        "Access-Control-Allow-Headers": "*",
        "Access-Control-Allow-Methods": "*",
    }
    return JSONResponse(
        status_code=422,
        headers=headers,
        content={
            "detail": readable_detail,
            "errors": sanitized_errors,
        },
    )

# Global Unhandled Exception Handler (surfaces exact error and stack trace instead of silent 500)
@app.exception_handler(Exception)
async def global_unhandled_exception_handler(request: Request, exc: Exception):
    import traceback
    err_tb = traceback.format_exc()
    print(f"Unhandled 500 Error on {request.method} {request.url}: {exc}\n{err_tb}")

    origin = request.headers.get("origin") or "*"
    headers = {
        "Access-Control-Allow-Origin": origin,
        "Access-Control-Allow-Credentials": "true",
        "Access-Control-Allow-Headers": "*",
        "Access-Control-Allow-Methods": "*",
    }
    return JSONResponse(
        status_code=500,
        headers=headers,
        content={
            "detail": str(exc),
            "type": type(exc).__name__,
            "traceback": err_tb,
        },
    )

# Include API v1 Router
app.include_router(api_router, prefix=settings.API_V1_STR)


@app.api_route("/", methods=["GET", "HEAD"], tags=["Health Check"])
def root():
    return {
        "app": settings.PROJECT_NAME,
        "status": "online",
        "version": "1.0.0",
        "environment": settings.ENVIRONMENT,
        "docs": "/docs",
        "api_v1": settings.API_V1_STR,
    }


@app.api_route("/health", methods=["GET", "HEAD"], tags=["Health Check"])
def health_check():
    return {"status": "healthy"}
