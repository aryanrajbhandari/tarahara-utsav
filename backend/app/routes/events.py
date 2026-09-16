from fastapi import APIRouter, HTTPException, Depends, Query
from pydantic import BaseModel
from typing import Optional, List, Dict, Any
from datetime import datetime, timezone

from app.models.event import Event, Ticket, TicketStatus
from app.auth.dependencies import get_current_user, get_admin_user
from app.utils import slugify

router = APIRouter()


# ── Schemas ───────────────────────────────────────────────────────────────────

class EventCreate(BaseModel):
    title: str
    description: str
    category: str
    venue: str
    address: Dict[str, Any] = {}
    start_datetime: datetime
    end_datetime: datetime
    images: List[str] = []
    cover_image: Optional[str] = None
    ticket_categories: List[Dict[str, Any]] = []
    sku: Optional[str] = None
    is_featured: bool = False
    organizer: Optional[str] = None
    tags: List[str] = []


class EventUpdate(BaseModel):
    title: Optional[str] = None
    description: Optional[str] = None
    category: Optional[str] = None
    venue: Optional[str] = None
    address: Optional[Dict[str, Any]] = None
    start_datetime: Optional[datetime] = None
    end_datetime: Optional[datetime] = None
    images: Optional[List[str]] = None
    cover_image: Optional[str] = None
    ticket_categories: Optional[List[Dict[str, Any]]] = None
    sku: Optional[str] = None
    is_active: Optional[bool] = None
    is_featured: Optional[bool] = None
    organizer: Optional[str] = None
    tags: Optional[List[str]] = None


# ── Event Routes ──────────────────────────────────────────────────────────────

@router.get("")
async def list_events(
    category: Optional[str] = None,
    featured: Optional[bool] = None,
    upcoming: bool = True,
    page: int = Query(1, ge=1),
    limit: int = Query(12, le=100),
):
    query: dict = {"is_active": True}
    if category:
        query["category"] = category
    if featured is not None:
        query["is_featured"] = featured
    if upcoming:
        query["start_datetime"] = {"$gte": datetime.now(timezone.utc)}

    events = (
        await Event.find(query)
        .sort([("start_datetime", 1)])
        .skip((page - 1) * limit)
        .limit(limit)
        .to_list()
    )
    total = await Event.find(query).count()
    return {
        "data": [e.model_dump(by_alias=True) for e in events],
        "total": total,
        "page": page,
    }


@router.get("/{slug}")
async def get_event(slug: str):
    event = await Event.find_one(Event.slug == slug, Event.is_active == True)
    if not event:
        raise HTTPException(status_code=404, detail="Event not found")
    data = event.model_dump(by_alias=True)

    from app.models.voting import VotingCampaign
    campaign = await VotingCampaign.find_one(VotingCampaign.event_id == str(event.id), VotingCampaign.is_active == True)
    if campaign:
        data["voting_campaign"] = {
            "title": campaign.title,
            "slug": campaign.slug,
            "end_datetime": campaign.end_datetime.isoformat(),
        }

    return data


@router.post("", status_code=201, dependencies=[Depends(get_admin_user)])
async def create_event(body: EventCreate, admin=Depends(get_admin_user)):
    if body.end_datetime < body.start_datetime:
        raise HTTPException(status_code=400, detail="Event end time cannot be before start time")

    from app.utils.sku import generate_unique_sku
    data = body.model_dump()
    if not data.get("sku"):
        data["sku"] = await generate_unique_sku("EVT", Event)
    
    # Sanitize ticket categories
    categories = []
    for cat in data.get("ticket_categories", []):
        total_qty = max(1, int(cat.get("total_quantity", 100)))
        avail_qty = cat.get("available_quantity")
        categories.append({
            "name": str(cat.get("name", "Standard Admission")).strip(),
            "price": max(0.0, float(cat.get("price", 0.0))),
            "total_quantity": total_qty,
            "available_quantity": total_qty if avail_qty is None else max(0, min(total_qty, int(avail_qty))),
            "description": cat.get("description"),
        })
    data["ticket_categories"] = categories

    event = Event(**data, slug=slugify(body.title))
    await event.insert()
    return event.model_dump(by_alias=True)


@router.patch("/{event_id}", dependencies=[Depends(get_admin_user)])
async def update_event(event_id: str, body: EventUpdate):
    event = await Event.get(event_id)
    if not event:
        raise HTTPException(status_code=404, detail="Event not found")
    
    update_data = body.model_dump(exclude_unset=True)
    
    new_start = update_data.get("start_datetime", event.start_datetime)
    new_end = update_data.get("end_datetime", event.end_datetime)
    if new_start and new_end and new_end < new_start:
        raise HTTPException(status_code=400, detail="Event end time cannot be before start time")

    if "title" in update_data:
        event.slug = slugify(update_data["title"])
    for k, v in update_data.items():
        setattr(event, k, v)
    event.updated_at = datetime.now(timezone.utc)
    await event.save()
    return event.model_dump(by_alias=True)

