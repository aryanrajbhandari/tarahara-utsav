from beanie import Document
from pydantic import BaseModel, Field
from typing import Optional, List
from datetime import datetime, timezone
import pymongo

class HotelAddress(BaseModel):
    street: str
    city: str
    state: str
    country: str
    zip_code: str
    latitude: Optional[float] = None
    longitude: Optional[float] = None

class Hotel(Document):
    name: str
    slug: str
    description: str
    address: dict  # HotelAddress embedded
    type: str  # Luxury, Boutique, Resort, Villa
    owner_id: Optional[str] = None  # hotel_owner user ID; None = platform-owned (super admin manages)
    amenities: List[str] = []
    images: List[str] = []
    cover_image: Optional[str] = None
    sku: Optional[str] = None
    star_rating: int = 3  # 1-5
    check_in_time: str = "14:00"
    check_out_time: str = "11:00"
    policies: dict = {}
    is_active: bool = True
    is_featured: bool = False
    avg_rating: float = 0.0
    review_count: int = 0
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    updated_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

    class Settings:
        name = "hotels"
        indexes = [
            pymongo.IndexModel([("slug", pymongo.ASCENDING)], unique=True),
            pymongo.IndexModel([("type", pymongo.ASCENDING)]),
            pymongo.IndexModel([("is_featured", pymongo.DESCENDING)]),
            pymongo.IndexModel([("owner_id", pymongo.ASCENDING)]),
        ]

class Room(Document):
    hotel_id: str
    name: str
    room_number: str
    type: str  # Standard, Deluxe, Suite, Presidential
    description: str
    amenities: List[str] = []
    images: List[str] = []
    max_guests: int = 2
    base_price: float
    weekend_price: Optional[float] = None
    size_sqm: Optional[float] = None
    bed_type: Optional[str] = None
    floor: Optional[int] = None
    is_available: bool = True
    booked_nights: List[str] = []  # "YYYY-MM-DD" nights claimed by active bookings (atomic guard)
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

    class Settings:
        name = "rooms"
        indexes = [
            pymongo.IndexModel([("hotel_id", pymongo.ASCENDING)]),
            pymongo.IndexModel([("is_available", pymongo.ASCENDING)]),
        ]
