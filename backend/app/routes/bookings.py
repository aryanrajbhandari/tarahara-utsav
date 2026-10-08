from fastapi import APIRouter, HTTPException, Depends, Request
from pydantic import BaseModel, Field
from typing import Optional
from datetime import datetime, timedelta, timezone
from beanie import PydanticObjectId

from app.models.booking import Booking, BookingStatus
from app.models.palace import BanquetHall, PartyPalace, Room, Hotel
from app.models.payment import Payment, PaymentStatus
from app.models.user import UserRole
from app.auth.dependencies import get_current_user
from app.utils import log_action, send_booking_confirmation

router = APIRouter()

PENDING_BOOKING_TTL_MINUTES = 30


# ── Stale Booking Cleanup ─────────────────────────────────────────────────────

async def expire_stale_pending_bookings() -> int:
    """Cancel pending bookings older than TTL and release claimed event dates."""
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
        target_id = b.hall_id or b.room_id
        if target_id:
            await BanquetHall.get_motor_collection().update_one(
                {"_id": PydanticObjectId(target_id)},
                {"$pullAll": {"booked_nights": nights_list}},
            )
    return len(stale)


class BookingCreate(BaseModel):
    hall_id: Optional[str] = None
    room_id: Optional[str] = None  # backward-compatible alias
    event_type: Optional[str] = None
    check_in: str
    check_out: str
    guests: int = Field(..., ge=1, le=5000, description="Guests count must be between 1 and 5000")
    special_requests: Optional[str] = None


class BookingCancel(BaseModel):
    reason: Optional[str] = None


@router.post("", status_code=201)
async def create_booking(
    body: BookingCreate,
    request: Request,
    user=Depends(get_current_user),
):
    from app.utils.helpers import is_palace_module_enabled
    if not await is_palace_module_enabled():
        raise HTTPException(status_code=400, detail="Party palace booking module is temporarily disabled")

    target_hall_id = body.hall_id or body.room_id
    if not target_hall_id:
        raise HTTPException(status_code=400, detail="Banquet hall or space selection is required")

    check_in_dt = datetime.fromisoformat(body.check_in)
    check_out_dt = datetime.fromisoformat(body.check_out)

    if check_out_dt <= check_in_dt:
        raise HTTPException(status_code=400, detail="Check-out must be after check-in")

    if check_in_dt.date() < datetime.now(timezone.utc).date():
        raise HTTPException(status_code=400, detail="Check-in cannot be in the past")

    hall = await BanquetHall.get(target_hall_id)
    if not hall or not hall.is_available:
        raise HTTPException(status_code=404, detail="Banquet hall or celebration space not found or unavailable")

    # ── Double-booking prevention (fast pre-check) ───────────────────────────
    conflict = await Booking.find_one({
        "$or": [{"hall_id": target_hall_id}, {"room_id": target_hall_id}],
        "status": {"$in": [BookingStatus.confirmed, BookingStatus.pending]},
        "check_in": {"$lt": check_out_dt},
        "check_out": {"$gt": check_in_dt},
    })
    if conflict:
        raise HTTPException(status_code=409, detail="Venue space not available for selected dates")

    nights = max(1, (check_out_dt - check_in_dt).days)

    # ── Atomic claim of the event dates on the hall document ─────────────────
    nights_list = [d.date().isoformat() for d in (
        check_in_dt + timedelta(days=i) for i in range(nights)
    )]
    claimed = await BanquetHall.get_motor_collection().find_one_and_update(
        {"_id": hall.id, "booked_nights": {"$nin": nights_list}},
        {"$push": {"booked_nights": {"$each": nights_list}}},
    )
    if not claimed:
        raise HTTPException(status_code=409, detail="Venue space not available for selected dates")

    total_price = round(hall.base_price * nights, 2)
    palace_id = getattr(hall, "palace_id", getattr(hall, "hotel_id", None))

    booking = Booking(
        user_id=str(user.id),
        palace_id=palace_id,
        hall_id=target_hall_id,
        hotel_id=palace_id,
        room_id=target_hall_id,
        event_type=body.event_type,
        check_in=check_in_dt,
        check_out=check_out_dt,
        guests=body.guests,
        nights=nights,
        base_price=hall.base_price,
        total_price=total_price,
        special_requests=body.special_requests,
    )
    await booking.insert()
    await log_action(str(user.id), "create_booking", "booking", str(booking.id), request)

    return {
        **booking.model_dump(by_alias=True),
        "room_name": hall.name,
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
        palace_id = b.palace_id or b.hotel_id
        hall_id = b.hall_id or b.room_id
        palace = await PartyPalace.get(palace_id) if palace_id else None
        hall = await BanquetHall.get(hall_id) if hall_id else None
        d["palace_name"] = palace.name if palace else "Party Palace"
        d["hotel_name"] = d["palace_name"]
        d["venue_name"] = d["palace_name"]
        d["palace_image"] = palace.cover_image or (palace.images[0] if palace and palace.images else None)
        d["hotel_image"] = d["palace_image"]
        d["palace_city"] = palace.address.get("city", "Kathmandu") if palace and isinstance(palace.address, dict) else "Kathmandu"
        d["hotel_city"] = d["palace_city"]
        d["hall_name"] = hall.name if hall else "Banquet Hall"
        d["room_name"] = d["hall_name"]
        d["hall_type"] = hall.type if hall else "Celebration Space"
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

    # Release the claimed event dates so the hall becomes bookable again
    nights_list = [
        (booking.check_in + timedelta(days=i)).date().isoformat()
        for i in range(booking.nights)
    ]
    target_id = booking.hall_id or booking.room_id
    if target_id:
        await BanquetHall.get_motor_collection().update_one(
            {"_id": PydanticObjectId(target_id)},
            {"$pullAll": {"booked_nights": nights_list}},
        )

    await log_action(str(user.id), "cancel_booking", "booking", booking_id, request)

    return {"message": "Booking cancelled", "booking_id": booking_id}



