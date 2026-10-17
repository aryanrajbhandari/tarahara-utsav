from beanie import Document
from pydantic import EmailStr, Field
from typing import Optional
from datetime import datetime, timezone
from enum import Enum
import pymongo

class UserRole(str, Enum):
    customer = "customer"
    admin = "admin"
    palace_owner = "palace_owner"
    hotel_owner = "hotel_owner"  # legacy alias

class User(Document):
    email: EmailStr
    hashed_password: str
    first_name: str
    last_name: str
    phone: Optional[str] = None
    avatar: Optional[str] = None
    # Saved delivery & contact address
    street: Optional[str] = None
    city: Optional[str] = None
    state: Optional[str] = None
    country: Optional[str] = "Nepal"
    zip_code: Optional[str] = None
    role: UserRole = UserRole.customer
    is_active: bool = True
    is_verified: bool = False
    is_approved: bool = True  # Defaults to True for customers, False for hotel owners initially
    pan_doc_url: Optional[str] = None       # Scanned PAN certificate photo
    nagarikta_doc_url: Optional[str] = None # Scanned Nagarikta / NID photo
    refresh_token: Optional[str] = None
    verify_token: Optional[str] = None
    verify_token_expires: Optional[datetime] = None
    reset_token: Optional[str] = None
    reset_token_expires: Optional[datetime] = None
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    updated_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

    class Settings:
        name = "users"
        indexes = [
            pymongo.IndexModel([("email", pymongo.ASCENDING)], unique=True),
            pymongo.IndexModel([("role", pymongo.ASCENDING)]),
        ]
