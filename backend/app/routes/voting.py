from fastapi import APIRouter, Depends, HTTPException, Query
from typing import List, Optional
from datetime import datetime, timezone, timedelta
from beanie import PydanticObjectId
from bson.errors import InvalidId

from app.models.voting import VotingCampaign, Contestant, VoteRecord
from app.models.user import User
from app.auth.dependencies import get_current_user

router = APIRouter()

@router.get("", response_model=List[VotingCampaign])
async def list_voting_campaigns(
    is_active: Optional[bool] = Query(True, description="Filter by active status")
):
    """
    List voting campaigns.
    """
    query = {"is_active": is_active} if is_active is not None else {}
    campaigns = await VotingCampaign.find(query).sort("-created_at").to_list()
    return campaigns


@router.get("/{slug}")
async def get_voting_campaign(slug: str):
    """
    Get campaign details along with all contestants ranked by votes.
    """
    campaign = await VotingCampaign.find_one(VotingCampaign.slug == slug, VotingCampaign.is_active == True)
    if not campaign:
        raise HTTPException(status_code=404, detail="Voting campaign not found")

    # Fetch contestants
    contestants = await Contestant.find(Contestant.campaign_id == str(campaign.id)).sort("-total_votes").to_list()

    campaign_data = campaign.model_dump(by_alias=True)
    if campaign.event_id:
        from app.models.event import Event
        event = await Event.get(campaign.event_id)
        if event:
            campaign_data["event_title"] = event.title
            campaign_data["event_slug"] = event.slug

    return {
        "campaign": campaign_data,
        "contestants": [c.model_dump(by_alias=True) for c in contestants]
    }


@router.post("/{contestant_id}/vote")
async def cast_vote(
    contestant_id: str,
    quantity: int = Query(1, ge=1, le=50, description="Number of votes to cast"),
    current_user: User = Depends(get_current_user)
):
    """
    Endpoint for an authenticated user to cast a vote.
    Defaults to 1 free vote per user per day in Nepal Standard Time (UTC+5:45).
    """
    try:
        contestant = await Contestant.get(contestant_id)
    except Exception:
        raise HTTPException(status_code=404, detail="Contestant not found")

    if not contestant:
        raise HTTPException(status_code=404, detail="Contestant not found")

    try:
        campaign = await VotingCampaign.get(contestant.campaign_id)
    except Exception:
        raise HTTPException(status_code=404, detail="Campaign not found")

    if not campaign:
        raise HTTPException(status_code=404, detail="Campaign not found")

    # Check if active
    if not campaign.is_active:
        raise HTTPException(status_code=400, detail="This campaign is currently inactive")

    # Check timestamps
    now = datetime.now(timezone.utc)
    start_dt = campaign.start_datetime.replace(tzinfo=timezone.utc) if campaign.start_datetime and campaign.start_datetime.tzinfo is None else campaign.start_datetime
    end_dt = campaign.end_datetime.replace(tzinfo=timezone.utc) if campaign.end_datetime and campaign.end_datetime.tzinfo is None else campaign.end_datetime

    if start_dt and now < start_dt:
        raise HTTPException(status_code=400, detail="Voting has not started yet")
    if end_dt and now > end_dt:
        raise HTTPException(status_code=400, detail="Voting has ended")

    # Anti-fraud: 1 free vote session per user per calendar day in Nepal Standard Time (NPT = UTC+5:45)
    npt = timezone(timedelta(hours=5, minutes=45))
    now_npt = now.astimezone(npt)
    start_of_day_npt = now_npt.replace(hour=0, minute=0, second=0, microsecond=0)
    start_of_day_utc = start_of_day_npt.astimezone(timezone.utc)

    existing_vote = await VoteRecord.find_one(
        VoteRecord.user_id == str(current_user.id),
        VoteRecord.campaign_id == str(campaign.id),
        VoteRecord.created_at >= start_of_day_utc
    )

    if existing_vote:
        raise HTTPException(status_code=400, detail="You have already cast your free vote today.")

    # Create vote record
    vote = VoteRecord(
        campaign_id=str(campaign.id),
        contestant_id=str(contestant.id),
        user_id=str(current_user.id),
        quantity=quantity
    )
    await vote.insert()

    # Update contestant total_votes (atomic increment)
    await contestant.inc({Contestant.total_votes: quantity})
    
    # Return updated count
    updated_contestant = await Contestant.get(contestant.id)

    return {
        "message": "Vote cast successfully!",
        "new_total": updated_contestant.total_votes if updated_contestant else contestant.total_votes + quantity
    }
