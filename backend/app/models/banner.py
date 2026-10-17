from beanie import Document
from pydantic import Field
from typing import Optional
from datetime import datetime, timezone
import pymongo


class HeroBanner(Document):
    title: Optional[str] = None
    subtitle: Optional[str] = None
    eyebrow: Optional[str] = None
    image_url: str
    mobile_image_url: Optional[str] = None
    cta_text: Optional[str] = None
    cta_link: Optional[str] = None
    priority: int = 1
    is_active: bool = True
    event_id: Optional[str] = None
    event_date: Optional[datetime] = None
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    updated_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

    class Settings:
        name = "hero_banners"
        indexes = [
            pymongo.IndexModel([("is_active", pymongo.ASCENDING)]),
            pymongo.IndexModel([("priority", pymongo.DESCENDING)]),
            pymongo.IndexModel([("created_at", pymongo.DESCENDING)]),
        ]
