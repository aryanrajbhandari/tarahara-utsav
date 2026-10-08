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
from app.models.user import User
from app.auth.dependencies import get_current_user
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
async def get_voting_campaign(slug: str):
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

    return {
        "campaign":    campaign_data,
        "contestants": [c.model_dump(by_alias=True) for c in contestants],
        "allocations": alloc_summary,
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

    # Quick pre-check (not the enforcement — the atomic update below enforces it)
    if allocation.remaining_votes <= 0:
        await _write_audit(
            VoteAuditAction.VOTE_REJECTED_ALLOCATION_EXHAUSTED,
            "failure",
            reason="Allocation exhausted (pre-check)",
            platform_id=allocation.platform_id,
            allocation_id=str(allocation.id),
            **_audit_ctx,
        )
        raise HTTPException(status_code=400, detail="This platform's vote allocation is exhausted")

    _audit_ctx["platform_id"]   = allocation.platform_id
    _audit_ctx["allocation_id"] = str(allocation.id)

    # ── 6. Duplicate-vote pre-check (friendly message) ────────────────────────
    # The DB unique index prevents the actual duplicate even under concurrency.
    # This pre-check just gives a better user-facing error message.
    existing = await VoteRecord.find_one({
        "user_id":    str(current_user.id),
        "campaign_id": str(campaign.id),
        "vote_date":  vote_date,
    })
    if existing:
        await _write_audit(
            VoteAuditAction.VOTE_REJECTED_DUPLICATE,
            "failure",
            reason="User already voted today",
            **_audit_ctx,
        )
        raise HTTPException(
            status_code=400,
            detail="You have already cast your vote for today. Come back tomorrow!",
        )

    # ── 7, 8, 9. Atomic Vote Execution ─────────────────────────────────────────
    # In MongoDB Atlas and replica set environments, we execute a true ACID
    # multi-document transaction across vote_allocations, vote_records, and contestants.
    # In standalone single-node deployments (e.g. local test environments without rs0),
    # we automatically fall back to atomic conditional find_one_and_update + rollback.
    db = get_db()
    import app.database.connection as conn
    client = conn.client

    txn_successful = False
    vote_record_id: Optional[str] = None

    if client is not None:
        try:
            async with await client.start_session() as session:
                async with session.start_transaction():
                    # 1. Decrement allocation capacity within transaction ($gt: 0 guard)
                    alloc_result = await db["vote_allocations"].find_one_and_update(
                        {
                            "_id":             ObjectId(str(allocation.id)),
                            "remaining_votes": {"$gt": 0},
                            "status":          AllocationStatus.active.value,
                        },
                        {
                            "$inc": {"used_votes": 1, "remaining_votes": -1},
                            "$set": {"updated_at": now_utc},
                        },
                        session=session,
                        return_document=True,
                    )
                    if alloc_result is None:
                        await _write_audit(
                            VoteAuditAction.VOTE_REJECTED_ALLOCATION_EXHAUSTED,
                            "failure",
                            reason="Allocation exhausted (transactional check)",
                            **_audit_ctx,
                        )
                        raise HTTPException(
                            status_code=400,
                            detail="Vote allocation is exhausted. No more votes can be accepted from this platform.",
                        )

                    # 2. Insert VoteRecord within transaction (unique index enforced)
                    vote_dict = {
                        "campaign_id":   str(campaign.id),
                        "event_id":      campaign.event_id,
                        "organizer_id":  campaign.organizer_id or allocation.organizer_id,
                        "contestant_id": str(contestant.id),
                        "user_id":       str(current_user.id),
                        "platform_id":   allocation.platform_id,
                        "allocation_id": str(allocation.id),
                        "vote_date":     vote_date,
                        "quantity":      1,
                        "status":        VoteStatus.confirmed.value,
                        "created_at":    now_utc,
                    }
                    insert_res = await db["vote_records"].insert_one(vote_dict, session=session)
                    vote_record_id = str(insert_res.inserted_id)

                    # 3. Increment contestant total_votes counter within transaction
                    await db["contestants"].update_one(
                        {"_id": ObjectId(str(contestant.id))},
                        {"$inc": {"total_votes": 1}, "$set": {"updated_at": now_utc}},
                        session=session,
                    )
                    txn_successful = True
        except (pymongo.errors.OperationFailure, pymongo.errors.InvalidOperation, pymongo.errors.ConfigurationError) as txn_err:
            # Multi-document transactions unsupported on this standalone engine
            txn_successful = False
        except pymongo.errors.DuplicateKeyError:
            # Concurrent duplicate in transaction — automatically aborted
            await _write_audit(
                VoteAuditAction.VOTE_REJECTED_DUPLICATE,
                "failure",
                reason="Concurrent duplicate (DB unique index in transaction)",
                **_audit_ctx,
            )
            raise HTTPException(
                status_code=400,
                detail="You have already cast your vote for today. Come back tomorrow!",
            )
        except HTTPException:
            raise

    # Fallback for standalone MongoDB environments without replica set support:
    if not txn_successful:
        # Atomic allocation conditional decrement
        alloc_result = await db["vote_allocations"].find_one_and_update(
            {
                "_id":             ObjectId(str(allocation.id)),
                "remaining_votes": {"$gt": 0},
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
                reason="Allocation exhausted (atomic check)",
                **_audit_ctx,
            )
            raise HTTPException(
                status_code=400,
                detail="Vote allocation is exhausted. No more votes can be accepted from this platform.",
            )

        # Insert VoteRecord with unique index guard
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
            status=VoteStatus.confirmed,
        )
        try:
            await vote_record.insert()
            vote_record_id = str(vote_record.id)
        except pymongo.errors.DuplicateKeyError:
            # Roll back allocation decrement on duplicate
            await db["vote_allocations"].find_one_and_update(
                {"_id": ObjectId(str(allocation.id))},
                {
                    "$inc": {"used_votes": -1, "remaining_votes": 1},
                    "$set": {"updated_at": now_utc},
                },
            )
            await _write_audit(
                VoteAuditAction.VOTE_REJECTED_DUPLICATE,
                "failure",
                reason="Concurrent duplicate (DB unique index)",
                **_audit_ctx,
            )
            raise HTTPException(
                status_code=400,
                detail="You have already cast your vote for today. Come back tomorrow!",
            )

        # Atomically increment contestant total_votes
        await db["contestants"].update_one(
            {"_id": ObjectId(str(contestant.id))},
            {"$inc": {"total_votes": 1}, "$set": {"updated_at": now_utc}},
        )

    # ── 10. Audit success ─────────────────────────────────────────────────────
    await _write_audit(
        VoteAuditAction.VOTE_CREATED,
        "success",
        vote_id=vote_record_id,
        **_audit_ctx,
    )

    # Return the updated total
    updated_contestant = await Contestant.get(contestant.id)
    new_total = updated_contestant.total_votes if updated_contestant else contestant.total_votes + 1

    return {
        "message":  "Vote cast successfully!",
        "new_total": new_total,
    }
