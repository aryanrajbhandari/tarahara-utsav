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
            # Auto-expire audit logs older than 60 days to safeguard MongoDB Free Tier storage
            pymongo.IndexModel(
                [("created_at", pymongo.ASCENDING)],
                expireAfterSeconds=60 * 86400,
                name="audit_logs_created_at_ttl",
            ),
        ]

DEFAULT_URGENT_ALERT = {
    "is_active": True,
    "badge": "URGENT ALERT",
    "message": "Limited passes remaining for upcoming live events & festival shows. Secure your passes now!",
    "link_text": "View Events",
    "link_href": "/events",
}


class AppConfig(Document):
    is_party_palace_section_enabled: bool = True
    is_hotel_section_enabled: bool = True  # legacy alias
    is_ads_enabled: bool = True
    is_top_banner_ads_enabled: bool = True
    top_banner_ad_interval: int = 5
    is_party_palace_vendors_enabled: bool = True
    is_promoted_venues_enabled: bool = True
    is_voting_sponsors_enabled: bool = True
    shipping_fee: float = 150.0
    free_shipping_threshold: float = 2000.0
    promo_modal: Optional[dict] = None
    hero_banner_interval: int = 5
    urgent_alert: Optional[dict] = Field(default_factory=lambda: dict(DEFAULT_URGENT_ALERT))
    updated_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

    class Settings:
        name = "app_config"
