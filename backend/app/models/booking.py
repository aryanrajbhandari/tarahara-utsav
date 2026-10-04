from beanie import Document
from pydantic import Field
from typing import Optional
from datetime import datetime, timezone
from enum import Enum
import pymongo

class BookingStatus(str, Enum):
    pending = "pending"
    confirmed = "confirmed"
    cancelled = "cancelled"
    completed = "completed"

class Booking(Document):
    user_id: str
    palace_id: Optional[str] = None
    hall_id: Optional[str] = None
    hotel_id: Optional[str] = None  # legacy alias
    room_id: Optional[str] = None   # legacy alias
    event_type: Optional[str] = None
    check_in: datetime
    check_out: datetime
    guests: int
    nights: int
    base_price: float
    total_price: float
    status: BookingStatus = BookingStatus.pending
    payment_id: Optional[str] = None
    special_requests: Optional[str] = None
    cancellation_reason: Optional[str] = None
    cancelled_at: Optional[datetime] = None
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    updated_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

    class Settings:
        name = "bookings"
        indexes = [
            pymongo.IndexModel([("user_id", pymongo.ASCENDING)]),
            pymongo.IndexModel([("room_id", pymongo.ASCENDING), ("check_in", pymongo.ASCENDING)]),
            pymongo.IndexModel([("status", pymongo.ASCENDING)]),
        ]
