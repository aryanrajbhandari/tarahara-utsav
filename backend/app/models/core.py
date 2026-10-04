from beanie import Document
from pydantic import Field
from typing import Optional
from datetime import datetime, timezone
import pymongo

class AuditLog(Document):
    user_id: Optional[str] = None
    action: str
    resource: str
    resource_id: Optional[str] = None
    changes: Optional[dict] = None
    ip_address: Optional[str] = None
    user_agent: Optional[str] = None
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

    class Settings:
        name = "audit_logs"
        indexes = [
            pymongo.IndexModel([("user_id", pymongo.ASCENDING)]),
            pymongo.IndexModel([("action", pymongo.ASCENDING)]),
            pymongo.IndexModel([("created_at", pymongo.DESCENDING)]),
        ]

class AppConfig(Document):
    is_hotel_section_enabled: bool = True
    shipping_fee: float = 150.0
    free_shipping_threshold: float = 2000.0
    promo_modal: Optional[dict] = None
    updated_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

    class Settings:
        name = "app_config"
