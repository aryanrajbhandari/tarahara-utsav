from beanie import Document
from pydantic import Field
from typing import Optional, List
from datetime import datetime, timezone
import pymongo

class Review(Document):
    user_id: str
    target_id: str  # hotel_id, event_id, or product_id
    target_type: str  # "hotel", "event", "product"
    rating: int  # 1-5
    title: Optional[str] = None
    body: str
    images: List[str] = []
    is_approved: bool = True
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

    class Settings:
        name = "reviews"
        indexes = [
            pymongo.IndexModel([("target_id", pymongo.ASCENDING), ("target_type", pymongo.ASCENDING)]),
            pymongo.IndexModel([("user_id", pymongo.ASCENDING)]),
        ]
