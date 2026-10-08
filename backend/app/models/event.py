from beanie import Document
from pydantic import BaseModel, Field, EmailStr
from typing import Optional, List
from datetime import datetime, timezone
from enum import Enum
import pymongo

class TicketCategory(BaseModel):
    name: str
    price: float
    total_quantity: int
    available_quantity: int
    description: Optional[str] = None

class Event(Document):
    title: str
    slug: str
    description: str
    category: str  # Music, Art, Food, Wellness, Sports
    venue: str
    address: dict
    start_datetime: datetime
    end_datetime: datetime
    images: List[str] = []
    cover_image: Optional[str] = None
    ticket_categories: List[dict] = []  # TicketCategory embedded
    sku: Optional[str] = None
    is_active: bool = True
    is_featured: bool = False
    organizer: Optional[str] = None
    tags: List[str] = []
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    updated_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

    class Settings:
        name = "events"
        indexes = [
            pymongo.IndexModel([("slug", pymongo.ASCENDING)], unique=True),
            pymongo.IndexModel([("start_datetime", pymongo.ASCENDING)]),
            pymongo.IndexModel([("category", pymongo.ASCENDING)]),
            pymongo.IndexModel([("is_featured", pymongo.DESCENDING)]),
        ]

class TicketStatus(str, Enum):
    pending_payment = "pending_payment"
    active = "active"
    used = "used"
    cancelled = "cancelled"

class Ticket(Document):
    event_id: str
    user_id: str
    category_name: str
    quantity: int
    unit_price: float
    total_price: float
    qr_code: str  # base64 or URL
    ticket_number: str
    status: TicketStatus = TicketStatus.pending_payment
    payment_id: Optional[str] = None
    platform_id: Optional[str] = None      # References Platform._id (or 'organizer')
    allocation_id: Optional[str] = None    # References TicketAllocation._id
    order_id: Optional[str] = None
    attendee_name: str
    attendee_email: EmailStr
    used_at: Optional[datetime] = None
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

    class Settings:
        name = "tickets"
        indexes = [
            pymongo.IndexModel([("event_id", pymongo.ASCENDING)]),
            pymongo.IndexModel([("user_id", pymongo.ASCENDING)]),
            pymongo.IndexModel([("ticket_number", pymongo.ASCENDING)], unique=True),
            pymongo.IndexModel([("platform_id", pymongo.ASCENDING)]),
            pymongo.IndexModel([("allocation_id", pymongo.ASCENDING)]),
            pymongo.IndexModel([("order_id", pymongo.ASCENDING)]),
        ]
