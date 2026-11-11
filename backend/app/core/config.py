from typing import List, Union
from pydantic import AnyHttpUrl, validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    PROJECT_NAME: str = "New Life Clinic Management System API"
    API_V1_STR: str = "/api/v1"
    ENVIRONMENT: str = "development"
    DEBUG: bool = True

    # CORS Origins
    BACKEND_CORS_ORIGINS: List[str] = [
        "http://localhost:3000",
        "http://127.0.0.1:3000",
        "https://clinic.drabhishekanand.co.in",
        "http://clinic.drabhishekanand.co.in",
    ]

    @validator("BACKEND_CORS_ORIGINS", pre=True)
    def assemble_cors_origins(cls, v: Union[str, List[str]]) -> List[str]:
        if isinstance(v, str):
            if not v or v.strip() == "*":
                return ["*"]
            if v.startswith("[") and v.endswith("]"):
                import json
                try:
                    return json.loads(v)
                except Exception:
                    pass
            return [i.strip() for i in v.split(",") if i.strip()]
        elif isinstance(v, list):
            return v
        return ["*"]

    # Database
    DATABASE_URL: str = "sqlite:///./clinic.db"

    @validator("DATABASE_URL", pre=True)
    def fix_postgres_dialect(cls, v: str) -> str:
        if v and v.startswith("postgres://"):
            return v.replace("postgres://", "postgresql://", 1)
        return v

    # Security & Authentication
    SECRET_KEY: str = "arogya-clinic-secure-jwt-secret-key-production-2026-auth-token-super-secret-key"
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 720
    REFRESH_TOKEN_EXPIRE_DAYS: int = 14

    # Initial Super Admin Setup (One-time secure initialization)
    INITIAL_SUPER_ADMIN_USERNAME: str = "jitu@gmail.com"
    INITIAL_SUPER_ADMIN_EMAIL: str = "jitu@gmail.com"
    INITIAL_SUPER_ADMIN_PASSWORD: str = "jitu2005"
    INITIAL_SUPER_ADMIN_NAME: str = "Jitu (Super Admin)"

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        case_sensitive=True,
        extra="ignore"
    )


settings = Settings()
