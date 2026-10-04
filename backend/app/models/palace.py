from beanie import Document
from pydantic import BaseModel, Field
from typing import Optional, List
from datetime import datetime, timezone
import pymongo

class PalaceAddress(BaseModel):
    street: str
    city: str
    state: str
    country: str = "Nepal"
    zip_code: str
    latitude: Optional[float] = None
    longitude: Optional[float] = None

class PartyPalace(Document):
    name: str
    slug: str
    description: str
    address: dict  # PalaceAddress embedded
    type: str = "Party Palace"  # Party Palace, Banquet Hall, Celebration Lawn, Marriage Palace, Convention Center
    owner_id: Optional[str] = None  # palace_owner user ID; None = platform-owned
    amenities: List[str] = []
    images: List[str] = []
    cover_image: Optional[str] = None
    sku: Optional[str] = None
    capacity: int = 500  # Total guest capacity
    event_start_time: str = "09:00 AM"
    event_end_time: str = "11:00 PM"
    catering_policy: str = "In-house & Outside Catering Permitted"
    policies: dict = {}
    is_active: bool = True
    is_featured: bool = False
    avg_rating: float = 0.0
    review_count: int = 0
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    updated_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

    class Settings:
        name = "party_palaces"
        indexes = [
            pymongo.IndexModel([("slug", pymongo.ASCENDING)], unique=True),
            pymongo.IndexModel([("type", pymongo.ASCENDING)]),
            pymongo.IndexModel([("is_featured", pymongo.DESCENDING)]),
            pymongo.IndexModel([("owner_id", pymongo.ASCENDING)]),
        ]

class BanquetHall(Document):
    palace_id: str
    name: str
    hall_number: Optional[str] = None
    type: str = "Grand Banquet Hall"  # Grand Banquet Hall, AC Dining Hall, Open Celebration Lawn, Marriage Mandap Lawn, Rooftop Terrace Hall, Mini Party Hall
    description: str
    amenities: List[str] = []
    images: List[str] = []
    max_guests: int = 250
    base_price: float
    weekend_price: Optional[float] = None
    size_sqm: Optional[float] = None
    shift_type: Optional[str] = "Full Day"  # Day Shift, Night Shift, Full Day
    is_available: bool = True
    booked_nights: List[str] = []  # "YYYY-MM-DD" event dates claimed by active bookings
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

    class Settings:
        name = "banquet_halls"
        indexes = [
            pymongo.IndexModel([("palace_id", pymongo.ASCENDING)]),
            pymongo.IndexModel([("is_available", pymongo.ASCENDING)]),
        ]

# Aliases for backward compatibility during codebase migration
Hotel = PartyPalace
Room = BanquetHall
