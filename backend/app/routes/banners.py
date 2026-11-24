from fastapi import APIRouter, HTTPException, Depends, Request
from typing import Optional, List
from datetime import datetime, timezone
from pydantic import BaseModel, Field

from app.models.banner import HeroBanner
from app.models.core import AppConfig, DEFAULT_URGENT_ALERT
from app.auth.dependencies import get_admin_user
from app.models.user import User
from app.utils.helpers import log_action

router = APIRouter()


class CreateBannerRequest(BaseModel):
    title: Optional[str] = None
    subtitle: Optional[str] = None
    eyebrow: Optional[str] = None
    image_url: str
    mobile_image_url: Optional[str] = None
    cta_text: Optional[str] = None
    cta_link: Optional[str] = None
    priority: int = 1
    is_active: bool = True
    event_id: Optional[str] = None
    event_date: Optional[datetime] = None


class UpdateBannerRequest(BaseModel):
    title: Optional[str] = None
    subtitle: Optional[str] = None
    eyebrow: Optional[str] = None
    image_url: Optional[str] = None
    mobile_image_url: Optional[str] = None
    cta_text: Optional[str] = None
    cta_link: Optional[str] = None
    priority: Optional[int] = None
    is_active: Optional[bool] = None
    event_id: Optional[str] = None
    event_date: Optional[datetime] = None


class UpdateIntervalRequest(BaseModel):
    interval: int = Field(5, ge=2, le=30, description="Slide interval in seconds (2 to 30)")


class UrgentAlertUpdateRequest(BaseModel):
    is_active: bool = True
    badge: str = Field("URGENT ALERT", max_length=40)
    message: str = Field("", max_length=300)
    link_text: Optional[str] = Field(None, max_length=60)
    link_href: Optional[str] = Field(None, max_length=300)


# ── Public Endpoints ──────────────────────────────────────────────────────────

@router.get("/urgent-alert", summary="Get top urgent alert bar configuration")
async def get_urgent_alert():
    """Returns the top-bar urgent announcement configuration."""
    config = await AppConfig.find_one()
    alert = (
        config.urgent_alert
        if config and config.urgent_alert is not None
        else dict(DEFAULT_URGENT_ALERT)
    )
    # If the database contains the legacy default dummy text, deactivate it
    if alert and alert.get("message") == "Limited passes remaining for upcoming live events & festival shows. Secure your passes now!":
        alert["is_active"] = False
        if config:
            config.urgent_alert["is_active"] = False
            await config.save()
    return {"urgent_alert": alert}

@router.get("", summary="Get active homepage background banners")
async def get_active_banners():
    """Returns active banners for the homepage hero carousel and configured interval."""
    config = await AppConfig.find_one()
    interval = config.hero_banner_interval if config else 5

    banners = await HeroBanner.find(
        HeroBanner.is_active == True
    ).sort("-priority", "-created_at").to_list()

    serialized = []
    for b in banners:
        d = b.model_dump(by_alias=True)
        d["id"] = str(b.id)
        d["_id"] = str(b.id)
        serialized.append(d)

    return {
        "banners": serialized,
        "interval": interval,
    }


# ── Admin Endpoints ───────────────────────────────────────────────────────────

@router.get("/admin", summary="List all hero banners (Admin)")
async def list_admin_banners(admin: User = Depends(get_admin_user)):
    config = await AppConfig.find_one()
    interval = config.hero_banner_interval if config else 5

    banners = await HeroBanner.find().sort("-priority", "-created_at").to_list()

    serialized = []
    for b in banners:
        d = b.model_dump(by_alias=True)
        d["id"] = str(b.id)
        d["_id"] = str(b.id)
        serialized.append(d)

    return {
        "banners": serialized,
        "interval": interval,
    }


@router.post("/admin", status_code=201, summary="Create hero banner (Admin)")
async def create_banner(
    data: CreateBannerRequest,
    admin: User = Depends(get_admin_user),
):
    clean_url = data.image_url.strip()
    if not clean_url:
        raise HTTPException(400, "Image URL is required")

    banner = HeroBanner(
        title=data.title.strip() if data.title else None,
        subtitle=data.subtitle.strip() if data.subtitle else None,
        eyebrow=data.eyebrow.strip() if data.eyebrow else None,
        image_url=clean_url,
        mobile_image_url=data.mobile_image_url.strip() if data.mobile_image_url else None,
        cta_text=data.cta_text.strip() if data.cta_text else None,
        cta_link=data.cta_link.strip() if data.cta_link else None,
        priority=data.priority,
        is_active=data.is_active,
        event_id=data.event_id.strip() if data.event_id else None,
        event_date=data.event_date,
    )
    await banner.insert()

    d = banner.model_dump(by_alias=True)
    d["id"] = str(banner.id)
    d["_id"] = str(banner.id)
    return {"message": "Banner created successfully", "banner": d}


@router.patch("/admin/interval", summary="Update hero banner rotation interval (Admin)")
async def update_banner_interval(
    data: UpdateIntervalRequest,
    admin: User = Depends(get_admin_user),
):
    config = await AppConfig.find_one()
    if not config:
        config = AppConfig()
    config.hero_banner_interval = data.interval
    config.updated_at = datetime.now(timezone.utc)
    await config.save()

    return {"message": "Banner rotation interval updated", "interval": config.hero_banner_interval}


@router.patch("/admin/urgent-alert", summary="Update top urgent alert bar configuration (Admin)")
async def update_urgent_alert(
    data: UrgentAlertUpdateRequest,
    request: Request,
    admin: User = Depends(get_admin_user),
):
    badge = data.badge.strip() or "URGENT ALERT"
    message = data.message.strip()
    if data.is_active and not message:
        raise HTTPException(400, "Alert message is required when Urgent Alert is active")

    config = await AppConfig.find_one()
    if not config:
        config = AppConfig()

    alert_payload = {
        "is_active": data.is_active,
        "badge": badge,
        "message": message,
        "link_text": data.link_text.strip() if data.link_text and data.link_text.strip() else None,
        "link_href": data.link_href.strip() if data.link_href and data.link_href.strip() else None,
    }
    config.urgent_alert = alert_payload
    config.updated_at = datetime.now(timezone.utc)
    await config.save()
    await log_action(str(admin.id), "update_urgent_alert", "system", "urgent_alert", request, alert_payload)

    return {"message": "Urgent alert updated successfully", "urgent_alert": config.urgent_alert}


@router.patch("/admin/{banner_id}", summary="Update hero banner (Admin)")
async def update_banner(
    banner_id: str,
    data: UpdateBannerRequest,
    admin: User = Depends(get_admin_user),
):
    banner = await HeroBanner.get(banner_id)
    if not banner:
        raise HTTPException(404, "Banner not found")

    update_dict = data.model_dump(exclude_unset=True)
    update_dict["updated_at"] = datetime.now(timezone.utc)

    for field, val in update_dict.items():
        if isinstance(val, str):
            val = val.strip() or None
        setattr(banner, field, val)

    await banner.save()

    d = banner.model_dump(by_alias=True)
    d["id"] = str(banner.id)
    d["_id"] = str(banner.id)
    return {"message": "Banner updated successfully", "banner": d}


@router.delete("/admin/{banner_id}", summary="Delete hero banner (Admin)")
async def delete_banner(
    banner_id: str,
    admin: User = Depends(get_admin_user),
):
    banner = await HeroBanner.get(banner_id)
    if not banner:
        raise HTTPException(404, "Banner not found")

    await banner.delete()
    return {"message": "Banner deleted successfully"}
