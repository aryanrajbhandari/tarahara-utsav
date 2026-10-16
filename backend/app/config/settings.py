import secrets
from pathlib import Path
from pydantic_settings import BaseSettings, SettingsConfigDict
from pydantic import AnyHttpUrl, model_validator, field_validator, Field
from typing import List, Union, Optional

# Absolute path to backend directory (ensures .env is found under Phusion Passenger)
BASE_DIR = Path(__file__).resolve().parent.parent.parent
ENV_FILE = BASE_DIR / ".env"


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=(str(ENV_FILE), ".env", "backend/.env"),
        env_file_encoding="utf-8",
        case_sensitive=True,
        extra="ignore",
    )

    # ── App ─────────────────────────────────────
    APP_NAME: str = "KrazyNepal"
    ENV: str = "development"
    DEBUG: bool = False
    SECRET_KEY: str = Field(default_factory=lambda: secrets.token_hex(32))

    # ── MongoDB (Atlas) ──────────────────────────
    MONGODB_URL: str = "mongodb://localhost:27017/krazynepal"
    DB_NAME: str = "krazynepal"
    MONGODB_MAX_POOL_SIZE: int = 10
    MONGODB_MIN_POOL_SIZE: int = 1
    MONGODB_MAX_IDLE_TIME_MS: int = 45000

    # ── Background Worker Control ───────────────
    ENABLE_INVENTORY_EXPIRY_LOOP: bool = False

    # ── JWT ──────────────────────────────────────
    JWT_SECRET: str = Field(default_factory=lambda: secrets.token_hex(32))
    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 30
    REFRESH_TOKEN_EXPIRE_DAYS: int = 7

    # ── CORS ─────────────────────────────────────
    ALLOWED_ORIGINS: Union[List[str], str] = [
        "http://localhost:3000",
        "https://krazynepal.vercel.app",
    ]
    ALLOWED_ORIGIN_REGEX: Optional[str] = r"^https:\/\/.*\.vercel\.app$"
    ALLOWED_HOSTS: Union[List[str], str] = ["*"]
    TRUST_PROXY_HEADERS: bool = True

    @field_validator(
        "MONGODB_URL",
        "DB_NAME",
        "CONNECTIPS_MERCHANT_ID",
        "CONNECTIPS_USER_ID",
        "CONNECTIPS_APP_NAME",
        "CONNECTIPS_LOGIN_URL",
        "CONNECTIPS_VALIDATION_URL",
        "CONNECTIPS_BASIC_AUTH_USER",
        "CONNECTIPS_BASIC_AUTH_PASS",
        "CONNECTIPS_CERT_PASSWORD",
        "CONNECTIPS_CERT_BASE64",
        mode="before",
    )
    @classmethod
    def strip_config_strings(cls, v):
        if isinstance(v, str):
            return v.strip().strip("'\"")
        return v

    @field_validator("ALLOWED_ORIGINS", "ALLOWED_HOSTS", mode="after")
    @classmethod
    def parse_str_or_list(cls, v):
        if isinstance(v, str):
            v = v.strip()
            if v.startswith("[") and v.endswith("]"):
                import json
                try:
                    return json.loads(v)
                except Exception:
                    pass
            return [x.strip() for x in v.split(",") if x.strip()]
        return v

    # ── Email (Brevo / Resend) ──────────────────────────
    BREVO_API_KEY: str = ""
    RESEND_API_KEY: str = ""
    EMAIL_FROM: str = "noreply@krazynepal.com"
    EMAIL_FROM_NAME: str = "Krazy Nepal"
    APP_URL: str = "http://localhost:3000"

    # ── ConnectIPS ───────────────────────────────
    CONNECTIPS_MERCHANT_ID: str = ""
    CONNECTIPS_USER_ID: str = ""
    CONNECTIPS_APP_NAME: str = ""
    CONNECTIPS_LOGIN_URL: str = "https://login.connectips.com/connectipswebgw/loginpage"
    CONNECTIPS_VALIDATION_URL: str = "https://login.connectips.com/connectipswebws/api/creditor/validatetxn"
    CONNECTIPS_BASIC_AUTH_USER: str = ""
    CONNECTIPS_BASIC_AUTH_PASS: str = ""
    CONNECTIPS_CERT_PATH: str = "AMAAD.pfx"
    CONNECTIPS_CERT_PASSWORD: str = ""
    CONNECTIPS_CERT_BASE64: str = ""

    # ── Cloudinary (image hosting) ───────────────
    CLOUDINARY_CLOUD_NAME: str = ""
    CLOUDINARY_API_KEY: str = ""
    CLOUDINARY_API_SECRET: str = ""
    CLOUDINARY_URL: str = ""

    # ── Rate limiting ────────────────────────────
    RATE_LIMIT_REQUESTS: int = 100
    RATE_LIMIT_WINDOW: int = 60  # seconds

    @model_validator(mode="after")
    def validate_production_settings(self) -> "Settings":
        if self.ENV == "production":
            if not self.SECRET_KEY or len(self.SECRET_KEY) < 32:
                raise ValueError("SECRET_KEY must be a secure random string (at least 32 characters) in production")
            if not self.JWT_SECRET or len(self.JWT_SECRET) < 32:
                raise ValueError("JWT_SECRET must be a secure random string (at least 32 characters) in production")
        return self


settings = Settings()
