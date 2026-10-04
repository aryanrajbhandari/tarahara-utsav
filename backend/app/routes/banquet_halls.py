from fastapi import APIRouter, HTTPException, Depends, Query, Request
from pydantic import BaseModel
from typing import Optional, List
from datetime import datetime, timezone

from app.models.palace import BanquetHall, PartyPalace
from app.models.booking import Booking, BookingStatus
from app.auth.dependencies import get_admin_user, get_admin_or_owner_user
from app.utils.helpers import log_action, is_palace_module_enabled as _is_palace_module_enabled

router = APIRouter()


class BanquetHallCreate(BaseModel):
    palace_id: Optional[str] = None
    hotel_id: Optional[str] = None  # backward-compatible alias
    name: str
    hall_number: Optional[str] = None
    type: str = "Grand Banquet Hall"
    description: str
    amenities: List[str] = []
    images: List[str] = []
    max_guests: int = 250
    base_price: float
    weekend_price: Optional[float] = None
    size_sqm: Optional[float] = None
    shift_type: Optional[str] = "Full Day"

class BanquetHallUpdate(BaseModel):
    name: Optional[str] = None
    hall_number: Optional[str] = None
    type: Optional[str] = None
    description: Optional[str] = None
    amenities: Optional[List[str]] = None
    images: Optional[List[str]] = None
    max_guests: Optional[int] = None
    base_price: Optional[float] = None
    weekend_price: Optional[float] = None
    size_sqm: Optional[float] = None
    shift_type: Optional[str] = None
    is_available: Optional[bool] = None


# ── Public Endpoints ──────────────────────────────────────────────────────────

@router.get("")
async def list_halls(
    palace_id: Optional[str] = None,
    hotel_id: Optional[str] = None,
    type: Optional[str] = None,
    max_guests: Optional[int] = None,
    page: int = Query(1, ge=1),
    limit: int = Query(20, le=100),
):
    if not await _is_palace_module_enabled():
        return {"data": [], "total": 0}

    target_palace_id = palace_id or hotel_id
    query: dict = {"is_available": True}
    if target_palace_id:
        query["$or"] = [{"palace_id": target_palace_id}, {"hotel_id": target_palace_id}]
    if type and type != "All":
        query["type"] = type
    if max_guests:
        query["max_guests"] = {"$gte": max_guests}

    halls = (
        await BanquetHall.find(query)
        .sort([("base_price", 1)])
        .skip((page - 1) * limit)
        .limit(limit)
        .to_list()
    )
    total = await BanquetHall.find(query).count()
    return {"data": [h.model_dump(by_alias=True) for h in halls], "total": total}


@router.get("/{hall_id}")
async def get_hall(hall_id: str):
    if not await _is_palace_module_enabled():
        raise HTTPException(status_code=400, detail="Party palace booking module is temporarily disabled")

    hall = await BanquetHall.get(hall_id)
    if not hall:
        raise HTTPException(404, "Banquet hall or celebration space not found")
    return hall.model_dump(by_alias=True)


@router.get("/{hall_id}/bookings")
async def hall_bookings(hall_id: str, page: int = Query(1, ge=1), limit: int = 20):
    """Upcoming bookings for a banquet hall space (dates only)."""
    if not await _is_palace_module_enabled():
        return {"data": []}

    query = {
        "$or": [{"hall_id": hall_id}, {"room_id": hall_id}],
        "status": {"$in": [BookingStatus.confirmed, BookingStatus.pending]},
        "check_in": {"$gte": datetime.now(timezone.utc)},
    }
    bookings = (
        await Booking.find(query)
        .sort([("check_in", 1)])
        .skip((page - 1) * limit)
        .limit(limit)
        .to_list()
    )
    return {
        "data": [
            {"check_in": b.check_in, "check_out": b.check_out, "status": b.status}
            for b in bookings
        ]
    }


# ── Admin Endpoints ───────────────────────────────────────────────────────────

@router.post("", status_code=201, dependencies=[Depends(get_admin_or_owner_user)])
async def create_hall(body: BanquetHallCreate, request: Request, admin=Depends(get_admin_or_owner_user)):
    target_palace_id = body.palace_id or body.hotel_id
    if not target_palace_id:
        raise HTTPException(status_code=400, detail="Party palace ID is required")

    palace = await PartyPalace.get(target_palace_id)
    if not palace:
        raise HTTPException(status_code=404, detail="Parent party palace not found")

    if admin.role in ("palace_owner", "hotel_owner") and palace.owner_id != str(admin.id):
        raise HTTPException(status_code=403, detail="You do not own this party palace")

    data = body.model_dump()
    data["palace_id"] = target_palace_id
    hall = BanquetHall(**data)
    await hall.insert()
    await log_action(str(admin.id), "create_banquet_hall", "hall", str(hall.id), request)
    return hall.model_dump(by_alias=True)


@router.patch("/{hall_id}", dependencies=[Depends(get_admin_or_owner_user)])
async def update_hall(hall_id: str, body: BanquetHallUpdate, request: Request, admin=Depends(get_admin_or_owner_user)):
    hall = await BanquetHall.get(hall_id)
    if not hall:
        raise HTTPException(status_code=404, detail="Banquet hall not found")

    palace_id = getattr(hall, "palace_id", getattr(hall, "hotel_id", None))
    if admin.role in ("palace_owner", "hotel_owner") and palace_id:
        palace = await PartyPalace.get(palace_id)
        if not palace or palace.owner_id != str(admin.id):
            raise HTTPException(status_code=403, detail="You do not own the parent party palace")

    updates = body.model_dump(exclude_none=True)
    for k, v in updates.items():
        setattr(hall, k, v)
    await hall.save()
    await log_action(str(admin.id), "update_banquet_hall", "hall", hall_id, request, updates)
    return hall.model_dump(by_alias=True)


@router.delete("/{hall_id}", dependencies=[Depends(get_admin_or_owner_user)])
async def delete_hall(hall_id: str, request: Request, admin=Depends(get_admin_or_owner_user)):
    hall = await BanquetHall.get(hall_id)
    if not hall:
        raise HTTPException(status_code=404, detail="Banquet hall not found")

    palace_id = getattr(hall, "palace_id", getattr(hall, "hotel_id", None))
    if admin.role in ("palace_owner", "hotel_owner") and palace_id:
        palace = await PartyPalace.get(palace_id)
        if not palace or palace.owner_id != str(admin.id):
            raise HTTPException(status_code=403, detail="You do not own the parent party palace")

    hall.is_available = False
    await hall.save()
    await log_action(str(admin.id), "deactivate_banquet_hall", "hall", hall_id, request)
    return {"message": "Banquet hall deactivated"}
