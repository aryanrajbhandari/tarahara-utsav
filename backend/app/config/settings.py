from pydantic_settings import BaseSettings, SettingsConfigDict
from pydantic import AnyHttpUrl, model_validator, field_validator
from typing import List, Union


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=(".env", "backend/.env"),
        env_file_encoding="utf-8",
        case_sensitive=True,
        extra="ignore",
    )

    # ── App ─────────────────────────────────────
    APP_NAME: str = "TaraHarAutsav"
    ENV: str = "development"
    DEBUG: bool = False
    SECRET_KEY: str = "51b32d29e7cc44238e833446c6fa3ee9713c7bb61ad3e0c034b7f8e3f9468903"

    # ── MongoDB ──────────────────────────────────
    MONGODB_URL: str = "mongodb://localhost:27017/taraharautsav"
    DB_NAME: str = "taraharautsav"

    # ── JWT ──────────────────────────────────────
    JWT_SECRET: str = "b6540c7490b4d4554b4c4059d9a1f267a14e9f7ea510cb1050e82c5a085b3bc7"
    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 30
    REFRESH_TOKEN_EXPIRE_DAYS: int = 7

    # ── CORS ─────────────────────────────────────
    ALLOWED_ORIGINS: Union[List[str], str] = ["http://localhost:3000"]
    ALLOWED_HOSTS: Union[List[str], str] = ["localhost", "127.0.0.1", "*.onrender.com"]
    TRUST_PROXY_HEADERS: bool = True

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
    EMAIL_FROM: str = "noreply@taraharautsav.com"
    EMAIL_FROM_NAME: str = "TaraHara Utsav"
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

    # ── Cloudinary (image hosting) ───────────────
    CLOUDINARY_CLOUD_NAME: str = ""
    CLOUDINARY_API_KEY: str = ""
    CLOUDINARY_API_SECRET: str = ""

    # ── Rate limiting ────────────────────────────
    RATE_LIMIT_REQUESTS: int = 100
    RATE_LIMIT_WINDOW: int = 60  # seconds

    @model_validator(mode="after")
    def validate_production_settings(self) -> "Settings":
        if self.ENV == "production":
            default_secret = "51b32d29e7cc44238e833446c6fa3ee9713c7bb61ad3e0c034b7f8e3f9468903"
            default_jwt = "b6540c7490b4d4554b4c4059d9a1f267a14e9f7ea510cb1050e82c5a085b3bc7"
            if self.SECRET_KEY == default_secret or len(self.SECRET_KEY) < 32:
                raise ValueError("SECRET_KEY must be a secure random string (at least 32 characters) in production")
            if self.JWT_SECRET == default_jwt or len(self.JWT_SECRET) < 32:
                raise ValueError("JWT_SECRET must be a secure random string (at least 32 characters) in production")
        return self


settings = Settings()
