from fastapi import APIRouter, HTTPException, Depends, Query
from pydantic import BaseModel
from typing import Optional, List
from datetime import datetime, timezone

from app.models.hotel import Room
from app.models.booking import Booking, BookingStatus
from app.auth.dependencies import get_admin_user
from app.utils.helpers import log_action, is_hotel_module_enabled as _is_hotel_module_enabled
from fastapi import Request

router = APIRouter()


# Hotel module guard imported from utils


class RoomCreate(BaseModel):
    hotel_id: str
    name: str
    room_number: str
    type: str
    description: str
    amenities: List[str] = []
    images: List[str] = []
    max_guests: int = 2
    base_price: float
    weekend_price: Optional[float] = None
    size_sqm: Optional[float] = None
    bed_type: Optional[str] = None
    floor: Optional[int] = None

class RoomUpdate(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None
    amenities: Optional[List[str]] = None
    images: Optional[List[str]] = None
    max_guests: Optional[int] = None
    base_price: Optional[float] = None
    weekend_price: Optional[float] = None
    size_sqm: Optional[float] = None
    bed_type: Optional[str] = None
    is_available: Optional[bool] = None


# ── Public ─────────────────────────────────────────────────────────────────────

@router.get("")
async def list_rooms(
    hotel_id: Optional[str] = None,
    type: Optional[str]     = None,
    max_guests: Optional[int] = None,
    page: int  = Query(1, ge=1),
    limit: int = Query(20, le=100),
):
    if not await _is_hotel_module_enabled():
        return {"data": [], "total": 0}

    query: dict = {"is_available": True}
    if hotel_id:   query["hotel_id"]   = hotel_id
    if type:       query["type"]       = type
    if max_guests: query["max_guests"] = {"$gte": max_guests}

    rooms = (
        await Room.find(query)
        .sort([("base_price", 1)])
        .skip((page - 1) * limit)
        .limit(limit)
        .to_list()
    )
    total = await Room.find(query).count()
    return {"data": [r.model_dump(by_alias=True) for r in rooms], "total": total}


@router.get("/{room_id}")
async def get_room(room_id: str):
    if not await _is_hotel_module_enabled():
        raise HTTPException(status_code=400, detail="Hotel booking module is temporarily disabled")

    room = await Room.get(room_id)
    if not room:
        raise HTTPException(404, "Room not found")
    return room.model_dump(by_alias=True)


@router.get("/{room_id}/bookings")
async def room_bookings(room_id: str, page: int = Query(1, ge=1), limit: int = 20):
    """Public: upcoming confirmed bookings for a room (dates only, no PII)."""
    if not await _is_hotel_module_enabled():
        return {"data": []}

    query = {
        "room_id": room_id,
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
            {"check_in": str(b.check_in), "check_out": str(b.check_out)}
            for b in bookings
        ]
    }


# ── Admin ──────────────────────────────────────────────────────────────────────

@router.post("", status_code=201, dependencies=[Depends(get_admin_user)])
async def create_room(body: RoomCreate, request: Request, admin=Depends(get_admin_user)):
    room = Room(**body.model_dump())
    await room.insert()
    await log_action(str(admin.id), "create_room", "room", str(room.id), request)
    return room.model_dump(by_alias=True)


@router.patch("/{room_id}", dependencies=[Depends(get_admin_user)])
async def update_room(room_id: str, body: RoomUpdate, request: Request, admin=Depends(get_admin_user)):
    room = await Room.get(room_id)
    if not room:
        raise HTTPException(404, "Room not found")
    updates = body.model_dump(exclude_none=True)
    for k, v in updates.items():
        setattr(room, k, v)
    await room.save()
    await log_action(str(admin.id), "update_room", "room", room_id, request, updates)
    return room.model_dump(by_alias=True)


@router.delete("/{room_id}", dependencies=[Depends(get_admin_user)])
async def delete_room(room_id: str, request: Request, admin=Depends(get_admin_user)):
    room = await Room.get(room_id)
    if not room:
        raise HTTPException(404, "Room not found")
    room.is_available = False
    await room.save()
    await log_action(str(admin.id), "delete_room", "room", room_id, request)
    return {"message": "Room deactivated"}
