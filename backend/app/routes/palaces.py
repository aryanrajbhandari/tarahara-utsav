from fastapi import APIRouter, Query, HTTPException, Depends, Request
from typing import Optional, List
from datetime import datetime, timezone
import re
from pydantic import BaseModel

from app.models.palace import PartyPalace, BanquetHall
from app.models.booking import Booking, BookingStatus
from app.auth.dependencies import get_current_user, get_admin_user, get_admin_or_owner_user
from app.utils import log_action, slugify
from app.utils.helpers import is_palace_module_enabled as _is_palace_module_enabled

router = APIRouter()


# ── Schemas ───────────────────────────────────────────────────────────────────

class PalaceCreate(BaseModel):
    name: str
    description: str
    address: dict
    type: str = "Party Palace"
    amenities: List[str] = []
    images: List[str] = []
    cover_image: Optional[str] = None
    sku: Optional[str] = None
    capacity: int = 500
    event_start_time: str = "09:00 AM"
    event_end_time: str = "11:00 PM"
    catering_policy: str = "In-house & Outside Catering Permitted"
    policies: dict = {}
    is_featured: bool = False
    is_active: bool = True

class PalaceUpdate(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None
    address: Optional[dict] = None
    type: Optional[str] = None
    amenities: Optional[List[str]] = None
    images: Optional[List[str]] = None
    cover_image: Optional[str] = None
    sku: Optional[str] = None
    capacity: Optional[int] = None
    event_start_time: Optional[str] = None
    event_end_time: Optional[str] = None
    catering_policy: Optional[str] = None
    policies: Optional[dict] = None
    is_active: Optional[bool] = None
    is_featured: Optional[bool] = None


# ── Public Endpoints ──────────────────────────────────────────────────────────

@router.get("")
async def list_palaces(
    type: Optional[str] = None,
    city: Optional[str] = None,
    featured: Optional[bool] = None,
    sort: str = "created_at",
    order: int = -1,
    page: int = Query(1, ge=1),
    limit: int = Query(12, le=100),
):
    if not await _is_palace_module_enabled():
        return {"data": [], "total": 0, "page": page, "pages": 0}

    query = {"is_active": True}
    if type and type != "All":
        query["type"] = type
    if featured is not None:
        query["is_featured"] = featured
    if city:
        query["address.city"] = {"$regex": re.escape(city), "$options": "i"}

    palaces = await PartyPalace.find(query).sort([(sort, order)]).skip((page - 1) * limit).limit(limit).to_list()
    total = await PartyPalace.find(query).count()

    # Enrich with banquet halls for min price and guest preview
    enriched = []
    for p in palaces:
        d = p.model_dump(by_alias=True)
        halls = await BanquetHall.find(
            BanquetHall.palace_id == str(p.id),
            BanquetHall.is_available == True
        ).to_list()
        d["rooms"] = [h.model_dump(by_alias=True) for h in halls]
        d["halls"] = d["rooms"]
        enriched.append(d)

    return {
        "data": enriched,
        "total": total,
        "page": page,
        "pages": (total + limit - 1) // limit,
    }


@router.get("/search")
async def search_palaces(
    q: str = Query(..., min_length=1),
    check_in: Optional[str] = None,
    check_out: Optional[str] = None,
    guests: int = 1,
    page: int = Query(1, ge=1),
    limit: int = Query(12, le=100),
):
    if not await _is_palace_module_enabled():
        return {"data": [], "query": q}

    q_escaped = re.escape(q)
    query = {
        "is_active": True,
        "$or": [
            {"name": {"$regex": q_escaped, "$options": "i"}},
            {"address.city": {"$regex": q_escaped, "$options": "i"}},
            {"address.street": {"$regex": q_escaped, "$options": "i"}},
            {"description": {"$regex": q_escaped, "$options": "i"}},
            {"type": {"$regex": q_escaped, "$options": "i"}},
        ],
    }
    palaces = await PartyPalace.find(query).skip((page - 1) * limit).limit(limit).to_list()
    enriched = []
    for p in palaces:
        d = p.model_dump(by_alias=True)
        halls = await BanquetHall.find(
            BanquetHall.palace_id == str(p.id),
            BanquetHall.is_available == True
        ).to_list()
        d["rooms"] = [h.model_dump(by_alias=True) for h in halls]
        d["halls"] = d["rooms"]
        enriched.append(d)

    return {"data": enriched, "query": q}


@router.get("/status/enabled", summary="Check global party palace module status")
async def get_palace_status():
    enabled = await _is_palace_module_enabled()
    return {
        "is_party_palace_section_enabled": enabled,
        "is_hotel_section_enabled": enabled,  # backward compatibility
    }


@router.get("/{slug}")
async def get_palace(slug: str):
    if not await _is_palace_module_enabled():
        raise HTTPException(status_code=400, detail="Party palace booking module is temporarily disabled")

    palace = await PartyPalace.find_one(PartyPalace.slug == slug, PartyPalace.is_active == True)
    if not palace:
        # Check by ID if slug not found
        try:
            palace = await PartyPalace.get(slug)
        except Exception:
            pass
    if not palace or not palace.is_active:
        raise HTTPException(status_code=404, detail="Party palace or celebration venue not found")

    halls = await BanquetHall.find(BanquetHall.palace_id == str(palace.id), BanquetHall.is_available == True).to_list()
    hall_dicts = [h.model_dump(by_alias=True) for h in halls]
    return {
        **palace.model_dump(by_alias=True),
        "halls": hall_dicts,
        "rooms": hall_dicts,  # backward compatibility
    }


@router.get("/{palace_id}/availability")
async def check_availability(
    palace_id: str,
    check_in: str = Query(...),
    check_out: str = Query(...),
    guests: int = Query(10, ge=1),
):
    if not await _is_palace_module_enabled():
        raise HTTPException(status_code=400, detail="Party palace booking module is temporarily disabled")

    try:
        raw_in = datetime.fromisoformat(check_in)
        raw_out = datetime.fromisoformat(check_out)
    except ValueError:
        raise HTTPException(status_code=400, detail="Invalid date format, expected ISO format (YYYY-MM-DD)")

    check_in_dt = raw_in.replace(tzinfo=timezone.utc) if raw_in.tzinfo is None else raw_in
    check_out_dt = raw_out.replace(tzinfo=timezone.utc) if raw_out.tzinfo is None else raw_out

    if check_out_dt <= check_in_dt:
        raise HTTPException(status_code=400, detail="End date must be after start date")

    halls = await BanquetHall.find(
        BanquetHall.palace_id == palace_id,
        BanquetHall.is_available == True,
    ).to_list()

    # Filter out halls with conflicting bookings
    available = []
    for hall in halls:
        conflict = await Booking.find_one({
            "$or": [{"hall_id": str(hall.id)}, {"room_id": str(hall.id)}],
            "status": {"$in": [BookingStatus.confirmed, BookingStatus.pending]},
            "$or": [
                {"check_in": {"$lt": check_out_dt}, "check_out": {"$gt": check_in_dt}},
            ],
        })
        if not conflict:
            available.append(hall.model_dump(by_alias=True))

    nights = max(1, (check_out_dt - check_in_dt).days)
    return {
        "available_halls": available,
        "available_rooms": available,  # backward compatibility
        "nights": nights,
        "check_in": check_in,
        "check_out": check_out
    }


# ── Admin Endpoints ───────────────────────────────────────────────────────────

@router.post("", status_code=201, dependencies=[Depends(get_admin_or_owner_user)])
async def create_palace(body: PalaceCreate, request: Request, admin=Depends(get_admin_or_owner_user)):
    from app.utils.sku import generate_unique_sku
    data = body.model_dump()
    if not data.get("sku"):
        data["sku"] = await generate_unique_sku("PAL", PartyPalace)
    
    # If palace_owner, associate owner_id and set inactive pending approval
    if admin.role in ("palace_owner", "hotel_owner"):
        data["owner_id"] = str(admin.id)
        data["is_active"] = False

    palace = PartyPalace(**data, slug=slugify(body.name))
    await palace.insert()
    await log_action(str(admin.id), "create_party_palace", "palace", str(palace.id), request)
    return palace.model_dump(by_alias=True)


@router.patch("/{palace_id}", dependencies=[Depends(get_admin_or_owner_user)])
async def update_palace(palace_id: str, body: PalaceUpdate, request: Request, admin=Depends(get_admin_or_owner_user)):
    palace = await PartyPalace.get(palace_id)
    if not palace:
        raise HTTPException(status_code=404, detail="Party palace not found")

    if admin.role in ("palace_owner", "hotel_owner") and palace.owner_id != str(admin.id):
        raise HTTPException(status_code=403, detail="Not authorized to edit this party palace")

    update_data = body.model_dump(exclude_none=True)
    if admin.role in ("palace_owner", "hotel_owner") and "is_featured" in update_data:
        del update_data["is_featured"]  # only super admin can toggle featured

    for k, v in update_data.items():
        setattr(palace, k, v)
    palace.updated_at = datetime.now(timezone.utc)
    await palace.save()
    await log_action(str(admin.id), "update_party_palace", "palace", palace_id, request, update_data)
    return palace.model_dump(by_alias=True)


@router.delete("/{palace_id}", dependencies=[Depends(get_admin_or_owner_user)])
async def delete_palace(palace_id: str, request: Request, admin=Depends(get_admin_or_owner_user)):
    palace = await PartyPalace.get(palace_id)
    if not palace:
        raise HTTPException(status_code=404, detail="Party palace not found")

    if admin.role in ("palace_owner", "hotel_owner") and palace.owner_id != str(admin.id):
        raise HTTPException(status_code=403, detail="Not authorized to delete this party palace")

    palace.is_active = False
    palace.updated_at = datetime.now(timezone.utc)
    await palace.save()
    await log_action(str(admin.id), "delete_party_palace", "palace", palace_id, request)
    return {"message": "Party palace deactivated successfully"}
