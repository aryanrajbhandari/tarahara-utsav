"""
Ticket Allocation & Platform Models — KrazyNepal

Implements Option 2: Separate Ticket Allocations architecture.
Allows organizers to allocate ticket inventory per category to distinct selling platforms,
and track sales, inventory, commissions, and organizer payouts independently.
"""

from beanie import Document
from pydantic import Field, EmailStr
from typing import Optional
from datetime import datetime, timezone
from enum import Enum
import hashlib
import secrets
import pymongo


ORGANIZER_PLATFORM_SLUG = "organizer"
LEGACY_PLATFORM_SLUG = "organizer"


def generate_platform_api_key() -> str:
    """Generate a high-entropy secret API key for external platforms."""
    return f"kn_live_{secrets.token_urlsafe(32)}"


def hash_api_key(api_key: str) -> str:
    """Hash an API key using SHA-256 for secure database lookup."""
    return hashlib.sha256(api_key.strip().encode("utf-8")).hexdigest()


class AllocationStatus(str, Enum):
    active = "active"
    paused = "paused"
    depleted = "depleted"


class Platform(Document):
    """
    Selling Platform / Partner.
    Represents an authorized sales channel (e.g. MyPlatform, OtherPlatform, or the Organizer direct portal).
    """
    name: str
    slug: str
    description: Optional[str] = None
    contact_email: Optional[EmailStr] = None
    commission_rate: float = 0.0  # Decimal percentage, e.g. 0.05 for 5%
    api_key_hash: Optional[str] = None  # SHA-256 hash of API key
    is_active: bool = True
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    updated_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

    class Settings:
        name = "platforms"
        indexes = [
            pymongo.IndexModel([("slug", pymongo.ASCENDING)], unique=True),
            pymongo.IndexModel([("is_active", pymongo.ASCENDING)]),
            pymongo.IndexModel([("api_key_hash", pymongo.ASCENDING)]),
        ]


class TicketAllocation(Document):
    """
    Ticket Allocation per Event, per Category, per Platform.
    
    Guarantees strict platform inventory isolation:
    Platform A cannot consume from Platform B's quota.
    
    Counters:
    - allocated_quantity: total capacity granted to this platform for this category.
    - sold_quantity: total units sold (authoritative counter).
    - remaining_quantity: units currently available (allocated_quantity - sold_quantity).
    """
    event_id: str
    category_name: str
    platform_id: str  # References Platform._id (str)
    allocated_quantity: int
    sold_quantity: int = 0
    remaining_quantity: int
    status: AllocationStatus = AllocationStatus.active
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    updated_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

    class Settings:
        name = "ticket_allocations"
        indexes = [
            pymongo.IndexModel([("event_id", pymongo.ASCENDING)]),
            pymongo.IndexModel([("platform_id", pymongo.ASCENDING)]),
            pymongo.IndexModel([("category_name", pymongo.ASCENDING)]),
            pymongo.IndexModel([("status", pymongo.ASCENDING)]),
            # Strict uniqueness constraint: Exactly one allocation per event + category + platform
            pymongo.IndexModel(
                [
                    ("event_id", pymongo.ASCENDING),
                    ("category_name", pymongo.ASCENDING),
                    ("platform_id", pymongo.ASCENDING),
                ],
                unique=True,
            ),
        ]
