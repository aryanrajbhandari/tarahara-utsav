from fastapi import APIRouter, HTTPException, Depends, Request
from pydantic import BaseModel, Field
from typing import Optional
from datetime import datetime, timedelta, timezone
from beanie import PydanticObjectId

from app.models.booking import Booking, BookingStatus
from app.models.hotel import Room, Hotel
from app.models.payment import Payment, PaymentStatus
from app.models.user import UserRole
from app.auth.dependencies import get_current_user
from app.utils import log_action, send_booking_confirmation

router = APIRouter()

PENDING_BOOKING_TTL_MINUTES = 30


# ── Stale Booking Cleanup ─────────────────────────────────────────────────────

async def expire_stale_pending_bookings() -> int:
    """Cancel pending bookings older than TTL and release claimed room nights."""
    cutoff = datetime.now(timezone.utc) - timedelta(minutes=PENDING_BOOKING_TTL_MINUTES)
    stale = await Booking.find(
        Booking.status == BookingStatus.pending,
        Booking.created_at < cutoff,
    ).to_list()
    for b in stale:
        b.status = BookingStatus.cancelled
        b.cancellation_reason = "Expired unpaid reservation"
        b.cancelled_at = datetime.now(timezone.utc)
        b.updated_at = datetime.now(timezone.utc)
        await b.save()
        nights_list = [
            (b.check_in + timedelta(days=i)).date().isoformat()
            for i in range(b.nights)
        ]
        await Room.get_motor_collection().update_one(
            {"_id": PydanticObjectId(b.room_id)},
            {"$pullAll": {"booked_nights": nights_list}},
        )
    return len(stale)


class BookingCreate(BaseModel):
    room_id: str
    check_in: str
    check_out: str
    guests: int = Field(..., ge=1, le=20, description="Guests count must be between 1 and 20")
    special_requests: Optional[str] = None


class BookingCancel(BaseModel):
    reason: Optional[str] = None


@router.post("", status_code=201)
async def create_booking(
    body: BookingCreate,
    request: Request,
    user=Depends(get_current_user),
):
    from app.utils.helpers import is_hotel_module_enabled
    if not await is_hotel_module_enabled():
        raise HTTPException(status_code=400, detail="Hotel booking module is temporarily disabled")

    if body.guests < 1 or body.guests > 20:
        raise HTTPException(status_code=400, detail="Number of guests must be between 1 and 20")

    check_in_dt = datetime.fromisoformat(body.check_in)
    check_out_dt = datetime.fromisoformat(body.check_out)

    if check_out_dt <= check_in_dt:
        raise HTTPException(status_code=400, detail="Check-out must be after check-in")

    if check_in_dt.date() < datetime.now(timezone.utc).date():
        raise HTTPException(status_code=400, detail="Check-in cannot be in the past")

    room = await Room.get(body.room_id)
    if not room or not room.is_available:
        raise HTTPException(status_code=404, detail="Room not found or unavailable")

    if room.max_guests < body.guests:
        raise HTTPException(status_code=400, detail=f"Room supports max {room.max_guests} guests")

    # ── Double-booking prevention (fast pre-check) ───────────────────────────
    conflict = await Booking.find_one({
        "room_id": body.room_id,
        "status": {"$in": [BookingStatus.confirmed, BookingStatus.pending]},
        "check_in": {"$lt": check_out_dt},
        "check_out": {"$gt": check_in_dt},
    })
    if conflict:
        raise HTTPException(status_code=409, detail="Room not available for selected dates")

    nights = (check_out_dt - check_in_dt).days
    if nights <= 0:
        raise HTTPException(status_code=400, detail="Check-out must be after check-in")

    # ── Atomic claim of the nights on the room document ─────────────────────
    nights_list = [d.date().isoformat() for d in (
        check_in_dt + timedelta(days=i) for i in range(nights)
    )]
    claimed = await Room.get_motor_collection().find_one_and_update(
        {"_id": room.id, "booked_nights": {"$nin": nights_list}},
        {"$push": {"booked_nights": {"$each": nights_list}}},
    )
    if not claimed:
        raise HTTPException(status_code=409, detail="Room not available for selected dates")

    total_price = round(room.base_price * nights, 2)

    booking = Booking(
        user_id=str(user.id),
        hotel_id=room.hotel_id,
        room_id=body.room_id,
        check_in=check_in_dt,
        check_out=check_out_dt,
        guests=body.guests,
        nights=nights,
        base_price=room.base_price,
        total_price=total_price,
        special_requests=body.special_requests,
    )
    await booking.insert()
    await log_action(str(user.id), "create_booking", "booking", str(booking.id), request)

    return {
        **booking.model_dump(by_alias=True),
        "room_name": room.name,
        "nights": nights,
        "total_price": total_price,
    }


@router.get("/my")
async def my_bookings(user=Depends(get_current_user)):
    bookings = await Booking.find(
        Booking.user_id == str(user.id)
    ).sort([("created_at", -1)]).to_list()

    result = []
    for b in bookings:
        d = b.model_dump(by_alias=True)
        hotel = await Hotel.get(b.hotel_id)
        room = await Room.get(b.room_id)
        d["hotel_name"] = hotel.name if hotel else "Hotel"
        d["hotel_image"] = hotel.cover_image or (hotel.images[0] if hotel and hotel.images else None)
        d["hotel_city"] = hotel.address.get("city", "Kathmandu") if hotel and isinstance(hotel.address, dict) else "Kathmandu"
        d["room_name"] = room.name if room else "Room"
        d["room_number"] = room.room_number if room else "—"
        result.append(d)

    return {"data": result}


@router.get("/{booking_id}")
async def get_booking(booking_id: str, user=Depends(get_current_user)):
    booking = await Booking.get(booking_id)
    if not booking:
        raise HTTPException(status_code=404, detail="Booking not found")

    # Users can only see their own; admin can see all
    if str(booking.user_id) != str(user.id) and user.role != UserRole.admin:
        raise HTTPException(status_code=403, detail="Access denied")

    return booking.model_dump(by_alias=True)


@router.patch("/{booking_id}/cancel")
async def cancel_booking(
    booking_id: str,
    body: BookingCancel,
    request: Request,
    user=Depends(get_current_user),
):
    booking = await Booking.get(booking_id)
    if not booking:
        raise HTTPException(status_code=404, detail="Booking not found")

    if str(booking.user_id) != str(user.id) and user.role != UserRole.admin:
        raise HTTPException(status_code=403, detail="Access denied")

    if booking.status == BookingStatus.cancelled:
        raise HTTPException(status_code=400, detail="Booking already cancelled")
    if booking.status == BookingStatus.completed:
        raise HTTPException(status_code=400, detail="Cannot cancel a completed booking")

    booking.status = BookingStatus.cancelled
    booking.cancellation_reason = body.reason
    booking.cancelled_at = datetime.now(timezone.utc)
    booking.updated_at = datetime.now(timezone.utc)
    await booking.save()

    # Release the claimed nights so the room becomes bookable again
    nights_list = [
        (booking.check_in + timedelta(days=i)).date().isoformat()
        for i in range(booking.nights)
    ]
    await Room.get_motor_collection().update_one(
        {"_id": PydanticObjectId(booking.room_id)},
        {"$pullAll": {"booked_nights": nights_list}},
    )

    await log_action(str(user.id), "cancel_booking", "booking", booking_id, request)

    return {"message": "Booking cancelled", "booking_id": booking_id}



