import asyncio
from contextlib import asynccontextmanager
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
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
