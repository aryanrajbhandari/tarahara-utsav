from beanie import Document
from pydantic import Field
from typing import Optional
from datetime import datetime, timezone
import pymongo

class VotingCampaign(Document):
    title: str
    slug: str
    description: str
    event_id: Optional[str] = None
    start_datetime: datetime
    end_datetime: datetime
    cover_image: Optional[str] = None
    is_active: bool = True
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    updated_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

    class Settings:
        name = "voting_campaigns"
        indexes = [
            pymongo.IndexModel([("slug", pymongo.ASCENDING)], unique=True),
            pymongo.IndexModel([("event_id", pymongo.ASCENDING)]),
            pymongo.IndexModel([("is_active", pymongo.ASCENDING)]),
        ]

class Contestant(Document):
    campaign_id: str
    name: str
    contestant_number: str
    bio: Optional[str] = None
    image: Optional[str] = None
    total_votes: int = 0
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    updated_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

    class Settings:
        name = "contestants"
        indexes = [
            pymongo.IndexModel([("campaign_id", pymongo.ASCENDING)]),
            pymongo.IndexModel([("contestant_number", pymongo.ASCENDING)]),
            pymongo.IndexModel([("total_votes", pymongo.DESCENDING)]),
        ]

class VoteRecord(Document):
    campaign_id: str
    contestant_id: str
    user_id: str
    quantity: int = 1
    payment_id: Optional[str] = None
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

    class Settings:
        name = "vote_records"
        indexes = [
            pymongo.IndexModel([("campaign_id", pymongo.ASCENDING)]),
            pymongo.IndexModel([("contestant_id", pymongo.ASCENDING)]),
            pymongo.IndexModel([("user_id", pymongo.ASCENDING)]),
        ]
