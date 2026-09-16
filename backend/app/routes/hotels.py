from fastapi import APIRouter, Query, HTTPException, Depends, Request
from typing import Optional, List
from datetime import datetime, timezone
import re
from pydantic import BaseModel

from app.models.hotel import Hotel, Room
from app.models.booking import Booking, BookingStatus
from app.auth.dependencies import get_current_user, get_admin_user
from app.utils import paginate, log_action, slugify
from app.utils.helpers import is_hotel_module_enabled as _is_hotel_module_enabled

router = APIRouter()


# Hotel module guard imported from utils


# ── Schemas ───────────────────────────────────────────────────────────────────

class HotelCreate(BaseModel):
    name: str
    description: str
    address: dict
    type: str
    amenities: List[str] = []
    images: List[str] = []
    cover_image: Optional[str] = None
    sku: Optional[str] = None
    star_rating: int = 3
    check_in_time: str = "14:00"
    check_out_time: str = "11:00"
    policies: dict = {}
    is_featured: bool = False
    is_active: bool = True

class HotelUpdate(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None
    amenities: Optional[List[str]] = None
    images: Optional[List[str]] = None
    cover_image: Optional[str] = None
    sku: Optional[str] = None
    star_rating: Optional[int] = None
    is_active: Optional[bool] = None
    is_featured: Optional[bool] = None


# ── Public Endpoints ──────────────────────────────────────────────────────────

@router.get("")
async def list_hotels(
    type: Optional[str] = None,
    city: Optional[str] = None,
    featured: Optional[bool] = None,
    min_price: Optional[float] = None,
    max_price: Optional[float] = None,
    sort: str = "created_at",
    order: int = -1,
    page: int = Query(1, ge=1),
    limit: int = Query(12, le=100),
):
    if not await _is_hotel_module_enabled():
        return {"data": [], "total": 0, "page": page, "pages": 0}

    query = {"is_active": True}
    if type:
        query["type"] = type
    if featured is not None:
        query["is_featured"] = featured
    if city:
        query["address.city"] = {"$regex": re.escape(city), "$options": "i"}

    hotels = await Hotel.find(query).sort([(sort, order)]).skip((page - 1) * limit).limit(limit).to_list()
    total = await Hotel.find(query).count()

    return {
        "data": [h.model_dump(by_alias=True) for h in hotels],
        "total": total,
        "page": page,
        "pages": (total + limit - 1) // limit,
    }


@router.get("/search")
async def search_hotels(
    q: str = Query(..., min_length=1),
    check_in: Optional[str] = None,
    check_out: Optional[str] = None,
    guests: int = 1,
    page: int = Query(1, ge=1),
    limit: int = Query(12, le=100),
):
    if not await _is_hotel_module_enabled():
        return {"data": [], "query": q}

    q_escaped = re.escape(q)
    query = {
        "is_active": True,
        "$or": [
            {"name": {"$regex": q_escaped, "$options": "i"}},
            {"address.city": {"$regex": q_escaped, "$options": "i"}},
            {"description": {"$regex": q_escaped, "$options": "i"}},
        ],
    }
    hotels = await Hotel.find(query).skip((page - 1) * limit).limit(limit).to_list()
    return {"data": [h.model_dump(by_alias=True) for h in hotels], "query": q}


@router.get("/{slug}")
async def get_hotel(slug: str):
    if not await _is_hotel_module_enabled():
        raise HTTPException(status_code=400, detail="Hotel booking module is temporarily disabled")

    hotel = await Hotel.find_one(Hotel.slug == slug, Hotel.is_active == True)
    if not hotel:
        raise HTTPException(status_code=404, detail="Hotel not found")
    rooms = await Room.find(Room.hotel_id == str(hotel.id), Room.is_available == True).to_list()
    return {
        **hotel.model_dump(by_alias=True),
        "rooms": [r.model_dump(by_alias=True) for r in rooms],
    }


@router.get("/{hotel_id}/availability")
async def check_availability(
    hotel_id: str,
    check_in: str = Query(...),
    check_out: str = Query(...),
    guests: int = Query(1, ge=1),
):
    if not await _is_hotel_module_enabled():
        raise HTTPException(status_code=400, detail="Hotel booking module is temporarily disabled")

    try:
        raw_in = datetime.fromisoformat(check_in)
        raw_out = datetime.fromisoformat(check_out)
    except ValueError:
        raise HTTPException(status_code=400, detail="Invalid date format, expected ISO format (YYYY-MM-DD)")

    check_in_dt = raw_in.replace(tzinfo=timezone.utc) if raw_in.tzinfo is None else raw_in
    check_out_dt = raw_out.replace(tzinfo=timezone.utc) if raw_out.tzinfo is None else raw_out

    if check_out_dt <= check_in_dt:
        raise HTTPException(status_code=400, detail="Check-out must be after check-in")

    if check_in_dt.date() < datetime.now(timezone.utc).date():
        raise HTTPException(status_code=400, detail="Check-in cannot be in the past")

    rooms = await Room.find(
        Room.hotel_id == hotel_id,
        Room.is_available == True,
        Room.max_guests >= guests,
    ).to_list()

    # Filter out rooms with conflicting bookings
    available = []
    for room in rooms:
        conflict = await Booking.find_one({
            "room_id": str(room.id),
            "status": {"$in": [BookingStatus.confirmed, BookingStatus.pending]},
            "$or": [
                {"check_in": {"$lt": check_out_dt}, "check_out": {"$gt": check_in_dt}},
            ],
        })
        if not conflict:
            available.append(room.model_dump(by_alias=True))

    nights = (check_out_dt - check_in_dt).days
    return {"available_rooms": available, "nights": nights, "check_in": check_in, "check_out": check_out}


@router.get("/status/enabled", summary="Check global hotel module status")
async def get_hotel_status():
    enabled = await _is_hotel_module_enabled()
    return {"is_hotel_section_enabled": enabled}


# ── Admin Endpoints ───────────────────────────────────────────────────────────

@router.post("", status_code=201, dependencies=[Depends(get_admin_user)])
async def create_hotel(body: HotelCreate, request: Request, admin=Depends(get_admin_user)):
    from app.utils.sku import generate_unique_sku
    data = body.model_dump()
    if not data.get("sku"):
        data["sku"] = await generate_unique_sku("HTL", Hotel)
    hotel = Hotel(**data, slug=slugify(body.name))
    await hotel.insert()
    await log_action(str(admin.id), "create_hotel", "hotel", str(hotel.id), request)
    return hotel.model_dump(by_alias=True)


@router.patch("/{hotel_id}", dependencies=[Depends(get_admin_user)])
async def update_hotel(hotel_id: str, body: HotelUpdate, request: Request, admin=Depends(get_admin_user)):
    hotel = await Hotel.get(hotel_id)
    if not hotel:
        raise HTTPException(status_code=404, detail="Hotel not found")

    update_data = body.model_dump(exclude_none=True)
    for k, v in update_data.items():
        setattr(hotel, k, v)
    hotel.updated_at = datetime.now(timezone.utc)
    await hotel.save()
    await log_action(str(admin.id), "update_hotel", "hotel", hotel_id, request, update_data)
    return hotel.model_dump(by_alias=True)


@router.delete("/{hotel_id}", dependencies=[Depends(get_admin_user)])
async def delete_hotel(hotel_id: str, request: Request, admin=Depends(get_admin_user)):
    hotel = await Hotel.get(hotel_id)
    if not hotel:
        raise HTTPException(status_code=404, detail="Hotel not found")
    hotel.is_active = False
    await hotel.save()
    await log_action(str(admin.id), "delete_hotel", "hotel", hotel_id, request)
    return {"message": "Hotel deactivated"}
