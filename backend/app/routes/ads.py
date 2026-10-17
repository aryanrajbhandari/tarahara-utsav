from fastapi import APIRouter, HTTPException, Depends, Query, Request
from typing import Optional, List
from datetime import datetime, timezone
from pydantic import BaseModel, Field

from app.models.advertising import AdCampaign, AdPlacement, VendorCategory
from app.auth.dependencies import get_admin_user
from app.models.user import User

router = APIRouter()


# ── Pydantic Request Schemas ──────────────────────────────────────────────────

class CreateAdRequest(BaseModel):
    title: str
    advertiser_name: str
    placement: str
    vendor_category: Optional[str] = None
    description: Optional[str] = None
    image_url: str
    mobile_image_url: Optional[str] = None
    badge_label: str = "Featured Partner"
    target_url: Optional[str] = None
    cta_text: Optional[str] = "Learn More →"
    whatsapp_number: Optional[str] = None
    phone_number: Optional[str] = None
    discount_code: Optional[str] = None
    price_starting_from: Optional[float] = None
    start_date: datetime
    end_date: datetime
    is_active: bool = True
    priority: int = 1


class UpdateAdRequest(BaseModel):
    title: Optional[str] = None
    advertiser_name: Optional[str] = None
    placement: Optional[str] = None
    vendor_category: Optional[str] = None
    description: Optional[str] = None
    image_url: Optional[str] = None
    mobile_image_url: Optional[str] = None
    badge_label: Optional[str] = None
    target_url: Optional[str] = None
    cta_text: Optional[str] = None
    whatsapp_number: Optional[str] = None
    phone_number: Optional[str] = None
    discount_code: Optional[str] = None
    price_starting_from: Optional[float] = None
    start_date: Optional[datetime] = None
    end_date: Optional[datetime] = None
    is_active: Optional[bool] = None
    priority: Optional[int] = None


# ── Public Endpoints ──────────────────────────────────────────────────────────

@router.get("", summary="Get active ads by placement and optional category")
async def get_active_ads(
    placement: Optional[str] = Query(None, description="palace_vendor, palace_boost, voting_sponsor, homepage_billboard, event_hero, ticket_voucher, global_topbar, popup_modal"),
    category: Optional[str] = Query(None, description="Vendor category for palace_vendor"),
    limit: int = Query(10, ge=1, le=50),
):
    from app.models.core import AppConfig
    config = await AppConfig.find_one()
    if config:
        if not config.is_ads_enabled:
            return {"ads": []}
        if placement == "palace_vendor" and not config.is_party_palace_vendors_enabled:
            return {"ads": []}
        if placement == "palace_boost" and not config.is_promoted_venues_enabled:
            return {"ads": []}
        if placement == "voting_sponsor" and not config.is_voting_sponsors_enabled:
            return {"ads": []}

    now = datetime.now(timezone.utc)
    criteria = [
        AdCampaign.is_active == True,
        AdCampaign.start_date <= now,
        AdCampaign.end_date >= now,
    ]

    if placement:
        criteria.append(AdCampaign.placement == placement)
    if category and category.lower() != "all":
        criteria.append(AdCampaign.vendor_category == category)

    ads = await AdCampaign.find(*criteria).sort("-priority", "-created_at").limit(limit).to_list()
    serialized_ads = []
    for a in ads:
        d = a.model_dump(by_alias=True)
        d["id"] = str(a.id)
        d["_id"] = str(a.id)
        serialized_ads.append(d)
    return {"ads": serialized_ads}


@router.post("/{ad_id}/impression", summary="Record ad impression view")
async def record_impression(ad_id: str):
    from bson import ObjectId
    from bson.errors import InvalidId
    try:
        oid = ObjectId(ad_id)
    except (InvalidId, ValueError, TypeError):
        return {"status": "ignored"}

    await AdCampaign.find_one(AdCampaign.id == oid).inc({AdCampaign.impressions_count: 1})
    return {"status": "ok"}


@router.post("/{ad_id}/click", summary="Record ad click-through")
async def record_click(ad_id: str):
    from bson import ObjectId
    from bson.errors import InvalidId
    try:
        oid = ObjectId(ad_id)
    except (InvalidId, ValueError, TypeError):
        return {"status": "ignored", "target_url": None}

    ad = await AdCampaign.find_one(AdCampaign.id == oid)
    if ad:
        await ad.inc({AdCampaign.clicks_count: 1})
        return {"status": "ok", "target_url": ad.target_url}
    return {"status": "ignored", "target_url": None}


@router.post("/{ad_id}/lead", summary="Record direct contact lead (WhatsApp/call)")
async def record_lead(ad_id: str):
    from bson import ObjectId
    from bson.errors import InvalidId
    try:
        oid = ObjectId(ad_id)
    except (InvalidId, ValueError, TypeError):
        return {"status": "ignored"}

    ad = await AdCampaign.find_one(AdCampaign.id == oid)
    if ad:
        await ad.inc({AdCampaign.leads_count: 1})
        return {
            "status": "ok",
            "whatsapp_number": ad.whatsapp_number,
            "phone_number": ad.phone_number,
        }
    return {"status": "ignored"}


# ── Admin Endpoints ───────────────────────────────────────────────────────────

@router.get("/admin/list", summary="List all ad campaigns (Admin)")
async def list_admin_ads(
    placement: Optional[str] = Query(None),
    search: Optional[str] = Query(None),
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=1, le=100),
    admin: User = Depends(get_admin_user),
):
    skip = (page - 1) * limit
    criteria = {}

    if placement and placement.lower() != "all":
        criteria["placement"] = placement

    if search:
        criteria["$or"] = [
            {"title": {"$regex": search, "$options": "i"}},
            {"advertiser_name": {"$regex": search, "$options": "i"}},
        ]

    total = await AdCampaign.find(criteria).count()
    ads = await AdCampaign.find(criteria).sort("-priority", "-created_at").skip(skip).limit(limit).to_list()
    serialized_ads = []
    for a in ads:
        d = a.model_dump(by_alias=True)
        d["id"] = str(a.id)
        d["_id"] = str(a.id)
        serialized_ads.append(d)

    # Aggregate overall analytics
    all_campaigns = await AdCampaign.find_all().to_list()
    total_impressions = sum(a.impressions_count for a in all_campaigns)
    total_clicks = sum(a.clicks_count for a in all_campaigns)
    total_leads = sum(a.leads_count for a in all_campaigns)
    active_count = sum(1 for a in all_campaigns if a.is_active)

    return {
        "ads": serialized_ads,
        "total": total,
        "page": page,
        "pages": (total + limit - 1) // limit,
        "analytics": {
            "total_campaigns": len(all_campaigns),
            "active_campaigns": active_count,
            "total_impressions": total_impressions,
            "total_clicks": total_clicks,
            "total_leads": total_leads,
        },
    }


@router.post("/admin/create", summary="Create ad campaign (Admin)")
async def create_ad(
    data: CreateAdRequest,
    admin: User = Depends(get_admin_user),
):
    campaign = AdCampaign(
        title=data.title,
        advertiser_name=data.advertiser_name,
        placement=data.placement,
        vendor_category=data.vendor_category,
        description=data.description,
        image_url=data.image_url,
        mobile_image_url=data.mobile_image_url,
        badge_label=data.badge_label,
        target_url=data.target_url,
        cta_text=data.cta_text or "Learn More →",
        whatsapp_number=data.whatsapp_number,
        phone_number=data.phone_number,
        discount_code=data.discount_code,
        price_starting_from=data.price_starting_from,
        start_date=data.start_date,
        end_date=data.end_date,
        is_active=data.is_active,
        priority=data.priority,
    )
    await campaign.insert()
    res = campaign.model_dump(by_alias=True)
    res["id"] = str(campaign.id)
    res["_id"] = str(campaign.id)
    return {"message": "Ad campaign created successfully", "campaign": res}


@router.patch("/admin/{ad_id}", summary="Update ad campaign (Admin)")
async def update_ad(
    ad_id: str,
    data: UpdateAdRequest,
    admin: User = Depends(get_admin_user),
):
    ad = await AdCampaign.get(ad_id)
    if not ad:
        raise HTTPException(404, "Ad campaign not found")

    update_dict = data.model_dump(exclude_unset=True)
    update_dict["updated_at"] = datetime.now(timezone.utc)

    for field, val in update_dict.items():
        setattr(ad, field, val)

    await ad.save()
    res = ad.model_dump(by_alias=True)
    res["id"] = str(ad.id)
    res["_id"] = str(ad.id)
    return {"message": "Ad campaign updated", "campaign": res}


@router.delete("/admin/{ad_id}", summary="Delete ad campaign (Admin)")
async def delete_ad(
    ad_id: str,
    admin: User = Depends(get_admin_user),
):
    ad = await AdCampaign.get(ad_id)
    if not ad:
        raise HTTPException(404, "Ad campaign not found")

    await ad.delete()
    return {"message": "Ad campaign deleted successfully"}
