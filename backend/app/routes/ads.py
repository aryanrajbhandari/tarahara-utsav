from fastapi import APIRouter, HTTPException, Depends, Query, Request
from typing import Optional, List
from datetime import datetime, timezone
from pydantic import BaseModel, Field

from app.models.advertising import AdCampaign, AdPlacement, AdType, VendorCategory, AdInquiry
from app.auth.dependencies import get_admin_user
from app.models.user import User

router = APIRouter()


# ── Pydantic Request Schemas ──────────────────────────────────────────────────

class CreateAdRequest(BaseModel):
    title: str
    advertiser_name: str
    advertiser_email: Optional[str] = None
    advertiser_phone: Optional[str] = None
    placement: str
    ad_type: Optional[str] = AdType.IMAGE
    vendor_category: Optional[str] = None
    description: Optional[str] = None
    image_url: str
    mobile_image_url: Optional[str] = None
    video_url: Optional[str] = None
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
    advertiser_email: Optional[str] = None
    advertiser_phone: Optional[str] = None
    placement: Optional[str] = None
    ad_type: Optional[str] = None
    vendor_category: Optional[str] = None
    description: Optional[str] = None
    image_url: Optional[str] = None
    mobile_image_url: Optional[str] = None
    video_url: Optional[str] = None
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


class CreateAdInquiryRequest(BaseModel):
    business_name: str
    contact_person: str
    email: str
    phone: str
    requested_placement: Optional[str] = AdPlacement.HOMEPAGE_BILLBOARD
    budget_range: Optional[str] = None
    preferred_duration_days: Optional[int] = 30
    message: Optional[str] = None


class UpdateAdInquiryRequest(BaseModel):
    status: str  # "pending", "contacted", "onboarded", "rejected"


class UpdateAdConfig(BaseModel):
    is_top_banner_ads_enabled: Optional[bool] = None
    top_banner_ad_interval: Optional[int] = Field(None, ge=2, le=30)
    is_ads_enabled: Optional[bool] = None


# ── Public Endpoints ──────────────────────────────────────────────────────────

@router.get("", summary="Get active ads by placement and optional category")
async def get_active_ads(
    placement: Optional[str] = Query(None, description="palace_vendor, palace_boost, voting_sponsor, homepage_billboard, event_hero, ticket_voucher, global_topbar, popup_modal"),
    category: Optional[str] = Query(None, description="Vendor category for palace_vendor"),
    limit: int = Query(10, ge=1, le=50),
):
    from app.models.core import AppConfig
    config = await AppConfig.find_one()
    interval = 5
    if config:
        if not config.is_ads_enabled:
            return {"ads": [], "interval": interval}
        if placement == AdPlacement.HOMEPAGE_BILLBOARD and not getattr(config, "is_top_banner_ads_enabled", True):
            return {"ads": [], "interval": interval}
        if placement == "palace_vendor" and not config.is_party_palace_vendors_enabled:
            return {"ads": [], "interval": interval}
        if placement == "palace_boost" and not config.is_promoted_venues_enabled:
            return {"ads": [], "interval": interval}
        if placement == "voting_sponsor" and not config.is_voting_sponsors_enabled:
            return {"ads": [], "interval": interval}
        interval = getattr(config, "top_banner_ad_interval", 5)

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
        # Compute real-time CTR
        impressions = max(1, a.impressions_count)
        d["ctr_pct"] = round((a.clicks_count / impressions) * 100, 2)
        serialized_ads.append(d)

    return {"ads": serialized_ads, "interval": interval}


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


@router.post("/inquiry", summary="Submit inbound advertising inquiry (Public)")
async def submit_ad_inquiry(data: CreateAdInquiryRequest):
    inquiry = AdInquiry(
        business_name=data.business_name.strip(),
        contact_person=data.contact_person.strip(),
        email=data.email.strip().lower(),
        phone=data.phone.strip(),
        requested_placement=data.requested_placement or AdPlacement.HOMEPAGE_BILLBOARD,
        budget_range=data.budget_range,
        preferred_duration_days=data.preferred_duration_days or 30,
        message=data.message,
    )
    await inquiry.insert()
    return {
        "status": "ok",
        "message": "Thank you for your interest! Our advertising team will reach out within 24 hours.",
        "inquiry_id": str(inquiry.id),
    }


# ── Admin Endpoints ───────────────────────────────────────────────────────────

@router.get("/admin/list", summary="List all ad campaigns with aggregate telemetry (Admin)")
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
        # Compute CTR
        impressions = max(1, a.impressions_count)
        d["ctr_pct"] = round((a.clicks_count / impressions) * 100, 2)
        serialized_ads.append(d)

    # High-performance MongoDB Aggregation pipeline for telemetry totals
    pipeline = [
        {
            "$group": {
                "_id": None,
                "total_campaigns": {"$sum": 1},
                "active_campaigns": {
                    "$sum": {"$cond": [{"$eq": ["$is_active", True]}, 1, 0]}
                },
                "total_impressions": {"$sum": "$impressions_count"},
                "total_clicks": {"$sum": "$clicks_count"},
                "total_leads": {"$sum": "$leads_count"},
            }
        }
    ]
    agg_result = await AdCampaign.aggregate(pipeline).to_list(1)
    if agg_result:
        stat = agg_result[0]
        total_imp = stat.get("total_impressions", 0)
        total_clk = stat.get("total_clicks", 0)
        analytics = {
            "total_campaigns": stat.get("total_campaigns", 0),
            "active_campaigns": stat.get("active_campaigns", 0),
            "total_impressions": total_imp,
            "total_clicks": total_clk,
            "total_leads": stat.get("total_leads", 0),
            "avg_ctr_pct": round((total_clk / max(1, total_imp)) * 100, 2),
        }
    else:
        analytics = {
            "total_campaigns": 0,
            "active_campaigns": 0,
            "total_impressions": 0,
            "total_clicks": 0,
            "total_leads": 0,
            "avg_ctr_pct": 0.0,
        }

    return {
        "ads": serialized_ads,
        "total": total,
        "page": page,
        "pages": (total + limit - 1) // limit,
        "analytics": analytics,
    }


@router.post("/admin/create", summary="Create ad campaign (Admin)")
async def create_ad(
    data: CreateAdRequest,
    admin: User = Depends(get_admin_user),
):
    campaign = AdCampaign(
        title=data.title,
        advertiser_name=data.advertiser_name,
        advertiser_email=data.advertiser_email,
        advertiser_phone=data.advertiser_phone,
        placement=data.placement,
        ad_type=data.ad_type or AdType.IMAGE,
        vendor_category=data.vendor_category,
        description=data.description,
        image_url=data.image_url,
        mobile_image_url=data.mobile_image_url,
        video_url=data.video_url,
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


@router.get("/admin/inquiries", summary="List inbound advertiser inquiries (Admin)")
async def list_ad_inquiries(
    status: Optional[str] = Query(None),
    admin: User = Depends(get_admin_user),
):
    criteria = {}
    if status and status.lower() != "all":
        criteria["status"] = status

    inquiries = await AdInquiry.find(criteria).sort("-created_at").to_list()
    serialized = []
    for inq in inquiries:
        d = inq.model_dump(by_alias=True)
        d["id"] = str(inq.id)
        d["_id"] = str(inq.id)
        serialized.append(d)

    return {"inquiries": serialized, "total": len(serialized)}


@router.patch("/admin/inquiries/{inquiry_id}", summary="Update inquiry status (Admin)")
async def update_ad_inquiry_status(
    inquiry_id: str,
    data: UpdateAdInquiryRequest,
    admin: User = Depends(get_admin_user),
):
    inquiry = await AdInquiry.get(inquiry_id)
    if not inquiry:
        raise HTTPException(404, "Inquiry not found")

    inquiry.status = data.status
    inquiry.updated_at = datetime.now(timezone.utc)
    await inquiry.save()
    return {"message": "Inquiry status updated", "status": inquiry.status}


@router.patch("/admin/config", summary="Update ad global settings & rotation interval (Admin)")
async def update_ad_config(
    data: UpdateAdConfig,
    admin: User = Depends(get_admin_user),
):
    from app.models.core import AppConfig
    config = await AppConfig.find_one()
    if not config:
        config = AppConfig()
        await config.insert()

    if data.is_ads_enabled is not None:
        config.is_ads_enabled = data.is_ads_enabled
    if data.is_top_banner_ads_enabled is not None:
        config.is_top_banner_ads_enabled = data.is_top_banner_ads_enabled
    if data.top_banner_ad_interval is not None:
        config.top_banner_ad_interval = data.top_banner_ad_interval

    config.updated_at = datetime.now(timezone.utc)
    await config.save()

    return {
        "message": "Ad settings updated",
        "is_ads_enabled": config.is_ads_enabled,
        "is_top_banner_ads_enabled": config.is_top_banner_ads_enabled,
        "top_banner_ad_interval": config.top_banner_ad_interval,
    }
