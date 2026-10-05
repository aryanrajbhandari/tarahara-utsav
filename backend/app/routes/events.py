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


@router.get("/promo-modal", summary="Get active promotional modal content")
async def get_promo_modal():
    """Returns dynamic promotional modal content.
    Prioritizes active featured events or custom app_config promo settings."""
    fallback_promo = {
        "is_enabled": True,
        "badge": "Featured Celebration",
        "category_label": "Nepal Mega Event",
        "title": "Nepal Spring Music & Food Festival",
        "description": "Discover live performances, local food stalls, candidate voting campaigns, and exclusive venue bookings all weekend.",
        "image_url": "https://images.unsplash.com/photo-1514525253161-7a46d19cd819?auto=format&fit=crop&w=1000&q=80",
        "cta_text": "Explore Event Passes →",
        "cta_link": "/events",
        "source": "default",
    }

    try:
        from app.models.core import AppConfig
        from app.models.advertising import AdCampaign
        from datetime import datetime, timezone

        config = await AppConfig.find_one()
        promo = config.promo_modal if (config and config.promo_modal) else None

        # If explicitly disabled in admin config
        if promo and promo.get("is_enabled") is False:
            return {"is_enabled": False}

        mode = promo.get("mode", "custom") if promo else "featured_event"

        # 1. Custom Pop-up Ad configured in Admin Settings
        if promo and (mode == "custom" or (promo.get("title") and mode != "featured_event")):
            if promo.get("title"):
                return {
                    "is_enabled": True,
                    "badge": promo.get("badge", fallback_promo["badge"]),
                    "category_label": promo.get("category_label", fallback_promo["category_label"]),
                    "title": promo.get("title", fallback_promo["title"]),
                    "description": promo.get("description", fallback_promo["description"]),
                    "image_url": promo.get("image_url", fallback_promo["image_url"]),
                    "cta_text": promo.get("cta_text", fallback_promo["cta_text"]),
                    "cta_link": promo.get("cta_link", fallback_promo["cta_link"]),
                    "source": "custom_config",
                }

        # 2. Sponsored Pop-up Ad Campaign from Ads Console
        if mode in ("ad_campaign", "custom") or (config and config.is_ads_enabled):
            now = datetime.now(timezone.utc)
            popup_ad = await AdCampaign.find_one(
                (AdCampaign.is_active == True) &
                (AdCampaign.placement == "popup_modal") &
                (AdCampaign.start_date <= now) &
                (AdCampaign.end_date >= now)
            ).sort("-priority", "-created_at")

            if popup_ad:
                return {
                    "is_enabled": True,
                    "ad_id": str(popup_ad.id),
                    "badge": popup_ad.badge_label or "Featured Partner",
                    "category_label": popup_ad.advertiser_name or "Commercial Sponsor",
                    "title": popup_ad.title,
                    "description": popup_ad.description or "",
                    "image_url": popup_ad.image_url,
                    "cta_text": "Learn More →",
                    "cta_link": popup_ad.target_url or "/events",
                    "source": "ad_campaign",
                }

        # 3. Active featured event in MongoDB
        featured_event = await Event.find_one(
            Event.is_featured == True,
            Event.is_active == True,
        )

        if featured_event:
            desc = featured_event.description or ""
            if len(desc) > 180:
                desc = desc[:177] + "..."
            img = featured_event.cover_image or (
                featured_event.images[0]
                if featured_event.images
                else fallback_promo["image_url"]
            )
            return {
                "is_enabled": True,
                "id": str(featured_event.id),
                "badge": "Featured Celebration",
                "category_label": featured_event.category or "Nepal Mega Event",
                "title": featured_event.title,
                "description": desc or fallback_promo["description"],
                "image_url": img,
                "cta_text": "Explore Event Passes →",
                "cta_link": f"/events/{featured_event.slug}",
                "source": "featured_event",
            }

        # 4. Custom promo fallback if title set
        if promo and promo.get("title"):
            return {
                "is_enabled": promo.get("is_enabled", True),
                "badge": promo.get("badge", fallback_promo["badge"]),
                "category_label": promo.get("category_label", fallback_promo["category_label"]),
                "title": promo.get("title", fallback_promo["title"]),
                "description": promo.get("description", fallback_promo["description"]),
                "image_url": promo.get("image_url", fallback_promo["image_url"]),
                "cta_text": promo.get("cta_text", fallback_promo["cta_text"]),
                "cta_link": promo.get("cta_link", fallback_promo["cta_link"]),
                "source": "custom_config",
            }

    except Exception:
        pass

    return fallback_promo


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

