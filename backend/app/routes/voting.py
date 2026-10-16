"""
Voting routes — KrazyNepal

Public endpoints:
  GET  /voting                        — list active campaigns
  GET  /voting/{slug}                 — campaign detail + ranked contestants
  POST /voting/{contestant_id}/vote   — cast a vote (authenticated)

Vote flow:
  1. Authenticate user
  2. Look up contestant → verify it belongs to campaign
  3. Validate campaign (active flag + time window)
  4. Validate allocation (active, belongs to campaign, has remaining capacity)
  5. Check duplicate (DB-level unique index on user+campaign+date enforces this;
     we do a pre-check to return a friendly message before the insert attempt)
  6. Atomically decrement allocation remaining_votes (findOneAndUpdate with
     $gt:0 guard — prevents over-spending)
  7. Insert VoteRecord (unique index prevents concurrent duplicates)
  8. Atomically increment contestant.total_votes
  9. Write audit log

Allocation context:
  The client supplies an allocation_id in the request body.  The backend
  validates that:
    - the allocation exists
    - the allocation belongs to the same campaign as the contestant
    - the allocation is active
    - the allocation has remaining capacity
  The platform_id is taken from the resolved allocation — never trusted from
  the client directly.
"""

from fastapi import APIRouter, Depends, HTTPException, Query, Request
from pydantic import BaseModel
from typing import List, Optional
from datetime import datetime, timezone, timedelta
from beanie import PydanticObjectId
from bson import ObjectId
import pymongo
import logging

from app.models.voting import (
    VotingCampaign, Contestant, VoteRecord, VotingPlatform,
    VoteAllocation, VoteAuditLog,
    VoteAuditAction, VoteStatus, AllocationStatus,
    NPT_OFFSET_SECONDS,
)
from app.models.payment import Payment, PaymentStatus
from app.models.user import User
from app.auth.dependencies import get_current_user, get_optional_user
from app.database.connection import get_db

logger = logging.getLogger(__name__)
router = APIRouter()

NPT = timezone(timedelta(seconds=NPT_OFFSET_SECONDS))


# ── Helpers ────────────────────────────────────────────────────────────────────

def _npt_vote_date(now_utc: datetime) -> str:
    """Return 'YYYY-MM-DD' in Nepal Standard Time from a UTC datetime."""
    return now_utc.astimezone(NPT).strftime("%Y-%m-%d")


def _make_aware(dt: datetime) -> datetime:
    """Attach UTC tz info if the datetime is naive (guard for stored data)."""
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt


async def _write_audit(
    action: VoteAuditAction,
    result: str,
    *,
    campaign_id:   Optional[str] = None,
    event_id:      Optional[str] = None,
    organizer_id:  Optional[str] = None,
    vote_id:       Optional[str] = None,
    user_id:       Optional[str] = None,
    platform_id:   Optional[str] = None,
    allocation_id: Optional[str] = None,
    contestant_id: Optional[str] = None,
    reason:        Optional[str] = None,
    vote_date:     Optional[str] = None,
    ip_address:    Optional[str] = None,
) -> None:
    """Write a VoteAuditLog entry — never raises; logs error silently."""
    try:
        entry = VoteAuditLog(
            action=action,
            result=result,
            campaign_id=campaign_id,
            event_id=event_id,
            organizer_id=organizer_id,
            vote_id=vote_id,
            user_id=user_id,
            platform_id=platform_id,
            allocation_id=allocation_id,
            contestant_id=contestant_id,
            reason=reason,
            vote_date=vote_date,
            ip_address=ip_address,
        )
        await entry.insert()
    except Exception as exc:
        logger.error("VoteAuditLog insert failed: %s", exc)


# ── Request schema ─────────────────────────────────────────────────────────────

class CastVoteRequest(BaseModel):
    quantity: int = 1
    allocation_id: Optional[str] = None


# ── Public routes ──────────────────────────────────────────────────────────────

@router.get("", response_model=List[VotingCampaign])
async def list_voting_campaigns(
    is_active: Optional[bool] = Query(True, description="Filter by active status"),
):
    """List voting campaigns."""
    query = {"is_active": is_active} if is_active is not None else {}
    campaigns = await VotingCampaign.find(query).sort("-created_at").to_list()
    return campaigns


@router.get("/{slug}")
async def get_voting_campaign(slug: str, user=Depends(get_optional_user)):
    """
    Get campaign details along with all contestants ranked by votes.
    Also returns allocation summary so the frontend can show platform stats.
    """
    campaign = await VotingCampaign.find_one(
        VotingCampaign.slug == slug,
        VotingCampaign.is_active == True,
    )
    if not campaign:
        raise HTTPException(status_code=404, detail="Voting campaign not found")

    contestants = (
        await Contestant.find(Contestant.campaign_id == str(campaign.id))
        .sort("-total_votes")
        .to_list()
    )

    campaign_data = campaign.model_dump(by_alias=True)
    if campaign.event_id:
        from app.models.event import Event
        event = await Event.get(campaign.event_id)
        if event:
            campaign_data["event_title"] = event.title
            campaign_data["event_slug"]  = event.slug

    # Fetch active allocations summary for multi-platform breakdown
    allocations = await VoteAllocation.find(
        VoteAllocation.campaign_id == str(campaign.id),
        VoteAllocation.status == AllocationStatus.active.value,
    ).to_list()
    alloc_summary = []
    for a in allocations:
        p = await VotingPlatform.get(a.platform_id)
        alloc_summary.append({
            "id":              str(a.id),
            "platform_id":     a.platform_id,
            "platform_name":   p.name if p else "Platform",
            "platform_slug":   p.slug if p else "unknown",
            "allocated_votes": a.allocated_votes,
            "used_votes":      a.used_votes,
            "remaining_votes": a.remaining_votes,
        })

    # Check if the current user still has their 1 complimentary vote available
    user_has_free_vote = True
    if user:
        db = get_db()
        used = await db["vote_records"].find_one({
            "campaign_id": str(campaign.id),
            "user_id": str(user.id),
            "status": VoteStatus.confirmed.value,
            "$or": [
                {"complimentary_votes": {"$gt": 0}},
                {"total_amount": 0.0},
            ],
        })
        if used:
            user_has_free_vote = False

    return {
        "campaign":           campaign_data,
        "contestants":        [c.model_dump(by_alias=True) for c in contestants],
        "allocations":        alloc_summary,
        "user_has_free_vote": user_has_free_vote,
    }


@router.post("/{contestant_id}/vote")
async def cast_vote(
    contestant_id: str,
    request: Request,
    body: Optional[CastVoteRequest] = None,
    current_user: User = Depends(get_current_user),
):
    """
    Cast a vote for a contestant.

    Rules:
    - User must be authenticated.
    - Contestant must exist and belong to an active campaign.
    - Campaign must be within its time window.
    - A valid VoteAllocation must be provided (by allocation_id).
    - The allocation must belong to the same campaign.
    - The allocation must have remaining capacity (enforced atomically).
    - The user may only vote once per campaign per calendar day (NPT).
      Enforced by DB unique index — even under concurrent requests.

    The platform_id is derived from the resolved allocation, never from the
    client directly.
    """
    now_utc  = datetime.now(timezone.utc)
    vote_date = _npt_vote_date(now_utc)
    ip_addr  = request.client.host if request and request.client else None

    _audit_ctx: dict = dict(
        user_id=str(current_user.id),
        vote_date=vote_date,
        ip_address=ip_addr,
    )

    # ── 1. Contestant lookup ──────────────────────────────────────────────────
    try:
        contestant = await Contestant.get(contestant_id)
    except Exception:
        contestant = None
    if not contestant:
        await _write_audit(
            VoteAuditAction.VOTE_REJECTED_INVALID_CONTESTANT,
            "failure",
            reason="Contestant not found",
            contestant_id=contestant_id,
            **_audit_ctx,
        )
        raise HTTPException(status_code=404, detail="Contestant not found")

    _audit_ctx["contestant_id"] = str(contestant.id)

    # ── 2. Campaign lookup ────────────────────────────────────────────────────
    try:
        campaign = await VotingCampaign.get(contestant.campaign_id)
    except Exception:
        campaign = None
    if not campaign:
        await _write_audit(
            VoteAuditAction.VOTE_REJECTED_INVALID_CONTESTANT,
            "failure",
            reason="Campaign not found for contestant",
            **_audit_ctx,
        )
        raise HTTPException(status_code=404, detail="Campaign not found")

    _audit_ctx["campaign_id"]  = str(campaign.id)
    _audit_ctx["event_id"]     = campaign.event_id
    _audit_ctx["organizer_id"] = campaign.organizer_id

    # ── 3. Campaign active-flag validation ────────────────────────────────────
    if not campaign.is_active:
        await _write_audit(
            VoteAuditAction.VOTE_REJECTED_CAMPAIGN_INACTIVE,
            "failure",
            reason="Campaign is inactive",
            **_audit_ctx,
        )
        raise HTTPException(status_code=400, detail="This campaign is currently inactive")

    # ── 4. Campaign time-window validation ────────────────────────────────────
    start_dt = _make_aware(campaign.start_datetime)
    end_dt   = _make_aware(campaign.end_datetime)

    if now_utc < start_dt:
        await _write_audit(
            VoteAuditAction.VOTE_REJECTED_CAMPAIGN_CLOSED,
            "failure",
            reason="Voting has not started yet",
            **_audit_ctx,
        )
        raise HTTPException(status_code=400, detail="Voting has not started yet")
    if now_utc > end_dt:
        await _write_audit(
            VoteAuditAction.VOTE_REJECTED_CAMPAIGN_CLOSED,
            "failure",
            reason="Voting has ended",
            **_audit_ctx,
        )
        raise HTTPException(status_code=400, detail="Voting has ended")

    # ── 5. Allocation lookup and validation ───────────────────────────────────
    allocation = None
    if body and body.allocation_id:
        try:
            allocation = await VoteAllocation.get(body.allocation_id)
        except Exception:
            allocation = None
        if not allocation:
            await _write_audit(
                VoteAuditAction.VOTE_REJECTED_INVALID_ALLOCATION,
                "failure",
                reason="Allocation not found",
                allocation_id=body.allocation_id,
                **_audit_ctx,
            )
            raise HTTPException(status_code=400, detail="Invalid vote allocation")
    else:
        # Auto-resolve default active allocation for this campaign
        # Prioritize organizer/web platform
        organizer_platform = await VotingPlatform.find_one({
            "slug": {"$in": ["organizer", "web", "default"]},
            "is_active": True,
        })
        if organizer_platform:
            allocation = await VoteAllocation.find_one({
                "campaign_id": str(campaign.id),
                "platform_id": str(organizer_platform.id),
                "status": AllocationStatus.active.value,
            })
        if not allocation:
            # Fall back to any active allocation for this campaign
            allocation = await VoteAllocation.find_one({
                "campaign_id": str(campaign.id),
                "status": AllocationStatus.active.value,
            })

    if not allocation:
        await _write_audit(
            VoteAuditAction.VOTE_REJECTED_INVALID_ALLOCATION,
            "failure",
            reason="No active allocation available for this campaign",
            **_audit_ctx,
        )
        raise HTTPException(
            status_code=400,
            detail="No active vote allocation found for this campaign",
        )

    # Verify allocation belongs to this campaign (IDOR guard)
    if allocation.campaign_id != str(campaign.id):
        await _write_audit(
            VoteAuditAction.VOTE_REJECTED_INVALID_ALLOCATION,
            "failure",
            reason="Allocation does not belong to this campaign",
            allocation_id=str(allocation.id),
            **_audit_ctx,
        )
        raise HTTPException(status_code=400, detail="Invalid allocation for this campaign")

    if allocation.status != AllocationStatus.active:
        await _write_audit(
            VoteAuditAction.VOTE_REJECTED_INVALID_ALLOCATION,
            "failure",
            reason=f"Allocation status is {allocation.status}",
            allocation_id=str(allocation.id),
            **_audit_ctx,
        )
        raise HTTPException(status_code=400, detail="This allocation is not currently active")

    # Verify platform is valid and active
    platform = await VotingPlatform.get(allocation.platform_id)
    if not platform or not platform.is_active:
        await _write_audit(
            VoteAuditAction.VOTE_REJECTED_INVALID_PLATFORM,
            "failure",
            reason="Platform invalid or inactive",
            platform_id=allocation.platform_id,
            allocation_id=str(allocation.id),
            **_audit_ctx,
        )
        raise HTTPException(status_code=400, detail="The platform associated with this allocation is inactive")

    qty = max(1, body.quantity if body and body.quantity else 1)

    # Pre-check remaining allocation capacity
    if allocation.remaining_votes < qty:
        await _write_audit(
            VoteAuditAction.VOTE_REJECTED_ALLOCATION_EXHAUSTED,
            "failure",
            reason=f"Allocation capacity insufficient for {qty} votes (remaining: {allocation.remaining_votes})",
            platform_id=allocation.platform_id,
            allocation_id=str(allocation.id),
            **_audit_ctx,
        )
        raise HTTPException(
            status_code=400,
            detail=f"This platform's remaining vote quota ({allocation.remaining_votes}) is insufficient for {qty} votes."
        )

    _audit_ctx["platform_id"]   = allocation.platform_id
    _audit_ctx["allocation_id"] = str(allocation.id)

    # ── 6. Pricing & Complimentary Vote Logic ──────────────────────────────────
    unit_price = float(getattr(campaign, "price_per_vote", 10.0) or 10.0)
    db = get_db()

    # Check if this user has already used their 1 complimentary vote for this campaign
    used_free = await db["vote_records"].find_one({
        "campaign_id": str(campaign.id),
        "user_id": str(current_user.id),
        "status": VoteStatus.confirmed.value,
        "$or": [
            {"complimentary_votes": {"$gt": 0}},
            {"total_amount": 0.0},
        ],
    })
    has_free_vote = (used_free is None)

    if has_free_vote:
        free_votes = 1
        paid_votes = max(0, qty - 1)
    else:
        free_votes = 0
        paid_votes = qty

    total_amount = round(paid_votes * unit_price, 2)

    if total_amount > 0:
        # Create pending VoteRecord awaiting ConnectIPS payment
        vote_record = VoteRecord(
            campaign_id=str(campaign.id),
            event_id=campaign.event_id,
            organizer_id=campaign.organizer_id or allocation.organizer_id,
            contestant_id=str(contestant.id),
            user_id=str(current_user.id),
            platform_id=allocation.platform_id,
            allocation_id=str(allocation.id),
            vote_date=vote_date,
            quantity=qty,
            complimentary_votes=free_votes,
            paid_votes=paid_votes,
            unit_price=unit_price,
            total_amount=total_amount,
            status=VoteStatus.pending_payment,
        )
        await vote_record.insert()

        # Create pending Payment record for ConnectIPS checkout
        payment = Payment(
            user_id=str(current_user.id),
            amount=total_amount,
            currency="NPR",
            status=PaymentStatus.pending,
            reference_id=str(vote_record.id),
            reference_type="vote",
        )
        await payment.insert()

        vote_record.payment_id = str(payment.id)
        vote_record.updated_at = now_utc
        await vote_record.save()

        await _write_audit(
            VoteAuditAction.VOTE_PAYMENT_INITIATED,
            "success",
            vote_id=str(vote_record.id),
            reason=f"Payment pending: NPR {total_amount} for {qty} votes ({free_votes} complimentary, {paid_votes} paid)",
            **_audit_ctx,
        )

        msg = (
            f"1 complimentary vote included! Please complete payment of NPR {total_amount} via ConnectIPS for the remaining {paid_votes} vote(s)."
            if free_votes > 0
            else f"Please complete payment of NPR {total_amount} via ConnectIPS for {qty} vote(s)."
        )

        return {
            "requires_payment":  True,
            "vote_id":           str(vote_record.id),
            "payment_id":        str(payment.id),
            "contestant_id":     str(contestant.id),
            "contestant_name":   contestant.name,
            "contestant_number": contestant.contestant_number,
            "campaign_title":    campaign.title,
            "campaign_slug":     campaign.slug,
            "quantity":          qty,
            "free_votes":        free_votes,
            "paid_votes":        paid_votes,
            "unit_price":        unit_price,
            "total_amount":      total_amount,
            "message":           msg,
        }

    # ── 7. Single Complimentary Free Vote (total_amount == 0) ──────────────────
    # Atomic allocation decrement
    alloc_result = await db["vote_allocations"].find_one_and_update(
        {
            "_id":             ObjectId(str(allocation.id)),
            "remaining_votes": {"$gte": 1},
            "status":          AllocationStatus.active.value,
        },
        {
            "$inc": {"used_votes": 1, "remaining_votes": -1},
            "$set": {"updated_at": now_utc},
        },
        return_document=True,
    )
    if alloc_result is None:
        await _write_audit(
            VoteAuditAction.VOTE_REJECTED_ALLOCATION_EXHAUSTED,
            "failure",
            reason="Allocation exhausted during atomic fulfillment",
            **_audit_ctx,
        )
        raise HTTPException(
            status_code=400,
            detail="Vote allocation exhausted. No more votes can be accepted.",
        )

    vote_record = VoteRecord(
        campaign_id=str(campaign.id),
        event_id=campaign.event_id,
        organizer_id=campaign.organizer_id or allocation.organizer_id,
        contestant_id=str(contestant.id),
        user_id=str(current_user.id),
        platform_id=allocation.platform_id,
        allocation_id=str(allocation.id),
        vote_date=vote_date,
        quantity=1,
        complimentary_votes=1,
        paid_votes=0,
        unit_price=unit_price,
        total_amount=0.0,
        status=VoteStatus.confirmed,
    )
    await vote_record.insert()

    # Atomically increment contestant total_votes
    await db["contestants"].update_one(
        {"_id": ObjectId(str(contestant.id))},
        {"$inc": {"total_votes": 1}, "$set": {"updated_at": now_utc}},
    )

    await _write_audit(
        VoteAuditAction.VOTE_CREATED,
        "success",
        vote_id=str(vote_record.id),
        reason="1 complimentary vote cast",
        **_audit_ctx,
    )

    updated_contestant = await Contestant.get(contestant.id)
    new_total = updated_contestant.total_votes if updated_contestant else contestant.total_votes + 1

    return {
        "requires_payment": False,
        "message":          "Your 1 complimentary vote has been officially cast!",
        "new_total":        new_total,
    }
