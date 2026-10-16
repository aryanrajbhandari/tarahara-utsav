"""
Voting models — KrazyNepal

Collections:
  voting_campaigns   — the campaign document
  contestants        — contestants per campaign
  voting_platforms   — platforms/partners allowed to submit votes
  vote_allocations   — per-platform vote capacity per campaign
  vote_records       — one record per successful vote
  vote_audit_logs    — audit trail for every vote attempt (success & failure)
"""

from beanie import Document
from pydantic import Field
from typing import Optional
from datetime import datetime, timezone
from enum import Enum
import pymongo


# ── Timezone constant ─────────────────────────────────────────────────────────
# Nepal Standard Time = UTC+5:45  (used to derive vote_date)
NPT_OFFSET_SECONDS = 5 * 3600 + 45 * 60


# ── Enums ────────────────────────────────────────────────────────────────────

class AllocationStatus(str, Enum):
    active   = "active"
    paused   = "paused"
    depleted = "depleted"


class VoteStatus(str, Enum):
    pending_payment = "pending_payment"
    confirmed       = "confirmed"
    reversed        = "reversed"   # reserved for future refund/undo capability


class VoteAuditAction(str, Enum):
    VOTE_CREATED                    = "VOTE_CREATED"
    VOTE_PAYMENT_INITIATED          = "VOTE_PAYMENT_INITIATED"
    VOTE_REJECTED_DUPLICATE         = "VOTE_REJECTED_DUPLICATE"
    VOTE_REJECTED_CAMPAIGN_CLOSED   = "VOTE_REJECTED_CAMPAIGN_CLOSED"
    VOTE_REJECTED_ALLOCATION_EXHAUSTED = "VOTE_REJECTED_ALLOCATION_EXHAUSTED"
    VOTE_REJECTED_INVALID_CONTESTANT = "VOTE_REJECTED_INVALID_CONTESTANT"
    VOTE_REJECTED_INVALID_PLATFORM  = "VOTE_REJECTED_INVALID_PLATFORM"
    VOTE_REJECTED_INVALID_ALLOCATION = "VOTE_REJECTED_INVALID_ALLOCATION"
    VOTE_REJECTED_UNAUTHENTICATED   = "VOTE_REJECTED_UNAUTHENTICATED"
    VOTE_REJECTED_CAMPAIGN_INACTIVE = "VOTE_REJECTED_CAMPAIGN_INACTIVE"


# ── Documents ─────────────────────────────────────────────────────────────────

class VotingCampaign(Document):
    title:          str
    slug:           str
    description:    str
    event_id:       Optional[str] = None
    organizer_id:   Optional[str] = None
    start_datetime: datetime
    end_datetime:   datetime
    cover_image:    Optional[str] = None
    is_active:      bool = True
    price_per_vote: float = Field(default=10.0, ge=0.0)
    created_at:     datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    updated_at:     datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

    class Settings:
        name = "voting_campaigns"
        indexes = [
            pymongo.IndexModel([("slug",         pymongo.ASCENDING)], unique=True),
            pymongo.IndexModel([("event_id",     pymongo.ASCENDING)]),
            pymongo.IndexModel([("organizer_id",  pymongo.ASCENDING)]),
            pymongo.IndexModel([("is_active",    pymongo.ASCENDING)]),
        ]


class Contestant(Document):
    campaign_id:        str
    name:               str
    contestant_number:  str
    bio:                Optional[str] = None
    image:              Optional[str] = None
    total_votes:        int = 0
    created_at:         datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    updated_at:         datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

    class Settings:
        name = "contestants"
        indexes = [
            pymongo.IndexModel([("campaign_id",       pymongo.ASCENDING)]),
            pymongo.IndexModel([("contestant_number",  pymongo.ASCENDING)]),
            pymongo.IndexModel([("total_votes",        pymongo.DESCENDING)]),
            # Composite: quickly look up a contestant within its campaign
            pymongo.IndexModel(
                [("campaign_id", pymongo.ASCENDING), ("contestant_number", pymongo.ASCENDING)],
                unique=True,
            ),
        ]


class VotingPlatform(Document):
    """
    A VotingPlatform represents a trusted partner / channel through which
    votes may be submitted (e.g. Organizer Portal, Platform A, Platform B).

    The platform's _id is what gets stored on VoteRecord — the client never
    chooses the platform; the backend resolves it from the authenticated
    allocation context.
    """
    name:        str
    slug:        str                       # e.g. "organizer", "platform-a"
    description: Optional[str] = None
    is_active:   bool = True
    created_at:  datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    updated_at:  datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

    class Settings:
        name = "voting_platforms"
        indexes = [
            pymongo.IndexModel([("slug",      pymongo.ASCENDING)], unique=True),
            pymongo.IndexModel([("is_active", pymongo.ASCENDING)]),
        ]


class VoteAllocation(Document):
    """
    Per-campaign, per-platform vote capacity grant.

    The atomically-safe pattern used when consuming a vote:

        update_one(
            { _id: allocation_id, remaining_votes: { $gt: 0 }, status: "active" },
            { $inc: { used_votes: 1, remaining_votes: -1 } }
        )

    If the update matches zero documents the allocation is exhausted or invalid.
    """
    campaign_id:     str
    platform_id:     str
    organizer_id:    Optional[str] = None
    allocated_votes: int                         # total capacity granted
    used_votes:      int = 0                     # consumed so far (denormalized)
    remaining_votes: int = 0                     # allocated_votes - used_votes
    status:          AllocationStatus = AllocationStatus.active
    created_at:      datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    updated_at:      datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

    class Settings:
        name = "vote_allocations"
        indexes = [
            pymongo.IndexModel([("campaign_id",   pymongo.ASCENDING)]),
            pymongo.IndexModel([("platform_id",   pymongo.ASCENDING)]),
            pymongo.IndexModel([("organizer_id",  pymongo.ASCENDING)]),
            pymongo.IndexModel([("status",        pymongo.ASCENDING)]),
            # One allocation per campaign+platform pair
            pymongo.IndexModel(
                [("campaign_id", pymongo.ASCENDING), ("platform_id", pymongo.ASCENDING)],
                unique=True,
            ),
        ]


# Special sentinel value used when backfilling legacy votes that predate the
# platform/allocation system.
LEGACY_PLATFORM_SLUG   = "legacy"
LEGACY_ALLOCATION_SLUG = "legacy"


class VoteRecord(Document):
    """
    Record of a vote or vote batch transaction.

    Paid voting: Users may purchase votes multiple times without daily limits.
    Voting quantity, unit price, total amount, and payment reference are recorded.
    """
    campaign_id:   str
    event_id:      Optional[str] = None   # denormalised from campaign for easy querying
    organizer_id:  Optional[str] = None   # denormalised for organizer reporting/scoping
    contestant_id: str
    user_id:       str
    platform_id:   str                    # references VotingPlatform._id
    allocation_id: str                    # references VoteAllocation._id
    vote_date:     str                    # "YYYY-MM-DD" in NPT, for reporting/filtering
    quantity:            int = 1                # number of votes in this transaction
    complimentary_votes: int = 0                # number of free/complimentary votes included
    paid_votes:          int = 0                # number of paid votes included
    unit_price:          float = 0.0            # price per vote in NPR
    total_amount:        float = 0.0            # total amount paid in NPR
    payment_id:    Optional[str] = None   # references Payment._id when paid
    status:        VoteStatus = VoteStatus.confirmed
    created_at:    datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    updated_at:    datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

    class Settings:
        name = "vote_records"
        indexes = [
            # Supporting query indexes (non-unique to allow multiple votes per day)
            pymongo.IndexModel([("campaign_id",   pymongo.ASCENDING)]),
            pymongo.IndexModel([("event_id",      pymongo.ASCENDING)]),
            pymongo.IndexModel([("organizer_id",  pymongo.ASCENDING)]),
            pymongo.IndexModel([("contestant_id", pymongo.ASCENDING)]),
            pymongo.IndexModel([("user_id",       pymongo.ASCENDING)]),
            pymongo.IndexModel([("platform_id",   pymongo.ASCENDING)]),
            pymongo.IndexModel([("allocation_id", pymongo.ASCENDING)]),
            pymongo.IndexModel([("vote_date",     pymongo.ASCENDING)]),
            pymongo.IndexModel([("status",        pymongo.ASCENDING)]),
            pymongo.IndexModel([("payment_id",    pymongo.ASCENDING)]),
            pymongo.IndexModel([("created_at",    pymongo.DESCENDING)]),
            pymongo.IndexModel([("user_id", pymongo.ASCENDING), ("campaign_id", pymongo.ASCENDING)]),
        ]


class VoteAuditLog(Document):
    """
    Immutable audit trail for every vote attempt — both successful and rejected.

    Does NOT store passwords, tokens, or other secrets.
    """
    campaign_id:   Optional[str] = None
    event_id:      Optional[str] = None
    organizer_id:  Optional[str] = None
    vote_id:       Optional[str] = None   # VoteRecord._id on success
    user_id:       Optional[str] = None
    platform_id:   Optional[str] = None
    allocation_id: Optional[str] = None
    contestant_id: Optional[str] = None
    action:        VoteAuditAction
    result:        str                    # "success" | "failure"
    reason:        Optional[str] = None
    vote_date:     Optional[str] = None   # "YYYY-MM-DD" NPT
    ip_address:    Optional[str] = None
    created_at:    datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

    class Settings:
        name = "vote_audit_logs"
        indexes = [
            pymongo.IndexModel([("campaign_id",  pymongo.ASCENDING)]),
            pymongo.IndexModel([("organizer_id", pymongo.ASCENDING)]),
            pymongo.IndexModel([("user_id",      pymongo.ASCENDING)]),
            pymongo.IndexModel([("action",       pymongo.ASCENDING)]),
            pymongo.IndexModel([("created_at",   pymongo.DESCENDING)]),
            # Auto-expire vote attempt logs older than 30 days
            pymongo.IndexModel(
                [("created_at", pymongo.ASCENDING)],
                expireAfterSeconds=30 * 86400,
                name="vote_audit_logs_created_at_ttl",
            ),
        ]
