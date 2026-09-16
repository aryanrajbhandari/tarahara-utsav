"""
Admin Routes — TaraHarAutsav
Full admin panel API covering:
  - Dashboard analytics (scoped per role)
  - Hotel & room management (multi-vendor)
  - Event management (Super Admin only)
  - Product & inventory management (Super Admin only)
  - Booking management (scoped per role)
  - Order management (Super Admin only)
  - Ticket management (Super Admin only)
  - User management (Super Admin only)
  - Review moderation (Super Admin only)
  - CMS (banners, featured) (Super Admin only)
  - Revenue reports (scoped per role)
  - Audit logs (Super Admin only)
"""

from fastapi import APIRouter, HTTPException, Depends, Query, Request
from pydantic import BaseModel, EmailStr
from typing import Optional, List
from datetime import datetime, timezone, timedelta
import re
from beanie import PydanticObjectId

from app.models.user import User, UserRole
from app.models.hotel import Hotel, Room
from app.models.booking import Booking, BookingStatus
from app.models.event import Event, Ticket
from app.models.ecommerce import Product, Order, OrderStatus
from app.models.review import Review
from app.models.payment import Payment
from app.models.core import AuditLog, AppConfig
from app.models.voting import VotingCampaign, Contestant

from app.auth.dependencies import get_admin_user, get_admin_or_owner_user
from app.database.connection import get_db
from app.utils.helpers import log_action

router = APIRouter(dependencies=[Depends(get_admin_or_owner_user)])


def _require_super_admin(admin):
    """Raise 403 if the caller is not a Super Admin."""
    if admin.role != UserRole.admin:
        raise HTTPException(
            status_code=403,
            detail="Super Admin access required for this action",
        )


def _is_owner(admin) -> bool:
    """Return True if caller is a hotel owner (not a super admin)."""
    return admin.role == UserRole.hotel_owner


async def _verify_hotel_ownership(hotel_id: str, admin) -> "Hotel":
    """Fetch hotel and raise 403 if the hotel_owner does not own it."""
    hotel = await Hotel.get(hotel_id)
    if not hotel:
        raise HTTPException(404, "Hotel not found")
    if _is_owner(admin) and hotel.owner_id != str(admin.id):
        raise HTTPException(403, "You do not have permission to manage this hotel")
    return hotel


async def _verify_room_ownership(room_id: str, admin) -> "Room":
    """Fetch room and raise 403 if the hotel_owner does not own the parent hotel."""
    room = await Room.get(room_id)
    if not room:
        raise HTTPException(404, "Room not found")
    if _is_owner(admin):
        hotel = await Hotel.get(room.hotel_id)
        if not hotel or hotel.owner_id != str(admin.id):
            raise HTTPException(403, "You do not have permission to manage this room")
    return room


async def _get_owned_hotel_ids(admin) -> Optional[List[str]]:
    """Return list of hotel IDs owned by this user. None means all (super admin)."""
    if not _is_owner(admin):
        return None
    hotels = await Hotel.find({"owner_id": str(admin.id)}).to_list()
    return [str(h.id) for h in hotels]


# =============================================================================
# SECTION 1 — DASHBOARD & ANALYTICS
# =============================================================================

@router.get("/dashboard", summary="Main dashboard summary")
async def dashboard(admin=Depends(get_admin_or_owner_user)):
    now = datetime.now(timezone.utc)
    som      = now.replace(day=1, hour=0, minute=0, second=0, microsecond=0)
    last_som = (som - timedelta(days=1)).replace(day=1)
    db = get_db()

    # For hotel owners, scope all queries to their owned hotels only
    owned_ids = await _get_owned_hotel_ids(admin)

    def _booking_match(since, extra=None):
        q = {"status": "confirmed", "created_at": {"$gte": since}}
        if owned_ids is not None:
            q["hotel_id"] = {"$in": owned_ids}
        if extra:
            q.update(extra)
        return q

    async def hotel_revenue(since):
        r = await db["bookings"].aggregate([
            {"$match": _booking_match(since)},
            {"$group": {"_id": None, "total": {"$sum": "$total_price"}}},
        ]).to_list(1)
        return r[0]["total"] if r else 0.0

    async def order_revenue(since):
        if owned_ids is not None:
            return 0.0  # Hotel owners don't see e-commerce revenue
        r = await db["orders"].aggregate([
            {"$match": {"status": {"$in": ["confirmed", "delivered"]}, "created_at": {"$gte": since}}},
            {"$group": {"_id": None, "total": {"$sum": "$total"}}},
        ]).to_list(1)
        return r[0]["total"] if r else 0.0

    hotel_rev_cur  = await hotel_revenue(som)
    hotel_rev_prev = await hotel_revenue(last_som)
    order_rev_cur  = await order_revenue(som)
    order_rev_prev = await order_revenue(last_som)

    total_cur  = hotel_rev_cur + order_rev_cur
    total_prev = hotel_rev_prev + order_rev_prev

    def pct(cur, prev):
        if prev == 0:
            return 100.0 if cur > 0 else 0.0
        return round((cur - prev) / prev * 100, 1)

    booking_q_cur  = {"created_at": {"$gte": som}}
    booking_q_prev = {"created_at": {"$gte": last_som, "$lt": som}}
    if owned_ids is not None:
        booking_q_cur["hotel_id"]  = {"$in": owned_ids}
        booking_q_prev["hotel_id"] = {"$in": owned_ids}

    bookings_cur  = await Booking.find(booking_q_cur).count()
    bookings_prev = await Booking.find(booking_q_prev).count()

    base = {
        "bookings_this_month": bookings_cur,
        "hotel_revenue":       round(hotel_rev_cur, 2),
        "total_revenue":       round(total_cur, 2),
        "revenue_change_pct":  pct(total_cur, total_prev),
        "booking_change_pct":  pct(bookings_cur, bookings_prev),
    }

    if owned_ids is not None:
        # Hotel owner scoped dashboard — no platform-wide data
        base["total_hotels"] = len(owned_ids)
        return base

    # Super Admin — full platform view
    base.update({
        "total_users":     await User.count(),
        "total_hotels":    await Hotel.find({"is_active": True}).count(),
        "total_events":    await Event.find({"is_active": True}).count(),
        "total_products":  await Product.find({"is_active": True}).count(),
        "tickets_this_month": await Ticket.find({"created_at": {"$gte": som}}).count(),
        "orders_this_month":  await Order.find({"created_at": {"$gte": som}}).count(),
        "order_revenue":   round(order_rev_cur, 2),
    })
    return base


@router.get("/analytics/revenue/monthly", summary="Monthly revenue breakdown")
async def monthly_revenue(months: int = Query(12, le=24), admin=Depends(get_admin_or_owner_user)):
    _require_super_admin(admin)
    db = get_db()

    def rev_pipe(collection, status_filter, amount_field):
        return [
            {"$match": {"status": {"$in": status_filter}}},
            {"$group": {
                "_id":     {"year": {"$year": "$created_at"}, "month": {"$month": "$created_at"}},
                "revenue": {"$sum": f"${amount_field}"},
                "count":   {"$sum": 1},
            }},
            {"$sort": {"_id.year": 1, "_id.month": 1}},
            {"$limit": months},
        ]

    return {
        "hotel_bookings": await db["bookings"].aggregate(
            rev_pipe("bookings", ["confirmed"], "total_price")).to_list(None),
        "shop_orders":    await db["orders"].aggregate(
            rev_pipe("orders", ["confirmed", "delivered"], "total")).to_list(None),
        "event_tickets":  await db["tickets"].aggregate([
            {"$group": {
                "_id":     {"year": {"$year": "$created_at"}, "month": {"$month": "$created_at"}},
                "revenue": {"$sum": "$total_price"},
                "count":   {"$sum": 1},
            }},
            {"$sort": {"_id.year": 1, "_id.month": 1}},
            {"$limit": months},
        ]).to_list(None),
    }


@router.get("/analytics/top-properties", summary="Top hotels by revenue")
async def top_properties(limit: int = Query(5, le=20), admin=Depends(get_admin_or_owner_user)):
    _require_super_admin(admin)
    db = get_db()
    pipeline = [
        {"$match": {"status": "confirmed"}},
        {"$group": {
            "_id":      "$hotel_id",
            "bookings": {"$sum": 1},
            "revenue":  {"$sum": "$total_price"},
            "avg_stay": {"$avg": "$nights"},
        }},
        {"$sort": {"revenue": -1}},
        {"$limit": limit},
        {"$lookup": {"from": "hotels", "localField": "_id", "foreignField": "_id", "as": "hotel"}},
        {"$unwind": {"path": "$hotel", "preserveNullAndEmptyArrays": True}},
        {"$project": {
            "hotel_name": "$hotel.name",
            "hotel_type": "$hotel.type",
            "bookings":   1,
            "revenue":    1,
            "avg_stay":   {"$round": ["$avg_stay", 1]},
        }},
    ]
    return {"data": await db["bookings"].aggregate(pipeline).to_list(None)}


@router.get("/analytics/user-signups", summary="Daily user signup trend")
async def user_signups(days: int = Query(30, le=90), admin=Depends(get_admin_or_owner_user)):
    _require_super_admin(admin)
    db = get_db()
    since = datetime.now(timezone.utc) - timedelta(days=days)
    pipeline = [
        {"$match": {"created_at": {"$gte": since}}},
        {"$group": {
            "_id":   {"$dateToString": {"format": "%Y-%m-%d", "date": "$created_at"}},
            "count": {"$sum": 1},
        }},
        {"$sort": {"_id": 1}},
    ]
    return {"data": await db["users"].aggregate(pipeline).to_list(None)}


@router.get("/analytics/occupancy", summary="Hotel occupancy by month")
async def occupancy_report(admin=Depends(get_admin_or_owner_user)):
    _require_super_admin(admin)
    db = get_db()
    pipeline = [
        {"$match": {"status": "confirmed"}},
        {"$group": {
            "_id":    {"hotel_id": "$hotel_id", "month": {"$month": "$check_in"}},
            "nights": {"$sum": "$nights"},
            "count":  {"$sum": 1},
        }},
        {"$sort": {"_id.month": 1}},
    ]
    return {"data": await db["bookings"].aggregate(pipeline).to_list(None)}


# =============================================================================
# SECTION 2 — HOTEL MANAGEMENT
# =============================================================================

class HotelAdminCreate(BaseModel):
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

class HotelAdminUpdate(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None
    type: Optional[str] = None
    amenities: Optional[List[str]] = None
    images: Optional[List[str]] = None
    cover_image: Optional[str] = None
    sku: Optional[str] = None
    star_rating: Optional[int] = None
    check_in_time: Optional[str] = None
    check_out_time: Optional[str] = None
    policies: Optional[dict] = None
    is_active: Optional[bool] = None
    is_featured: Optional[bool] = None


@router.get("/hotels", summary="List all hotels (admin)")
async def admin_list_hotels(
    type: Optional[str]        = None,
    is_active: Optional[bool]  = None,
    is_featured: Optional[bool] = None,
    page: int = Query(1, ge=1),
    limit: int = Query(20, le=1000),
    admin=Depends(get_admin_or_owner_user),
):
    query: dict = {}
    # Hotel owners only see their own hotels
    if _is_owner(admin):
        query["owner_id"] = str(admin.id)
    if type:                    query["type"]       = type
    if is_active is not None:   query["is_active"]  = is_active
    if is_featured is not None: query["is_featured"] = is_featured

    hotels = (
        await Hotel.find(query)
        .sort([("created_at", -1)])
        .skip((page - 1) * limit)
        .limit(limit)
        .to_list()
    )
    total = await Hotel.find(query).count()
    return {"data": [h.model_dump(by_alias=True) for h in hotels], "total": total, "page": page}


@router.post("/hotels", status_code=201, summary="Create hotel")
async def admin_create_hotel(body: HotelAdminCreate, request: Request, admin=Depends(get_admin_or_owner_user)):
    from app.utils.helpers import slugify
    hotel_data = body.model_dump()
    # Assign hotel to the calling user; super admin owns the hotel as platform property (owner_id=None by default)
    if _is_owner(admin):
        hotel_data["owner_id"] = str(admin.id)
        hotel_data["is_active"] = False  # Requires main admin approval
    hotel = Hotel(**hotel_data, slug=slugify(body.name))
    await hotel.insert()
    await log_action(str(admin.id), "create_hotel", "hotel", str(hotel.id), request)
    return hotel.model_dump(by_alias=True)


@router.get("/hotels/{hotel_id}", summary="Hotel detail with rooms")
async def admin_get_hotel(hotel_id: str, admin=Depends(get_admin_or_owner_user)):
    hotel = await _verify_hotel_ownership(hotel_id, admin)
    rooms = await Room.find(Room.hotel_id == hotel_id).to_list()
    return {**hotel.model_dump(by_alias=True), "rooms": [r.model_dump(by_alias=True) for r in rooms]}


@router.patch("/hotels/{hotel_id}", summary="Update hotel")
async def admin_update_hotel(hotel_id: str, body: HotelAdminUpdate, request: Request, admin=Depends(get_admin_or_owner_user)):
    hotel = await _verify_hotel_ownership(hotel_id, admin)
    updates = body.model_dump(exclude_none=True)
    # Hotel owners cannot change is_featured (only super admin)
    if _is_owner(admin):
        updates.pop("is_featured", None)
    for k, v in updates.items():
        setattr(hotel, k, v)
    hotel.updated_at = datetime.now(timezone.utc)
    await hotel.save()
    await log_action(str(admin.id), "update_hotel", "hotel", hotel_id, request, updates)
    return hotel.model_dump(by_alias=True)


@router.delete("/hotels/{hotel_id}", summary="Deactivate hotel")
async def admin_delete_hotel(hotel_id: str, request: Request, admin=Depends(get_admin_or_owner_user)):
    hotel = await _verify_hotel_ownership(hotel_id, admin)
    hotel.is_active = False
    hotel.updated_at = datetime.now(timezone.utc)
    await hotel.save()
    await log_action(str(admin.id), "delete_hotel", "hotel", hotel_id, request)
    return {"message": "Hotel deactivated"}


@router.patch("/hotels/{hotel_id}/feature", summary="Toggle hotel featured")
async def admin_feature_hotel(hotel_id: str, request: Request, admin=Depends(get_admin_or_owner_user)):
    _require_super_admin(admin)  # Only super admin can feature hotels
    hotel = await Hotel.get(hotel_id)
    if not hotel:
        raise HTTPException(404, "Hotel not found")
    hotel.is_featured = not hotel.is_featured
    hotel.updated_at = datetime.now(timezone.utc)
    await hotel.save()
    return {"hotel_id": hotel_id, "is_featured": hotel.is_featured}


# =============================================================================
# SECTION 3 — ROOM MANAGEMENT
# =============================================================================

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


@router.get("/hotels/{hotel_id}/rooms", summary="List rooms for a hotel")
async def admin_list_rooms(hotel_id: str, admin=Depends(get_admin_or_owner_user)):
    await _verify_hotel_ownership(hotel_id, admin)
    rooms = await Room.find(Room.hotel_id == hotel_id).to_list()
    return {"data": [r.model_dump(by_alias=True) for r in rooms], "total": len(rooms)}


@router.post("/rooms", status_code=201, summary="Create room")
async def admin_create_room(body: RoomCreate, request: Request, admin=Depends(get_admin_or_owner_user)):
    # Verify the hotel exists and belongs to this user
    await _verify_hotel_ownership(body.hotel_id, admin)
    room = Room(**body.model_dump())
    await room.insert()
    await log_action(str(admin.id), "create_room", "room", str(room.id), request)
    return room.model_dump(by_alias=True)


@router.get("/rooms/{room_id}", summary="Get room detail")
async def admin_get_room(room_id: str, admin=Depends(get_admin_or_owner_user)):
    room = await _verify_room_ownership(room_id, admin)
    return room.model_dump(by_alias=True)


@router.patch("/rooms/{room_id}", summary="Update room")
async def admin_update_room(room_id: str, body: RoomUpdate, request: Request, admin=Depends(get_admin_or_owner_user)):
    room = await _verify_room_ownership(room_id, admin)
    updates = body.model_dump(exclude_none=True)
    for k, v in updates.items():
        setattr(room, k, v)
    await room.save()
    await log_action(str(admin.id), "update_room", "room", room_id, request, updates)
    return room.model_dump(by_alias=True)


@router.delete("/rooms/{room_id}", summary="Deactivate room")
async def admin_delete_room(room_id: str, request: Request, admin=Depends(get_admin_or_owner_user)):
    room = await _verify_room_ownership(room_id, admin)
    room.is_available = False
    await room.save()
    await log_action(str(admin.id), "delete_room", "room", room_id, request)
    return {"message": "Room deactivated"}


# =============================================================================
# SECTION 4 — BOOKING MANAGEMENT
# =============================================================================

@router.get("/bookings", summary="All bookings with filters")
async def admin_list_bookings(
    status: Optional[str]    = None,
    hotel_id: Optional[str]  = None,
    user_id: Optional[str]   = None,
    date_from: Optional[str] = None,
    date_to: Optional[str]   = None,
    page: int  = Query(1, ge=1),
    limit: int = Query(20, le=1000),
    admin=Depends(get_admin_or_owner_user),
):
    query: dict = {}
    # Hotel owners only see bookings for their own hotels
    if _is_owner(admin):
        owned_ids = await _get_owned_hotel_ids(admin)
        if hotel_id:
            if hotel_id not in owned_ids:
                raise HTTPException(403, "You do not have permission to view bookings for this hotel")
            query["hotel_id"] = hotel_id
        else:
            query["hotel_id"] = {"$in": owned_ids}
    elif hotel_id:
        query["hotel_id"] = hotel_id

    if status:   query["status"]  = status
    if not _is_owner(admin) and user_id:
        query["user_id"] = user_id  # Only super admin can filter by user
    if date_from or date_to:
        query["check_in"] = {}
        if date_from: query["check_in"]["$gte"] = datetime.fromisoformat(date_from)
        if date_to:   query["check_in"]["$lte"] = datetime.fromisoformat(date_to)

    bookings = (
        await Booking.find(query)
        .sort([("created_at", -1)])
        .skip((page - 1) * limit)
        .limit(limit)
        .to_list()
    )
    total = await Booking.find(query).count()

    # Enrich each booking with hotel/room/guest names so hotel owners
    # can display guest info without needing access to GET /admin/users
    enriched = []
    for b in bookings:
        item = b.model_dump(by_alias=True)
        # Resolve hotel name
        h = await Hotel.get(b.hotel_id)
        item["hotel_name"] = h.name if h else "Unknown Hotel"
        # Resolve room name + number
        r = await Room.get(b.room_id)
        item["room_name"]   = r.name if r else "Unknown Room"
        item["room_number"] = r.room_number if r else "—"
        # Resolve guest info (only fetch user fields needed for display)
        u = await User.get(b.user_id)
        item["guest_name"]  = f"{u.first_name} {u.last_name}" if u else f"User #{str(b.user_id)[-6:].upper()}"
        item["guest_email"] = u.email if u else "—"
        enriched.append(item)

    return {"data": enriched, "total": total, "page": page}


@router.get("/bookings/{booking_id}", summary="Booking detail")
async def admin_get_booking(booking_id: str, admin=Depends(get_admin_or_owner_user)):
    booking = await Booking.get(booking_id)
    if not booking:
        raise HTTPException(404, "Booking not found")
    # Hotel owners can only see bookings for their own hotels
    if _is_owner(admin):
        hotel = await Hotel.get(booking.hotel_id)
        if not hotel or hotel.owner_id != str(admin.id):
            raise HTTPException(403, "You do not have permission to view this booking")
    return booking.model_dump(by_alias=True)


@router.patch("/bookings/{booking_id}/status", summary="Update booking status")
async def admin_update_booking_status(
    booking_id: str,
    status: str,
    cancellation_reason: Optional[str] = None,
    request: Request = None,
    admin=Depends(get_admin_or_owner_user),
):
    booking = await Booking.get(booking_id)
    if not booking:
        raise HTTPException(404, "Booking not found")
    # Hotel owners can only manage bookings for their own hotels
    if _is_owner(admin):
        hotel = await Hotel.get(booking.hotel_id)
        if not hotel or hotel.owner_id != str(admin.id):
            raise HTTPException(403, "You do not have permission to update this booking")
    try:
        booking.status = BookingStatus(status)
    except ValueError:
        raise HTTPException(400, f"Invalid status '{status}'")
    if status == "cancelled" and cancellation_reason:
        booking.cancellation_reason = cancellation_reason
        booking.cancelled_at = datetime.now(timezone.utc)
    booking.updated_at = datetime.now(timezone.utc)
    await booking.save()

    if status == "cancelled":
        # Release the claimed nights so the room becomes bookable again
        nights_list = [
            (booking.check_in + timedelta(days=i)).date().isoformat()
            for i in range(booking.nights)
        ]
        await Room.get_motor_collection().update_one(
            {"_id": PydanticObjectId(booking.room_id)},
            {"$pullAll": {"booked_nights": nights_list}},
        )

    await log_action(str(admin.id), f"booking_{status}", "booking", booking_id, request)
    return {"message": f"Booking -> {status}", "booking_id": booking_id}


@router.delete("/bookings/{booking_id}", summary="Hard-delete booking")
async def admin_delete_booking(booking_id: str, request: Request, admin=Depends(get_admin_or_owner_user)):
    _require_super_admin(admin)
    booking = await Booking.get(booking_id)
    if not booking:
        raise HTTPException(404, "Booking not found")
    await booking.delete()
    await log_action(str(admin.id), "delete_booking", "booking", booking_id, request)
    return {"message": "Booking deleted"}


# =============================================================================
# SECTION 5 — EVENT MANAGEMENT
# =============================================================================

class EventAdminCreate(BaseModel):
    title: str
    description: str
    category: str
    venue: str
    address: dict
    start_datetime: datetime
    end_datetime: datetime
    images: List[str] = []
    cover_image: Optional[str] = None
    sku: Optional[str] = None
    ticket_categories: List[dict] = []
    organizer: Optional[str] = None
    tags: List[str] = []
    is_featured: bool = False

class EventAdminUpdate(BaseModel):
    title: Optional[str] = None
    description: Optional[str] = None
    category: Optional[str] = None
    venue: Optional[str] = None
    start_datetime: Optional[datetime] = None
    end_datetime: Optional[datetime] = None
    images: Optional[List[str]] = None
    cover_image: Optional[str] = None
    sku: Optional[str] = None
    ticket_categories: Optional[List[dict]] = None
    organizer: Optional[str] = None
    tags: Optional[List[str]] = None
    is_active: Optional[bool] = None
    is_featured: Optional[bool] = None


@router.get("/events", summary="List all events (admin)")
async def admin_list_events(
    category: Optional[str]     = None,
    is_active: Optional[bool]   = None,
    is_featured: Optional[bool] = None,
    upcoming: Optional[bool]    = None,
    page: int  = Query(1, ge=1),
    limit: int = Query(20, le=1000),
    admin=Depends(get_admin_or_owner_user),
):
    _require_super_admin(admin)
    query: dict = {}
    if category:                query["category"]      = category
    if is_active is not None:   query["is_active"]     = is_active
    if is_featured is not None: query["is_featured"]   = is_featured
    if upcoming:                query["start_datetime"] = {"$gte": datetime.now(timezone.utc)}

    events = (
        await Event.find(query)
        .sort([("start_datetime", 1)])
        .skip((page - 1) * limit)
        .limit(limit)
        .to_list()
    )
    total = await Event.find(query).count()
    return {"data": [e.model_dump(by_alias=True) for e in events], "total": total, "page": page}


@router.post("/events", status_code=201, summary="Create event")
async def admin_create_event(body: EventAdminCreate, request: Request, admin=Depends(get_admin_or_owner_user)):
    _require_super_admin(admin)
    if body.end_datetime < body.start_datetime:
        raise HTTPException(status_code=400, detail="Event end time cannot be before start time")

    from app.utils.helpers import slugify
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
    await log_action(str(admin.id), "create_event", "event", str(event.id), request)
    return event.model_dump(by_alias=True)


@router.get("/events/{event_id}", summary="Event detail with ticket stats")
async def admin_get_event(event_id: str):
    event = await Event.get(event_id)
    if not event:
        raise HTTPException(404, "Event not found")
    tickets = await Ticket.find(Ticket.event_id == event_id).to_list()
    return {
        **event.model_dump(by_alias=True),
        "tickets_sold": len(tickets),
        "revenue":      sum(t.total_price for t in tickets),
    }


@router.patch("/events/{event_id}", summary="Update event")
async def admin_update_event(event_id: str, body: EventAdminUpdate, request: Request, admin=Depends(get_admin_or_owner_user)):
    _require_super_admin(admin)
    from app.utils.helpers import slugify
    event = await Event.get(event_id)
    if not event:
        raise HTTPException(404, "Event not found")
    updates = body.model_dump(exclude_none=True)

    new_start = updates.get("start_datetime", event.start_datetime)
    new_end = updates.get("end_datetime", event.end_datetime)
    if new_start and new_end and new_end < new_start:
        raise HTTPException(status_code=400, detail="Event end time cannot be before start time")

    if "title" in updates:
        event.slug = slugify(updates["title"])
    for k, v in updates.items():
        setattr(event, k, v)
    event.updated_at = datetime.now(timezone.utc)
    await event.save()
    await log_action(str(admin.id), "update_event", "event", event_id, request, updates)
    return event.model_dump(by_alias=True)


@router.delete("/events/{event_id}", summary="Deactivate event")
async def admin_delete_event(event_id: str, request: Request, admin=Depends(get_admin_or_owner_user)):
    _require_super_admin(admin)
    event = await Event.get(event_id)
    if not event:
        raise HTTPException(404, "Event not found")
    event.is_active = False
    event.updated_at = datetime.now(timezone.utc)
    await event.save()
    await log_action(str(admin.id), "delete_event", "event", event_id, request)
    return {"message": "Event deactivated"}


@router.get("/events/{event_id}/attendees", summary="List event attendees")
async def admin_event_attendees(
    event_id: str,
    page: int  = Query(1, ge=1),
    limit: int = Query(50, le=1000),
    admin=Depends(get_admin_or_owner_user),
):
    _require_super_admin(admin)
    tickets = (
        await Ticket.find(Ticket.event_id == event_id)
        .skip((page - 1) * limit)
        .limit(limit)
        .to_list()
    )
    total = await Ticket.find(Ticket.event_id == event_id).count()
    return {"data": [t.model_dump(by_alias=True) for t in tickets], "total": total}


@router.get("/tickets/validate/{ticket_number}", summary="Validate QR ticket at door")
async def admin_validate_ticket(ticket_number: str, request: Request, admin=Depends(get_admin_user)):
    from app.models.event import TicketStatus
    ticket = await Ticket.find_one(Ticket.ticket_number == ticket_number)
    if not ticket:
        return {"valid": False, "reason": "Ticket not found"}
    if ticket.status == TicketStatus.used:
        return {"valid": False, "reason": "Already used", "used_at": str(ticket.used_at)}
    if ticket.status == TicketStatus.cancelled:
        return {"valid": False, "reason": "Cancelled"}

    ticket.status = TicketStatus.used
    ticket.used_at = datetime.now(timezone.utc)
    await ticket.save()
    await log_action(str(admin.id), "validate_ticket", "ticket", str(ticket.id), request)
    return {
        "valid":         True,
        "ticket_number": ticket_number,
        "attendee":      ticket.attendee_name,
        "email":         ticket.attendee_email,
        "category":      ticket.category_name,
        "quantity":      ticket.quantity,
        "event_id":      ticket.event_id,
    }


# =============================================================================
# SECTION 6 — PRODUCT MANAGEMENT
# =============================================================================

class ProductAdminCreate(BaseModel):
    name: str
    description: str
    category: str
    price: float
    compare_price: Optional[float] = None
    stock: int = 0
    sku: Optional[str] = None
    images: List[str] = []
    tags: List[str] = []
    is_featured: bool = False
    weight: Optional[float] = None

class ProductAdminUpdate(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None
    category: Optional[str] = None
    price: Optional[float] = None
    compare_price: Optional[float] = None
    stock: Optional[int] = None
    sku: Optional[str] = None
    images: Optional[List[str]] = None
    tags: Optional[List[str]] = None
    is_active: Optional[bool] = None
    is_featured: Optional[bool] = None
    weight: Optional[float] = None


@router.get("/products", summary="List all products (admin)")
async def admin_list_products(
    category: Optional[str]   = None,
    is_active: Optional[bool] = None,
    low_stock: Optional[bool] = None,
    page: int  = Query(1, ge=1),
    limit: int = Query(20, le=1000),
    admin=Depends(get_admin_or_owner_user),
):
    _require_super_admin(admin)
    query: dict = {}
    if category:              query["category"]  = category
    if is_active is not None: query["is_active"] = is_active
    if low_stock:             query["stock"]     = {"$lte": 10}

    products = (
        await Product.find(query)
        .sort([("created_at", -1)])
        .skip((page - 1) * limit)
        .limit(limit)
        .to_list()
    )
    total = await Product.find(query).count()
    return {"data": [p.model_dump(by_alias=True) for p in products], "total": total, "page": page}


@router.post("/products", status_code=201, summary="Create product")
async def admin_create_product(body: ProductAdminCreate, request: Request, admin=Depends(get_admin_or_owner_user)):
    _require_super_admin(admin)
    from app.utils.helpers import slugify
    product = Product(**body.model_dump(), slug=slugify(body.name))
    await product.insert()
    await log_action(str(admin.id), "create_product", "product", str(product.id), request)
    return product.model_dump(by_alias=True)


@router.get("/products/{product_id}", summary="Get product (admin)")
async def admin_get_product(product_id: str):
    product = await Product.get(product_id)
    if not product:
        raise HTTPException(404, "Product not found")
    return product.model_dump(by_alias=True)


@router.patch("/products/{product_id}", summary="Update product")
async def admin_update_product(product_id: str, body: ProductAdminUpdate, request: Request, admin=Depends(get_admin_or_owner_user)):
    _require_super_admin(admin)
    product = await Product.get(product_id)
    if not product:
        raise HTTPException(404, "Product not found")
    updates = body.model_dump(exclude_none=True)
    for k, v in updates.items():
        setattr(product, k, v)
    product.updated_at = datetime.now(timezone.utc)
    await product.save()
    await log_action(str(admin.id), "update_product", "product", product_id, request, updates)
    return product.model_dump(by_alias=True)


@router.delete("/products/{product_id}", summary="Deactivate product")
async def admin_delete_product(product_id: str, request: Request, admin=Depends(get_admin_or_owner_user)):
    _require_super_admin(admin)
    product = await Product.get(product_id)
    if not product:
        raise HTTPException(404, "Product not found")
    product.is_active = False
    product.updated_at = datetime.now(timezone.utc)
    await product.save()
    await log_action(str(admin.id), "delete_product", "product", product_id, request)
    return {"message": "Product deactivated"}


@router.patch("/products/{product_id}/stock", summary="Adjust stock level")
async def admin_adjust_stock(
    product_id: str,
    delta: int,
    request: Request,
    admin=Depends(get_admin_or_owner_user),
):
    _require_super_admin(admin)
    product = await Product.get(product_id)
    if not product:
        raise HTTPException(404, "Product not found")
    new_stock = product.stock + delta
    if new_stock < 0:
        raise HTTPException(400, f"Cannot reduce below 0 (current: {product.stock})")
    product.stock = new_stock
    product.updated_at = datetime.now(timezone.utc)
    await product.save()
    await log_action(str(admin.id), "adjust_stock", "product", product_id, request, {"delta": delta, "new_stock": new_stock})
    return {"product_id": product_id, "new_stock": new_stock}


# =============================================================================
# SECTION 7 — ORDER MANAGEMENT
# =============================================================================

@router.get("/orders", summary="All orders with filters")
async def admin_list_orders(
    status: Optional[str]    = None,
    user_id: Optional[str]   = None,
    date_from: Optional[str] = None,
    date_to: Optional[str]   = None,
    page: int  = Query(1, ge=1),
    limit: int = Query(20, le=1000),
    admin=Depends(get_admin_or_owner_user),
):
    _require_super_admin(admin)
    query: dict = {}
    if status:  query["status"]  = status
    if user_id: query["user_id"] = user_id
    if date_from or date_to:
        query["created_at"] = {}
        if date_from: query["created_at"]["$gte"] = datetime.fromisoformat(date_from)
        if date_to:   query["created_at"]["$lte"] = datetime.fromisoformat(date_to)

    orders = (
        await Order.find(query)
        .sort([("created_at", -1)])
        .skip((page - 1) * limit)
        .limit(limit)
        .to_list()
    )
    total = await Order.find(query).count()
    return {"data": [o.model_dump(by_alias=True) for o in orders], "total": total, "page": page}


@router.get("/orders/{order_id}", summary="Order detail")
async def admin_get_order(order_id: str):
    order = await Order.get(order_id)
    if not order:
        raise HTTPException(404, "Order not found")
    return order.model_dump(by_alias=True)


@router.patch("/orders/{order_id}/status", summary="Update order status + tracking")
async def admin_update_order_status(
    order_id: str,
    status: str,
    tracking_number: Optional[str] = None,
    request: Request = None,
    admin=Depends(get_admin_or_owner_user),
):
    _require_super_admin(admin)
    order = await Order.get(order_id)
    if not order:
        raise HTTPException(404, "Order not found")
    try:
        order.status = OrderStatus(status)
    except ValueError:
        raise HTTPException(400, f"Invalid order status '{status}'")
    if tracking_number:
        order.tracking_number = tracking_number
    order.updated_at = datetime.now(timezone.utc)
    await order.save()
    await log_action(str(admin.id), f"order_{status}", "order", order_id, request)
    return {"message": f"Order -> {status}", "tracking_number": tracking_number}


# =============================================================================
# SECTION 8 — USER MANAGEMENT
# =============================================================================

class UserAdminUpdate(BaseModel):
    first_name: Optional[str]  = None
    last_name: Optional[str]   = None
    phone: Optional[str]       = None
    role: Optional[str]        = None
    is_active: Optional[bool]  = None
    is_verified: Optional[bool] = None
    is_approved: Optional[bool] = None


@router.get("/users", summary="List all users")
async def admin_list_users(
    role: Optional[str]       = None,
    is_active: Optional[bool] = None,
    search: Optional[str]     = None,
    page: int  = Query(1, ge=1),
    limit: int = Query(20, le=1000),
    admin=Depends(get_admin_or_owner_user),
):
    _require_super_admin(admin)
    query: dict = {}
    if role:                  query["role"]      = role
    if is_active is not None: query["is_active"] = is_active
    if search:
        search_escaped = re.escape(search)
        query["$or"] = [
            {"first_name": {"$regex": search_escaped, "$options": "i"}},
            {"last_name":  {"$regex": search_escaped, "$options": "i"}},
            {"email":      {"$regex": search_escaped, "$options": "i"}},
        ]

    users = (
        await User.find(query)
        .sort([("created_at", -1)])
        .skip((page - 1) * limit)
        .limit(limit)
        .to_list()
    )
    total = await User.find(query).count()
    safe = []
    for u in users:
        d = u.model_dump(by_alias=True)
        d.pop("hashed_password", None)
        d.pop("refresh_token", None)
        safe.append(d)
    return {"data": safe, "total": total, "page": page}


@router.get("/users/{user_id}", summary="User detail with activity stats")
async def admin_get_user(user_id: str, admin=Depends(get_admin_or_owner_user)):
    _require_super_admin(admin)
    user = await User.get(user_id)
    if not user:
        raise HTTPException(404, "User not found")
    d = user.model_dump(by_alias=True)
    d.pop("hashed_password", None)
    d.pop("refresh_token", None)
    return {
        **d,
        "stats": {
            "bookings": await Booking.find({"user_id": user_id}).count(),
            "orders":   await Order.find({"user_id": user_id}).count(),
            "tickets":  await Ticket.find({"user_id": user_id}).count(),
        },
    }


@router.patch("/users/{user_id}", summary="Update user record")
async def admin_update_user(user_id: str, body: UserAdminUpdate, request: Request, admin=Depends(get_admin_or_owner_user)):
    _require_super_admin(admin)
    user = await User.get(user_id)
    if not user:
        raise HTTPException(404, "User not found")
    updates = body.model_dump(exclude_none=True)
    if "role" in updates:
        updates["role"] = UserRole(updates["role"])
    if updates.get("is_active") is False:
        user.refresh_token = None
    for k, v in updates.items():
        setattr(user, k, v)
    user.updated_at = datetime.now(timezone.utc)
    await user.save()
    await log_action(str(admin.id), "update_user", "user", user_id, request, updates)
    return {"message": "User updated"}


@router.patch("/users/{user_id}/suspend", summary="Suspend user account")
async def admin_suspend_user(user_id: str, request: Request, admin=Depends(get_admin_or_owner_user)):
    _require_super_admin(admin)
    if user_id == str(admin.id):
        raise HTTPException(400, "Cannot suspend yourself")
    user = await User.get(user_id)
    if not user:
        raise HTTPException(404, "User not found")
    user.is_active = False
    user.refresh_token = None  # Revoke all active sessions
    user.updated_at = datetime.now(timezone.utc)
    await user.save()
    await log_action(str(admin.id), "suspend_user", "user", user_id, request)
    return {"message": "User suspended"}


@router.patch("/users/{user_id}/restore", summary="Restore suspended user")
async def admin_restore_user(user_id: str, request: Request, admin=Depends(get_admin_or_owner_user)):
    _require_super_admin(admin)
    user = await User.get(user_id)
    if not user:
        raise HTTPException(404, "User not found")
    user.is_active = True
    user.updated_at = datetime.now(timezone.utc)
    await user.save()
    await log_action(str(admin.id), "restore_user", "user", user_id, request)
    return {"message": "User restored"}


# =============================================================================
# SECTION 9 — REVIEW MODERATION
# =============================================================================

@router.get("/reviews", summary="All reviews (admin)")
async def admin_list_reviews(
    target_type: Optional[str]  = None,
    is_approved: Optional[bool] = None,
    rating: Optional[int]       = None,
    page: int  = Query(1, ge=1),
    limit: int = Query(20, le=1000),
    admin=Depends(get_admin_or_owner_user),
):
    _require_super_admin(admin)
    query: dict = {}
    if target_type:             query["target_type"] = target_type
    if is_approved is not None: query["is_approved"] = is_approved
    if rating:                  query["rating"]      = rating

    reviews = (
        await Review.find(query)
        .sort([("created_at", -1)])
        .skip((page - 1) * limit)
        .limit(limit)
        .to_list()
    )
    total = await Review.find(query).count()
    return {"data": [r.model_dump(by_alias=True) for r in reviews], "total": total, "page": page}


@router.patch("/reviews/{review_id}/approve", summary="Approve a review")
async def admin_approve_review(review_id: str, request: Request, admin=Depends(get_admin_or_owner_user)):
    _require_super_admin(admin)
    review = await Review.get(review_id)
    if not review:
        raise HTTPException(404, "Review not found")
    review.is_approved = True
    await review.save()
    await log_action(str(admin.id), "approve_review", "review", review_id, request)
    return {"message": "Review approved"}


@router.delete("/reviews/{review_id}", summary="Delete a review")
async def admin_delete_review(review_id: str, request: Request, admin=Depends(get_admin_or_owner_user)):
    _require_super_admin(admin)
    review = await Review.get(review_id)
    if not review:
        raise HTTPException(404, "Review not found")
    await review.delete()
    await log_action(str(admin.id), "delete_review", "review", review_id, request)
    return {"message": "Review deleted"}


# =============================================================================
# SECTION 10 — PAYMENT MANAGEMENT
# =============================================================================

@router.get("/payments", summary="All payments")
async def admin_list_payments(
    status: Optional[str]  = None,
    gateway: Optional[str] = None,
    page: int  = Query(1, ge=1),
    limit: int = Query(20, le=1000),
    admin=Depends(get_admin_or_owner_user),
):
    import bson
    
    query: dict = {}
    if _is_owner(admin):
        owned_ids = await _get_owned_hotel_ids(admin)
        bookings = await Booking.find({"hotel_id": {"$in": owned_ids}}).to_list()
        booking_ids = [str(b.id) for b in bookings]
        query["reference_id"] = {"$in": booking_ids}
        query["reference_type"] = "booking"

    if status:  query["status"]  = status
    if gateway: query["gateway"] = gateway

    payments = (
        await Payment.find(query)
        .sort([("created_at", -1)])
        .skip((page - 1) * limit)
        .limit(limit)
        .to_list()
    )
    total = await Payment.find(query).count()
    
    user_ids = {str(p.user_id) for p in payments if p.user_id}
    users = await User.find({"_id": {"$in": [bson.ObjectId(uid) for uid in user_ids]}}).to_list() if user_ids else []
    user_map = {str(u.id): u for u in users}

    result = []
    for p in payments:
        p_dict = p.model_dump(by_alias=True)
        user = user_map.get(str(p.user_id))
        if user:
            p_dict["first_name"] = user.first_name
            p_dict["last_name"] = user.last_name
            p_dict["email"] = user.email
        result.append(p_dict)

    return {"data": result, "total": total, "page": page}


@router.get("/payments/{payment_id}", summary="Payment detail")
async def admin_get_payment(payment_id: str, admin=Depends(get_admin_or_owner_user)):
    payment = await Payment.get(payment_id)
    if not payment:
        raise HTTPException(404, "Payment not found")
    if _is_owner(admin):
        if payment.reference_type != "booking":
            raise HTTPException(403, "Access denied")
        booking = await Booking.get(payment.reference_id)
        if not booking:
            raise HTTPException(404, "Associated booking not found")
        await _verify_hotel_ownership(booking.hotel_id, admin)
    return payment.model_dump(by_alias=True)


# =============================================================================
# SECTION 11 — AUDIT LOGS
# =============================================================================

@router.get("/audit-logs", summary="Full audit trail")
async def admin_audit_logs(
    user_id: Optional[str]  = None,
    action: Optional[str]   = None,
    resource: Optional[str] = None,
    page: int  = Query(1, ge=1),
    limit: int = Query(50, le=1000),
    admin=Depends(get_admin_or_owner_user),
):
    _require_super_admin(admin)
    query: dict = {}
    if user_id:  query["user_id"]  = user_id
    if action:   query["action"]   = {"$regex": re.escape(action), "$options": "i"}
    if resource: query["resource"] = resource

    logs = (
        await AuditLog.find(query)
        .sort([("created_at", -1)])
        .skip((page - 1) * limit)
        .limit(limit)
        .to_list()
    )
    total = await AuditLog.find(query).count()
    return {"data": [l.model_dump(by_alias=True) for l in logs], "total": total, "page": page}


# =============================================================================
# SECTION 12 — CMS / FEATURED CONTENT
# =============================================================================

class FeaturedToggle(BaseModel):
    target_type: str   # hotel | event | product
    target_id: str
    is_featured: bool


@router.post("/cms/feature", summary="Toggle featured for any resource")
async def admin_toggle_featured(body: FeaturedToggle, request: Request, admin=Depends(get_admin_or_owner_user)):
    _require_super_admin(admin)
    model_map = {"hotel": Hotel, "event": Event, "product": Product}
    model = model_map.get(body.target_type)
    if not model:
        raise HTTPException(400, f"Unknown type '{body.target_type}'")
    doc = await model.get(body.target_id)
    if not doc:
        raise HTTPException(404, f"{body.target_type.title()} not found")
    doc.is_featured = body.is_featured
    doc.updated_at = datetime.now(timezone.utc)
    await doc.save()
    await log_action(str(admin.id), "toggle_featured", body.target_type, body.target_id, request, {"is_featured": body.is_featured})
    return {"message": f"{body.target_type.title()} featured -> {body.is_featured}"}


@router.get("/cms/featured", summary="All featured items across platform")
async def admin_featured_items():
    hotels   = await Hotel.find({"is_featured": True, "is_active": True}).to_list()
    events   = await Event.find({"is_featured": True, "is_active": True}).to_list()
    products = await Product.find({"is_featured": True, "is_active": True}).to_list()
    return {
        "hotels":   [h.model_dump(by_alias=True) for h in hotels],
        "events":   [e.model_dump(by_alias=True) for e in events],
        "products": [p.model_dump(by_alias=True) for p in products],
    }


# =============================================================================
# SECTION 13 — GLOBAL APP CONFIG
# =============================================================================

class AppConfigUpdate(BaseModel):
    is_hotel_section_enabled: bool


@router.get("/config", summary="Get global application configuration (Super Admin only)")
async def admin_get_config(admin=Depends(get_admin_or_owner_user)):
    _require_super_admin(admin)
    config = await AppConfig.find_one()
    if not config:
        config = AppConfig(is_hotel_section_enabled=True)
        await config.insert()
    return config.model_dump(by_alias=True)


@router.patch("/config", summary="Update global application configuration (Super Admin only)")
async def admin_update_config(body: AppConfigUpdate, request: Request, admin=Depends(get_admin_or_owner_user)):
    _require_super_admin(admin)
    config = await AppConfig.find_one()
    if not config:
        config = AppConfig(is_hotel_section_enabled=body.is_hotel_section_enabled)
        await config.insert()
    else:
        config.is_hotel_section_enabled = body.is_hotel_section_enabled
        config.updated_at = datetime.now(timezone.utc)
        await config.save()
    await log_action(str(admin.id), "update_config", "system", "config", request)
    return config.model_dump(by_alias=True)


# =============================================================================
# SECTION 14 — VOTING MANAGEMENT
# =============================================================================

class VotingCampaignCreate(BaseModel):
    title: str
    slug: str
    description: str
    event_id: Optional[str] = None
    start_datetime: datetime
    end_datetime: datetime
    cover_image: Optional[str] = None
    is_active: bool = True

class VotingCampaignUpdate(BaseModel):
    title: Optional[str] = None
    slug: Optional[str] = None
    description: Optional[str] = None
    event_id: Optional[str] = None
    start_datetime: Optional[datetime] = None
    end_datetime: Optional[datetime] = None
    cover_image: Optional[str] = None
    is_active: Optional[bool] = None

class ContestantCreate(BaseModel):
    campaign_id: str
    name: str
    contestant_number: str
    bio: Optional[str] = None
    image: Optional[str] = None

class ContestantUpdate(BaseModel):
    name: Optional[str] = None
    contestant_number: Optional[str] = None
    bio: Optional[str] = None
    image: Optional[str] = None

@router.get("/voting-campaigns", summary="List All Voting Campaigns (Admin)")
async def admin_list_campaigns(
    page: int = Query(1, ge=1),
    limit: int = Query(50, le=1000),
    admin=Depends(get_admin_or_owner_user)
):
    _require_super_admin(admin)
    campaigns = await VotingCampaign.find().sort("-created_at").skip((page - 1) * limit).limit(limit).to_list()
    total = await VotingCampaign.count()
    
    enriched = []
    for c in campaigns:
        data = c.model_dump(by_alias=True)
        if c.event_id:
            ev = await Event.get(c.event_id)
            data["event_title"] = ev.title if ev else "Linked Event Missing"
            data["event_slug"] = ev.slug if ev else ""
        else:
            data["event_title"] = "Standalone Campaign"
            data["event_slug"] = ""
        contestants_count = await Contestant.find(Contestant.campaign_id == str(c.id)).count()
        contestants = await Contestant.find(Contestant.campaign_id == str(c.id)).to_list()
        total_votes = sum(ct.total_votes for ct in contestants)
        data["contestants_count"] = contestants_count
        data["total_votes"] = total_votes
        enriched.append(data)
    
    return {"data": enriched, "total": total, "page": page}

@router.get("/voting-campaigns/{id}/contestants", summary="List Campaign Contestants (Admin)")
async def admin_list_campaign_contestants(id: str, admin=Depends(get_admin_or_owner_user)):
    _require_super_admin(admin)
    contestants = await Contestant.find(Contestant.campaign_id == id).sort("-total_votes").to_list()
    return {"data": [c.model_dump(by_alias=True) for c in contestants]}

@router.post("/voting-campaigns", summary="Create Voting Campaign (Super Admin only)")
async def admin_create_campaign(body: VotingCampaignCreate, request: Request, admin=Depends(get_admin_or_owner_user)):
    _require_super_admin(admin)
    clean_event_id = body.event_id.strip() if body.event_id else None
    if clean_event_id:
        event = await Event.get(clean_event_id)
        if not event:
            raise HTTPException(status_code=400, detail="Linked Event not found")
    
    existing = await VotingCampaign.find_one({"slug": body.slug})
    if existing:
        raise HTTPException(status_code=400, detail="Slug already exists")
    
    campaign_data = body.model_dump()
    campaign_data["event_id"] = clean_event_id
    campaign = VotingCampaign(**campaign_data)
    await campaign.insert()
    await log_action(str(admin.id), "create_voting_campaign", "voting_campaign", str(campaign.id), request)
    return campaign.model_dump(by_alias=True)

@router.patch("/voting-campaigns/{id}", summary="Update Voting Campaign")
async def admin_update_campaign(id: str, body: VotingCampaignUpdate, request: Request, admin=Depends(get_admin_or_owner_user)):
    _require_super_admin(admin)
    campaign = await VotingCampaign.get(id)
    if not campaign:
        raise HTTPException(404, "Voting campaign not found")
    
    clean_event_id = body.event_id.strip() if body.event_id else None
    if clean_event_id:
        event = await Event.get(clean_event_id)
        if not event:
            raise HTTPException(status_code=400, detail="Linked Event not found")

    update_data = body.model_dump(exclude_unset=True)
    if "event_id" in update_data:
        update_data["event_id"] = clean_event_id
    if update_data:
        for k, v in update_data.items():
            setattr(campaign, k, v)
        campaign.updated_at = datetime.now(timezone.utc)
        await campaign.save()
        await log_action(str(admin.id), "update_voting_campaign", "voting_campaign", id, request, update_data)
    return campaign.model_dump(by_alias=True)

@router.delete("/voting-campaigns/{id}", summary="Delete Voting Campaign")
async def admin_delete_campaign(id: str, request: Request, admin=Depends(get_admin_or_owner_user)):
    _require_super_admin(admin)
    campaign = await VotingCampaign.get(id)
    if not campaign:
        raise HTTPException(404, "Voting campaign not found")
    
    await Contestant.find({"campaign_id": id}).delete()
    await campaign.delete()
    await log_action(str(admin.id), "delete_voting_campaign", "voting_campaign", id, request)
    return {"message": "Voting campaign deleted"}

@router.post("/contestants", summary="Add Contestant to Campaign")
async def admin_add_contestant(body: ContestantCreate, request: Request, admin=Depends(get_admin_or_owner_user)):
    _require_super_admin(admin)
    campaign = await VotingCampaign.get(body.campaign_id)
    if not campaign:
        raise HTTPException(404, "Voting campaign not found")
    
    existing = await Contestant.find_one({
        "campaign_id": body.campaign_id,
        "contestant_number": body.contestant_number
    })
    if existing:
        raise HTTPException(status_code=400, detail="Contestant number already in use for this campaign")
    
    contestant = Contestant(**body.model_dump())
    await contestant.insert()
    await log_action(str(admin.id), "create_contestant", "contestant", str(contestant.id), request)
    return contestant.model_dump(by_alias=True)

@router.patch("/contestants/{id}", summary="Update Contestant")
async def admin_update_contestant(id: str, body: ContestantUpdate, request: Request, admin=Depends(get_admin_or_owner_user)):
    _require_super_admin(admin)
    contestant = await Contestant.get(id)
    if not contestant:
        raise HTTPException(404, "Contestant not found")
    
    update_data = body.model_dump(exclude_unset=True)
    if update_data:
        for k, v in update_data.items():
            setattr(contestant, k, v)
        contestant.updated_at = datetime.now(timezone.utc)
        await contestant.save()
        await log_action(str(admin.id), "update_contestant", "contestant", id, request, update_data)
    return contestant.model_dump(by_alias=True)

@router.delete("/contestants/{id}", summary="Delete Contestant")
async def admin_delete_contestant(id: str, request: Request, admin=Depends(get_admin_or_owner_user)):
    _require_super_admin(admin)
    contestant = await Contestant.get(id)
    if not contestant:
        raise HTTPException(404, "Contestant not found")
    
    await contestant.delete()
    await log_action(str(admin.id), "delete_contestant", "contestant", id, request)
    return {"message": "Contestant deleted"}
