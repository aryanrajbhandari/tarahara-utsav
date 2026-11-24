"""
Admin Routes — KrazyNepal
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
from pydantic import BaseModel, EmailStr, Field
from typing import Optional, List
from datetime import datetime, timezone, timedelta
import re
from beanie import PydanticObjectId

from app.models.user import User, UserRole
from app.models.palace import PartyPalace, BanquetHall, Hotel, Room
from app.models.booking import Booking, BookingStatus
from app.models.event import Event, Ticket
from app.models.ecommerce import Product, Order, OrderStatus
from app.models.review import Review
from app.models.payment import Payment
from app.models.core import AuditLog, AppConfig
from app.models.voting import (
    VotingCampaign, Contestant, VoteRecord,
    VotingPlatform, VoteAllocation, VoteAuditLog,
    AllocationStatus, VoteStatus,
)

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
    """Return True if caller is a party palace owner (not a super admin)."""
    return admin.role in (UserRole.palace_owner, UserRole.hotel_owner)


async def _verify_palace_ownership(palace_id: str, admin) -> PartyPalace:
    """Fetch party palace and raise 403 if the palace owner does not own it."""
    palace = await PartyPalace.get(palace_id)
    if not palace:
        raise HTTPException(404, "Party palace not found")
    if _is_owner(admin) and palace.owner_id != str(admin.id):
        raise HTTPException(403, "You do not have permission to manage this party palace")
    return palace

_verify_hotel_ownership = _verify_palace_ownership


async def _verify_hall_ownership(hall_id: str, admin) -> BanquetHall:
    """Fetch banquet hall and raise 403 if the palace owner does not own the parent palace."""
    hall = await BanquetHall.get(hall_id)
    if not hall:
        raise HTTPException(404, "Banquet hall not found")
    if _is_owner(admin):
        palace_id = getattr(hall, "palace_id", getattr(hall, "hotel_id", None))
        palace = await PartyPalace.get(palace_id) if palace_id else None
        if not palace or palace.owner_id != str(admin.id):
            raise HTTPException(403, "You do not have permission to manage this banquet hall")
    return hall

_verify_room_ownership = _verify_hall_ownership


async def _get_owned_palace_ids(admin) -> Optional[List[str]]:
    """Return list of party palace IDs owned by this user. None means all (super admin)."""
    if not _is_owner(admin):
        return None
    palaces = await PartyPalace.find({"owner_id": str(admin.id)}).to_list()
    return [str(p.id) for p in palaces]

_get_owned_hotel_ids = _get_owned_palace_ids


# =============================================================================
# SECTION 1 — DASHBOARD & ANALYTICS
# =============================================================================

@router.get("/dashboard", summary="Main dashboard summary")
async def dashboard(admin=Depends(get_admin_or_owner_user)):
    now = datetime.now(timezone.utc)
    som      = now.replace(day=1, hour=0, minute=0, second=0, microsecond=0)
    last_som = (som - timedelta(days=1)).replace(day=1)
    db = get_db()

    # For palace owners, scope all queries to their owned party palaces only
    owned_ids = await _get_owned_palace_ids(admin)

    def _booking_match(since, extra=None):
        q = {"status": "confirmed", "created_at": {"$gte": since}}
        if owned_ids is not None:
            q["$or"] = [{"palace_id": {"$in": owned_ids}}, {"hotel_id": {"$in": owned_ids}}]
        if extra:
            q.update(extra)
        return q

    async def palace_revenue(since):
        r = await db["bookings"].aggregate([
            {"$match": _booking_match(since)},
            {"$group": {"_id": None, "total": {"$sum": "$total_price"}}},
        ]).to_list(1)
        return r[0]["total"] if r else 0.0

    async def order_revenue(since):
        if owned_ids is not None:
            return 0.0  # Palace owners don't see e-commerce revenue
        r = await db["orders"].aggregate([
            {"$match": {"status": {"$in": ["confirmed", "delivered"]}, "created_at": {"$gte": since}}},
            {"$group": {"_id": None, "total": {"$sum": "$total"}}},
        ]).to_list(1)
        return r[0]["total"] if r else 0.0

    palace_rev_cur  = await palace_revenue(som)
    palace_rev_prev = await palace_revenue(last_som)
    order_rev_cur   = await order_revenue(som)
    order_rev_prev  = await order_revenue(last_som)

    total_cur  = palace_rev_cur + order_rev_cur
    total_prev = palace_rev_prev + order_rev_prev

    def pct(cur, prev):
        if prev == 0:
            return 100.0 if cur > 0 else 0.0
        return round((cur - prev) / prev * 100, 1)

    booking_q_cur  = {"created_at": {"$gte": som}}
    booking_q_prev = {"created_at": {"$gte": last_som, "$lt": som}}
    if owned_ids is not None:
        booking_q_cur["$or"]  = [{"palace_id": {"$in": owned_ids}}, {"hotel_id": {"$in": owned_ids}}]
        booking_q_prev["$or"] = [{"palace_id": {"$in": owned_ids}}, {"hotel_id": {"$in": owned_ids}}]

    bookings_cur  = await Booking.find(booking_q_cur).count()
    bookings_prev = await Booking.find(booking_q_prev).count()

    base = {
        "bookings_this_month": bookings_cur,
        "palace_revenue":      round(palace_rev_cur, 2),
        "hotel_revenue":       round(palace_rev_cur, 2),  # alias
        "total_revenue":       round(total_cur, 2),
        "revenue_change_pct":  pct(total_cur, total_prev),
        "booking_change_pct":  pct(bookings_cur, bookings_prev),
    }

    if owned_ids is not None:
        # Palace owner scoped dashboard
        base["total_palaces"] = len(owned_ids)
        base["total_hotels"]  = len(owned_ids)
        return base

    # Super Admin — full platform view
    active_palaces_count = await PartyPalace.find({"is_active": True}).count()
    base.update({
        "total_users":        await User.count(),
        "total_palaces":      active_palaces_count,
        "total_hotels":       active_palaces_count,  # alias
        "total_events":       await Event.find({"is_active": True}).count(),
        "total_products":     await Product.find({"is_active": True}).count(),
        "tickets_this_month": await Ticket.find({"created_at": {"$gte": som}}).count(),
        "orders_this_month":  await Order.find({"created_at": {"$gte": som}}).count(),
        "order_revenue":      round(order_rev_cur, 2),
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

    palace_bookings = await db["bookings"].aggregate(
        rev_pipe("bookings", ["confirmed"], "total_price")).to_list(None)

    return {
        "palace_bookings": palace_bookings,
        "hotel_bookings":  palace_bookings,  # alias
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


@router.get("/analytics/top-palaces", summary="Top party palaces by revenue")
@router.get("/analytics/top-properties", summary="Top party palaces by revenue (alias)")
async def top_properties(limit: int = Query(5, le=20), admin=Depends(get_admin_or_owner_user)):
    _require_super_admin(admin)
    db = get_db()
    pipeline = [
        {"$match": {"status": "confirmed"}},
        {"$group": {
            "_id":      {"$ifNull": ["$palace_id", "$hotel_id"]},
            "bookings": {"$sum": 1},
            "revenue":  {"$sum": "$total_price"},
            "avg_stay": {"$avg": "$nights"},
        }},
        {"$sort": {"revenue": -1}},
        {"$limit": limit},
        {"$lookup": {"from": "party_palaces", "localField": "_id", "foreignField": "_id", "as": "palace"}},
        {"$lookup": {"from": "hotels", "localField": "_id", "foreignField": "_id", "as": "hotel"}},
        {"$unwind": {"path": "$palace", "preserveNullAndEmptyArrays": True}},
        {"$unwind": {"path": "$hotel", "preserveNullAndEmptyArrays": True}},
        {"$project": {
            "palace_name": {"$ifNull": ["$palace.name", "$hotel.name"]},
            "hotel_name":  {"$ifNull": ["$palace.name", "$hotel.name"]},
            "venue_type":  {"$ifNull": ["$palace.type", "$hotel.type"]},
            "hotel_type":  {"$ifNull": ["$palace.type", "$hotel.type"]},
            "bookings":    1,
            "revenue":     1,
            "avg_stay":    {"$round": ["$avg_stay", 1]},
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
# SECTION 2 — PARTY PALACE MANAGEMENT
# =============================================================================

class PalaceAdminCreate(BaseModel):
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

HotelAdminCreate = PalaceAdminCreate


class PalaceAdminUpdate(BaseModel):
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

HotelAdminUpdate = PalaceAdminUpdate


@router.get("/palaces", summary="List all party palaces (admin)")
@router.get("/hotels", summary="List all party palaces (admin alias)")
async def admin_list_palaces(
    type: Optional[str]        = None,
    is_active: Optional[bool]  = None,
    is_featured: Optional[bool] = None,
    page: int = Query(1, ge=1),
    limit: int = Query(20, le=1000),
    admin=Depends(get_admin_or_owner_user),
):
    query: dict = {}
    # Palace owners only see their own party palaces
    if _is_owner(admin):
        query["owner_id"] = str(admin.id)
    if type and type != "All":   query["type"]       = type
    if is_active is not None:    query["is_active"]  = is_active
    if is_featured is not None:  query["is_featured"] = is_featured

    palaces = (
        await PartyPalace.find(query)
        .sort([("created_at", -1)])
        .skip((page - 1) * limit)
        .limit(limit)
        .to_list()
    )
    total = await PartyPalace.find(query).count()
    return {"data": [p.model_dump(by_alias=True) for p in palaces], "total": total, "page": page}

admin_list_hotels = admin_list_palaces


@router.post("/palaces", status_code=201, summary="Create party palace")
@router.post("/hotels", status_code=201, summary="Create party palace (admin alias)")
async def admin_create_palace(body: PalaceAdminCreate, request: Request, admin=Depends(get_admin_or_owner_user)):
    from app.utils.helpers import slugify
    from app.utils.sku import generate_unique_sku

    palace_data = body.model_dump()
    if not palace_data.get("sku"):
        palace_data["sku"] = await generate_unique_sku("PAL", PartyPalace)

    # Assign palace to calling user; super admin owns as platform property (owner_id=None by default)
    if _is_owner(admin):
        palace_data["owner_id"] = str(admin.id)
        palace_data["is_active"] = False  # Requires super admin approval

    palace = PartyPalace(**palace_data, slug=slugify(body.name))
    await palace.insert()
    await log_action(str(admin.id), "create_party_palace", "palace", str(palace.id), request)
    return palace.model_dump(by_alias=True)

admin_create_hotel = admin_create_palace


@router.get("/palaces/{palace_id}", summary="Party palace detail with banquet halls")
@router.get("/hotels/{palace_id}", summary="Party palace detail with banquet halls (admin alias)")
async def admin_get_palace(palace_id: str, admin=Depends(get_admin_or_owner_user)):
    palace = await _verify_palace_ownership(palace_id, admin)
    halls = await BanquetHall.find(BanquetHall.palace_id == palace_id).to_list()
    hall_dicts = [h.model_dump(by_alias=True) for h in halls]
    return {
        **palace.model_dump(by_alias=True),
        "halls": hall_dicts,
        "rooms": hall_dicts,  # backward compatibility
    }

admin_get_hotel = admin_get_palace


@router.patch("/palaces/{palace_id}", summary="Update party palace")
@router.patch("/hotels/{palace_id}", summary="Update party palace (admin alias)")
async def admin_update_palace(palace_id: str, body: PalaceAdminUpdate, request: Request, admin=Depends(get_admin_or_owner_user)):
    palace = await _verify_palace_ownership(palace_id, admin)
    updates = body.model_dump(exclude_none=True)
    # Palace owners cannot change is_featured (only super admin)
    if _is_owner(admin):
        updates.pop("is_featured", None)
    for k, v in updates.items():
        setattr(palace, k, v)
    palace.updated_at = datetime.now(timezone.utc)
    await palace.save()
    await log_action(str(admin.id), "update_party_palace", "palace", palace_id, request, updates)
    return palace.model_dump(by_alias=True)

admin_update_hotel = admin_update_palace


@router.delete("/palaces/{palace_id}", summary="Deactivate party palace")
@router.delete("/hotels/{palace_id}", summary="Deactivate party palace (admin alias)")
async def admin_delete_palace(palace_id: str, request: Request, admin=Depends(get_admin_or_owner_user)):
    palace = await _verify_palace_ownership(palace_id, admin)
    palace.is_active = False
    palace.updated_at = datetime.now(timezone.utc)
    await palace.save()
    await log_action(str(admin.id), "delete_party_palace", "palace", palace_id, request)
    return {"message": "Party palace deactivated"}

admin_delete_hotel = admin_delete_palace


@router.patch("/palaces/{palace_id}/feature", summary="Toggle party palace featured")
@router.patch("/hotels/{palace_id}/feature", summary="Toggle party palace featured (admin alias)")
async def admin_feature_palace(palace_id: str, request: Request, admin=Depends(get_admin_or_owner_user)):
    _require_super_admin(admin)  # Only super admin can feature party palaces
    palace = await PartyPalace.get(palace_id)
    if not palace:
        raise HTTPException(404, "Party palace not found")
    palace.is_featured = not palace.is_featured
    palace.updated_at = datetime.now(timezone.utc)
    await palace.save()
    return {"palace_id": palace_id, "is_featured": palace.is_featured, "hotel_id": palace_id}

admin_feature_hotel = admin_feature_palace


# =============================================================================
# SECTION 3 — BANQUET HALL & SPACE MANAGEMENT
# =============================================================================

class HallAdminCreate(BaseModel):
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

RoomCreate = HallAdminCreate


class HallAdminUpdate(BaseModel):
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

RoomUpdate = HallAdminUpdate


@router.get("/palaces/{palace_id}/halls", summary="List banquet halls for a palace")
@router.get("/hotels/{palace_id}/rooms", summary="List banquet halls for a palace (admin alias)")
async def admin_list_halls(palace_id: str, admin=Depends(get_admin_or_owner_user)):
    await _verify_palace_ownership(palace_id, admin)
    halls = await BanquetHall.find(BanquetHall.palace_id == palace_id).to_list()
    return {"data": [h.model_dump(by_alias=True) for h in halls], "total": len(halls)}

admin_list_rooms = admin_list_halls


@router.post("/halls", status_code=201, summary="Create banquet hall")
@router.post("/rooms", status_code=201, summary="Create banquet hall (admin alias)")
async def admin_create_hall(body: HallAdminCreate, request: Request, admin=Depends(get_admin_or_owner_user)):
    target_palace_id = body.palace_id or body.hotel_id
    if not target_palace_id:
        raise HTTPException(400, "Palace ID is required")
    await _verify_palace_ownership(target_palace_id, admin)

    data = body.model_dump()
    data["palace_id"] = target_palace_id
    hall = BanquetHall(**data)
    await hall.insert()
    await log_action(str(admin.id), "create_banquet_hall", "hall", str(hall.id), request)
    return hall.model_dump(by_alias=True)

admin_create_room = admin_create_hall


@router.get("/halls/{hall_id}", summary="Get banquet hall detail")
@router.get("/rooms/{hall_id}", summary="Get banquet hall detail (admin alias)")
async def admin_get_hall(hall_id: str, admin=Depends(get_admin_or_owner_user)):
    hall = await _verify_hall_ownership(hall_id, admin)
    return hall.model_dump(by_alias=True)

admin_get_room = admin_get_hall


@router.patch("/halls/{hall_id}", summary="Update banquet hall")
@router.patch("/rooms/{hall_id}", summary="Update banquet hall (admin alias)")
async def admin_update_hall(hall_id: str, body: HallAdminUpdate, request: Request, admin=Depends(get_admin_or_owner_user)):
    hall = await _verify_hall_ownership(hall_id, admin)
    updates = body.model_dump(exclude_none=True)
    for k, v in updates.items():
        setattr(hall, k, v)
    await hall.save()
    await log_action(str(admin.id), "update_banquet_hall", "hall", hall_id, request, updates)
    return hall.model_dump(by_alias=True)

admin_update_room = admin_update_hall


@router.delete("/halls/{hall_id}", summary="Deactivate banquet hall")
@router.delete("/rooms/{hall_id}", summary="Deactivate banquet hall (admin alias)")
async def admin_delete_hall(hall_id: str, request: Request, admin=Depends(get_admin_or_owner_user)):
    hall = await _verify_hall_ownership(hall_id, admin)
    hall.is_available = False
    await hall.save()
    await log_action(str(admin.id), "delete_banquet_hall", "hall", hall_id, request)
    return {"message": "Banquet hall deactivated"}

admin_delete_room = admin_delete_hall


# =============================================================================
# SECTION 4 — BOOKING MANAGEMENT
# =============================================================================

@router.get("/bookings", summary="All bookings with filters")
async def admin_list_bookings(
    status: Optional[str]    = None,
    palace_id: Optional[str] = None,
    hotel_id: Optional[str]  = None,
    user_id: Optional[str]   = None,
    date_from: Optional[str] = None,
    date_to: Optional[str]   = None,
    page: int  = Query(1, ge=1),
    limit: int = Query(20, le=1000),
    admin=Depends(get_admin_or_owner_user),
):
    query: dict = {}
    target_palace_id = palace_id or hotel_id
    # Palace owners only see bookings for their own party palaces
    if _is_owner(admin):
        owned_ids = await _get_owned_palace_ids(admin)
        if target_palace_id:
            if target_palace_id not in owned_ids:
                raise HTTPException(403, "You do not have permission to view bookings for this party palace")
            query["$or"] = [{"palace_id": target_palace_id}, {"hotel_id": target_palace_id}]
        else:
            query["$or"] = [{"palace_id": {"$in": owned_ids}}, {"hotel_id": {"$in": owned_ids}}]
    elif target_palace_id:
        query["$or"] = [{"palace_id": target_palace_id}, {"hotel_id": target_palace_id}]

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

    # Enrich each booking with palace/hall/guest names so palace owners
    # can display guest info without needing access to GET /admin/users
    enriched = []
    for b in bookings:
        item = b.model_dump(by_alias=True)
        # Resolve palace name
        p_id = b.palace_id or b.hotel_id
        palace = await PartyPalace.get(p_id) if p_id else None
        item["palace_name"] = palace.name if palace else "Unknown Palace"
        item["hotel_name"]  = item["palace_name"]
        item["venue_name"]  = item["palace_name"]
        # Resolve hall name
        h_id = b.hall_id or b.room_id
        hall = await BanquetHall.get(h_id) if h_id else None
        item["hall_name"]   = hall.name if hall else "Banquet Space"
        item["room_name"]   = item["hall_name"]
        item["room_number"] = getattr(hall, 'hall_number', '—') if hall else "—"
        # Resolve guest info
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
    # Palace owners can only see bookings for their own party palaces
    if _is_owner(admin):
        p_id = booking.palace_id or booking.hotel_id
        palace = await PartyPalace.get(p_id) if p_id else None
        if not palace or palace.owner_id != str(admin.id):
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
    # Palace owners can only manage bookings for their own party palaces
    if _is_owner(admin):
        p_id = booking.palace_id or booking.hotel_id
        palace = await PartyPalace.get(p_id) if p_id else None
        if not palace or palace.owner_id != str(admin.id):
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
    organizer_logo: Optional[str] = None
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
    organizer_logo: Optional[str] = None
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


class TicketTierStockUpdate(BaseModel):
    name: str
    price: Optional[float] = None
    total_quantity: Optional[int] = None      # Set exact number of tickets we have
    add_quantity: Optional[int] = None        # Or add N tickets received from organizer
    description: Optional[str] = None

class EventTicketStockUpdateRequest(BaseModel):
    tiers: List[TicketTierStockUpdate]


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

    # If ticket_categories is being updated, preserve past sales and recalculate available_quantity cleanly
    if "ticket_categories" in updates:
        tickets = await Ticket.find(
            Ticket.event_id == event_id,
            Ticket.status != TicketStatus.cancelled,
        ).to_list()
        
        old_categories = {c.get("name"): c for c in (event.ticket_categories or [])}
        sanitized_cats = []
        for cat in updates["ticket_categories"]:
            cat_name = str(cat.get("name", "Standard Admission")).strip()
            total_qty = max(0, int(cat.get("total_quantity", 100)))
            sold_count = sum(t.quantity for t in tickets if t.category_name == cat_name and t.status in (TicketStatus.active, TicketStatus.used, TicketStatus.pending_payment))
            
            # Make sure total_quantity is at least equal to what's already sold
            total_qty = max(sold_count, total_qty)
            avail_qty = max(0, total_qty - sold_count)

            sanitized_cats.append({
                "name": cat_name,
                "price": max(0.0, float(cat.get("price", 0.0))),
                "total_quantity": total_qty,
                "available_quantity": avail_qty,
                "description": cat.get("description"),
            })
        updates["ticket_categories"] = sanitized_cats

    for k, v in updates.items():
        if k == "organizer_logo" and isinstance(v, str):
            v = v.strip() or None
        setattr(event, k, v)
    event.updated_at = datetime.now(timezone.utc)
    await event.save()
    await log_action(str(admin.id), "update_event", "event", event_id, request, updates)
    return event.model_dump(by_alias=True)


@router.get("/events/{event_id}/tickets/inventory", summary="Get live event ticket inventory and sales")
async def admin_get_event_ticket_inventory(event_id: str, admin=Depends(get_admin_or_owner_user)):
    _require_super_admin(admin)
    event = await Event.get(event_id)
    if not event:
        raise HTTPException(404, "Event not found")

    tickets = await Ticket.find(
        Ticket.event_id == event_id,
        Ticket.status != TicketStatus.cancelled,
    ).to_list()

    tier_stats = []
    total_we_have = 0
    total_sold = 0
    total_available = 0
    total_revenue = 0.0

    for cat in event.ticket_categories:
        cat_name = cat.get("name", "")
        price = float(cat.get("price", 0.0))
        total_qty = int(cat.get("total_quantity", 0))
        
        sold_count = sum(
            t.quantity for t in tickets
            if t.category_name == cat_name and t.status in (TicketStatus.active, TicketStatus.used, TicketStatus.pending_payment)
        )
        effective_avail = max(0, total_qty - sold_count)
        cat_rev = sum(
            t.total_price for t in tickets
            if t.category_name == cat_name and t.status in (TicketStatus.active, TicketStatus.used)
        )

        tier_stats.append({
            "name": cat_name,
            "price": price,
            "total_quantity": total_qty,
            "sold_quantity": sold_count,
            "available_quantity": effective_avail,
            "revenue": round(cat_rev, 2),
            "description": cat.get("description"),
        })

        total_we_have += total_qty
        total_sold += sold_count
        total_available += effective_avail
        total_revenue += cat_rev

    return {
        "event_id": str(event.id),
        "event_title": event.title,
        "total_tickets_we_have": total_we_have,
        "total_sold": total_sold,
        "total_available": total_available,
        "total_revenue": round(total_revenue, 2),
        "tiers": tier_stats,
    }


@router.patch("/events/{event_id}/tickets/inventory", summary="Manually update ticket quantities we have for an event")
async def admin_update_event_ticket_inventory(
    event_id: str,
    body: EventTicketStockUpdateRequest,
    request: Request,
    admin=Depends(get_admin_or_owner_user),
):
    _require_super_admin(admin)
    event = await Event.get(event_id)
    if not event:
        raise HTTPException(404, "Event not found")

    tickets = await Ticket.find(
        Ticket.event_id == event_id,
        Ticket.status != TicketStatus.cancelled,
    ).to_list()

    categories = list(event.ticket_categories or [])
    updated_tiers = []

    for tier_input in body.tiers:
        tier_name = tier_input.name.strip()
        existing_idx = next((i for i, c in enumerate(categories) if c.get("name") == tier_name), None)
        
        sold_count = sum(
            t.quantity for t in tickets
            if t.category_name == tier_name and t.status in (TicketStatus.active, TicketStatus.used, TicketStatus.pending_payment)
        )

        if existing_idx is not None:
            cat = dict(categories[existing_idx])
            curr_total = int(cat.get("total_quantity", 0))
            
            if tier_input.add_quantity is not None:
                new_total = max(sold_count, curr_total + tier_input.add_quantity)
            elif tier_input.total_quantity is not None:
                new_total = max(sold_count, tier_input.total_quantity)
            else:
                new_total = curr_total

            new_avail = max(0, new_total - sold_count)
            cat["total_quantity"] = new_total
            cat["available_quantity"] = new_avail
            if tier_input.price is not None:
                cat["price"] = max(0.0, tier_input.price)
            if tier_input.description is not None:
                cat["description"] = tier_input.description.strip() or None

            categories[existing_idx] = cat
            updated_tiers.append(cat)
        else:
            # Completely new category tier added manually by admin
            init_total = max(1, tier_input.total_quantity or tier_input.add_quantity or 100)
            new_cat = {
                "name": tier_name,
                "price": max(0.0, tier_input.price or 0.0),
                "total_quantity": init_total,
                "available_quantity": init_total,
                "description": tier_input.description.strip() if tier_input.description else None,
            }
            categories.append(new_cat)
            updated_tiers.append(new_cat)

    event.ticket_categories = categories
    event.updated_at = datetime.now(timezone.utc)
    await event.save()

    await log_action(str(admin.id), "update_ticket_inventory", "event", event_id, request, {"updated_tiers": updated_tiers})
    return await admin_get_event_ticket_inventory(event_id, admin)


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
    target_type: str   # palace | hotel | event | product
    target_id: str
    is_featured: bool


@router.post("/cms/feature", summary="Toggle featured for any resource")
async def admin_toggle_featured(body: FeaturedToggle, request: Request, admin=Depends(get_admin_or_owner_user)):
    _require_super_admin(admin)
    model_map = {"palace": PartyPalace, "hotel": PartyPalace, "event": Event, "product": Product}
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
    palaces  = await PartyPalace.find({"is_featured": True, "is_active": True}).to_list()
    events   = await Event.find({"is_featured": True, "is_active": True}).to_list()
    products = await Product.find({"is_featured": True, "is_active": True}).to_list()
    palace_dicts = [p.model_dump(by_alias=True) for p in palaces]
    return {
        "palaces":  palace_dicts,
        "hotels":   palace_dicts,
        "events":   [e.model_dump(by_alias=True) for e in events],
        "products": [p.model_dump(by_alias=True) for p in products],
    }


# =============================================================================
# SECTION 13 — GLOBAL APP CONFIG
# =============================================================================

class AppConfigUpdate(BaseModel):
    is_party_palace_section_enabled: Optional[bool] = None
    is_hotel_section_enabled: Optional[bool] = None
    is_ads_enabled: Optional[bool] = None
    is_top_banner_ads_enabled: Optional[bool] = None
    top_banner_ad_interval: Optional[int] = None
    is_party_palace_vendors_enabled: Optional[bool] = None
    is_promoted_venues_enabled: Optional[bool] = None
    is_voting_sponsors_enabled: Optional[bool] = None
    shipping_fee: Optional[float] = None
    free_shipping_threshold: Optional[float] = None
    promo_modal: Optional[dict] = None
    urgent_alert: Optional[dict] = None


@router.get("/config", summary="Get global application configuration (Super Admin only)")
async def admin_get_config(admin=Depends(get_admin_or_owner_user)):
    _require_super_admin(admin)
    config = await AppConfig.find_one()
    if not config:
        config = AppConfig(is_party_palace_section_enabled=True, is_hotel_section_enabled=True)
        await config.insert()
    return config.model_dump(by_alias=True)


@router.patch("/config", summary="Update global application configuration (Super Admin only)")
async def admin_update_config(body: AppConfigUpdate, request: Request, admin=Depends(get_admin_or_owner_user)):
    _require_super_admin(admin)
    config = await AppConfig.find_one()
    if not config:
        config = AppConfig()
        await config.insert()

    update_data = {k: v for k, v in body.model_dump().items() if v is not None}
    if "is_party_palace_section_enabled" in update_data:
        update_data["is_hotel_section_enabled"] = update_data["is_party_palace_section_enabled"]
    elif "is_hotel_section_enabled" in update_data:
        update_data["is_party_palace_section_enabled"] = update_data["is_hotel_section_enabled"]

    update_data["updated_at"] = datetime.now(timezone.utc)
    for field, val in update_data.items():
        setattr(config, field, val)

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
    price_per_vote: float = Field(default=10.0, ge=0.0)

class VotingCampaignUpdate(BaseModel):
    title: Optional[str] = None
    slug: Optional[str] = None
    description: Optional[str] = None
    event_id: Optional[str] = None
    start_datetime: Optional[datetime] = None
    end_datetime: Optional[datetime] = None
    cover_image: Optional[str] = None
    is_active: Optional[bool] = None
    price_per_vote: Optional[float] = None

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

    # Ensure organizer platform and default allocation exist so voting is immediately ready
    organizer_platform = await VotingPlatform.find_one({"slug": "organizer"})
    if not organizer_platform:
        organizer_platform = VotingPlatform(name="Organizer Web Platform", slug="organizer", is_active=True)
        await organizer_platform.insert()
    
    existing_alloc = await VoteAllocation.find_one({
        "campaign_id": str(campaign.id),
        "platform_id": str(organizer_platform.id),
    })
    if not existing_alloc:
        default_alloc = VoteAllocation(
            campaign_id=str(campaign.id),
            platform_id=str(organizer_platform.id),
            organizer_id=campaign.organizer_id or str(admin.id),
            allocated_votes=100000,
            remaining_votes=100000,
            used_votes=0,
            status=AllocationStatus.active,
        )
        await default_alloc.insert()
    await log_action(str(admin.id), "create_voting_campaign", "voting_campaign", str(campaign.id), request)
    return campaign.model_dump(by_alias=True)


async def reconcile_campaign_counters(campaign_id: str) -> dict:
    """
    Automated Counter Reconciliation Engine:
    Recalculates Contestant total_votes and VoteAllocation used_votes / remaining_votes
    directly from immutable confirmed VoteRecord quantities, repairing any counter drift.
    """
    db = get_db()
    contestants = await Contestant.find({"campaign_id": campaign_id}).to_list()
    contestant_corrections = []

    for c in contestants:
        pipeline = [
            {"$match": {"contestant_id": str(c.id), "status": VoteStatus.confirmed.value}},
            {"$group": {"_id": None, "total": {"$sum": "$quantity"}}},
        ]
        res = await db["vote_records"].aggregate(pipeline).to_list(1)
        actual_votes = int(res[0]["total"]) if res and res[0].get("total") is not None else 0

        if c.total_votes != actual_votes:
            old = c.total_votes
            c.total_votes = actual_votes
            c.updated_at = datetime.now(timezone.utc)
            await c.save()
            contestant_corrections.append({
                "contestant_id": str(c.id),
                "name": c.name,
                "old_votes": old,
                "new_votes": actual_votes,
            })

    allocations = await VoteAllocation.find({"campaign_id": campaign_id}).to_list()
    allocation_corrections = []

    for alloc in allocations:
        pipeline = [
            {"$match": {"allocation_id": str(alloc.id), "status": VoteStatus.confirmed.value}},
            {"$group": {"_id": None, "total": {"$sum": "$quantity"}}},
        ]
        res = await db["vote_records"].aggregate(pipeline).to_list(1)
        actual_used = int(res[0]["total"]) if res and res[0].get("total") is not None else 0
        expected_remaining = max(0, alloc.allocated_votes - actual_used)

        if alloc.used_votes != actual_used or alloc.remaining_votes != expected_remaining:
            old_used = alloc.used_votes
            old_rem = alloc.remaining_votes
            alloc.used_votes = actual_used
            alloc.remaining_votes = expected_remaining
            alloc.updated_at = datetime.now(timezone.utc)
            await alloc.save()
            allocation_corrections.append({
                "allocation_id": str(alloc.id),
                "platform_id": alloc.platform_id,
                "old_used": old_used,
                "new_used": actual_used,
                "old_remaining": old_rem,
                "new_remaining": expected_remaining,
            })

    total_records = await VoteRecord.find({
        "campaign_id": campaign_id,
        "status": VoteStatus.confirmed.value,
    }).count()

    tot_pipeline = [
        {"$match": {"campaign_id": campaign_id, "status": VoteStatus.confirmed.value}},
        {"$group": {"_id": None, "total_votes": {"$sum": "$quantity"}}},
    ]
    tot_res = await db["vote_records"].aggregate(tot_pipeline).to_list(1)
    total_confirmed_votes = int(tot_res[0]["total_votes"]) if tot_res and tot_res[0].get("total_votes") is not None else 0

    return {
        "campaign_id": campaign_id,
        "total_vote_records": total_records,
        "total_confirmed_votes": total_confirmed_votes,
        "contestant_corrections": contestant_corrections,
        "allocation_corrections": allocation_corrections,
        "status": "reconciled",
        "message": f"Successfully verified {total_confirmed_votes} confirmed votes across {total_records} transactions for {len(contestants)} contestants.",
    }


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
        # Automatically recount and reconcile all counters on edit
        await reconcile_campaign_counters(id)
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
        # Automatically recount and reconcile all counters on edit
        await reconcile_campaign_counters(contestant.campaign_id)
        refreshed = await Contestant.get(id)
        if refreshed:
            contestant = refreshed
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


# =============================================================================
# SECTION 15 — VOTING PLATFORM MANAGEMENT (Super Admin only)
# =============================================================================

class VotingPlatformCreate(BaseModel):
    name:        str
    slug:        str
    description: Optional[str] = None
    is_active:   bool = True


class VotingPlatformUpdate(BaseModel):
    name:        Optional[str]  = None
    slug:        Optional[str]  = None
    description: Optional[str]  = None
    is_active:   Optional[bool] = None


@router.get("/voting-platforms", summary="List all voting platforms (Admin)")
async def admin_list_platforms(
    admin=Depends(get_admin_or_owner_user),
):
    _require_super_admin(admin)
    platforms = await VotingPlatform.find().sort("name").to_list()
    return {"data": [p.model_dump(by_alias=True) for p in platforms]}


@router.post("/voting-platforms", status_code=201, summary="Create voting platform (Admin)")
async def admin_create_platform(
    body: VotingPlatformCreate,
    request: Request,
    admin=Depends(get_admin_or_owner_user),
):
    _require_super_admin(admin)
    existing = await VotingPlatform.find_one({"slug": body.slug})
    if existing:
        raise HTTPException(400, "Platform slug already exists")
    platform = VotingPlatform(**body.model_dump())
    await platform.insert()
    await log_action(str(admin.id), "create_voting_platform", "voting_platform", str(platform.id), request)
    return platform.model_dump(by_alias=True)


@router.patch("/voting-platforms/{id}", summary="Update voting platform (Admin)")
async def admin_update_platform(
    id: str,
    body: VotingPlatformUpdate,
    request: Request,
    admin=Depends(get_admin_or_owner_user),
):
    _require_super_admin(admin)
    platform = await VotingPlatform.get(id)
    if not platform:
        raise HTTPException(404, "Voting platform not found")
    for k, v in body.model_dump(exclude_none=True).items():
        setattr(platform, k, v)
    platform.updated_at = datetime.now(timezone.utc)
    await platform.save()
    await log_action(str(admin.id), "update_voting_platform", "voting_platform", id, request)
    return platform.model_dump(by_alias=True)


@router.delete("/voting-platforms/{id}", summary="Delete voting platform (Admin)")
async def admin_delete_platform(
    id: str,
    request: Request,
    admin=Depends(get_admin_or_owner_user),
):
    _require_super_admin(admin)
    platform = await VotingPlatform.get(id)
    if not platform:
        raise HTTPException(404, "Voting platform not found")
    active_alloc = await VoteAllocation.find_one({"platform_id": id, "status": AllocationStatus.active.value})
    if active_alloc:
        raise HTTPException(400, "Cannot delete a platform with active vote allocations")
    await platform.delete()
    await log_action(str(admin.id), "delete_voting_platform", "voting_platform", id, request)
    return {"message": "Voting platform deleted"}


# =============================================================================
# SECTION 16 — VOTE ALLOCATION MANAGEMENT (Super Admin only)
# =============================================================================

class VoteAllocationCreate(BaseModel):
    campaign_id:     str
    platform_id:     str
    allocated_votes: int
    organizer_id:    Optional[str] = None


class VoteAllocationUpdate(BaseModel):
    allocated_votes: Optional[int]              = None
    status:          Optional[AllocationStatus] = None


@router.get("/vote-allocations", summary="List vote allocations (Admin)")
async def admin_list_allocations(
    campaign_id: Optional[str] = None,
    platform_id: Optional[str] = None,
    admin=Depends(get_admin_or_owner_user),
):
    _require_super_admin(admin)
    query: dict = {}
    if campaign_id: query["campaign_id"] = campaign_id
    if platform_id: query["platform_id"] = platform_id

    allocations = await VoteAllocation.find(query).sort("-created_at").to_list()

    result = []
    for alloc in allocations:
        d = alloc.model_dump(by_alias=True)
        platform = await VotingPlatform.get(alloc.platform_id)
        d["platform_name"] = platform.name if platform else "Unknown"
        campaign = await VotingCampaign.get(alloc.campaign_id)
        d["campaign_title"] = campaign.title if campaign else "Unknown"
        result.append(d)

    return {"data": result}


@router.post("/vote-allocations", status_code=201, summary="Create vote allocation (Admin)")
async def admin_create_allocation(
    body: VoteAllocationCreate,
    request: Request,
    admin=Depends(get_admin_or_owner_user),
):
    _require_super_admin(admin)

    # Validate campaign
    campaign = await VotingCampaign.get(body.campaign_id)
    if not campaign:
        raise HTTPException(404, "Voting campaign not found")

    # Validate platform
    platform = await VotingPlatform.get(body.platform_id)
    if not platform:
        raise HTTPException(404, "Voting platform not found")
    if not platform.is_active:
        raise HTTPException(400, "Cannot allocate to an inactive platform")

    # One allocation per campaign+platform
    existing = await VoteAllocation.find_one({
        "campaign_id": body.campaign_id,
        "platform_id": body.platform_id,
    })
    if existing:
        raise HTTPException(400, "An allocation already exists for this campaign+platform pair")

    if body.allocated_votes <= 0:
        raise HTTPException(400, "allocated_votes must be greater than 0")

    alloc = VoteAllocation(
        campaign_id=body.campaign_id,
        platform_id=body.platform_id,
        organizer_id=body.organizer_id or campaign.organizer_id or str(admin.id),
        allocated_votes=body.allocated_votes,
        remaining_votes=body.allocated_votes,
        used_votes=0,
        status=AllocationStatus.active,
    )
    await alloc.insert()
    await log_action(str(admin.id), "create_vote_allocation", "vote_allocation", str(alloc.id), request)
    return alloc.model_dump(by_alias=True)


@router.patch("/vote-allocations/{id}", summary="Update vote allocation (Admin)")
async def admin_update_allocation(
    id: str,
    body: VoteAllocationUpdate,
    request: Request,
    admin=Depends(get_admin_or_owner_user),
):
    _require_super_admin(admin)
    alloc = await VoteAllocation.get(id)
    if not alloc:
        raise HTTPException(404, "Vote allocation not found")

    updates = body.model_dump(exclude_none=True)

    if "allocated_votes" in updates:
        new_total = updates["allocated_votes"]
        if new_total < alloc.used_votes:
            raise HTTPException(
                400,
                f"Cannot set allocated_votes to {new_total}; {alloc.used_votes} votes already used",
            )
        updates["remaining_votes"] = new_total - alloc.used_votes

    for k, v in updates.items():
        setattr(alloc, k, v)
    alloc.updated_at = datetime.now(timezone.utc)
    await alloc.save()
    await log_action(str(admin.id), "update_vote_allocation", "vote_allocation", id, request, updates)
    return alloc.model_dump(by_alias=True)


@router.delete("/vote-allocations/{id}", summary="Delete vote allocation (Admin)")
async def admin_delete_allocation(
    id: str,
    request: Request,
    admin=Depends(get_admin_or_owner_user),
):
    _require_super_admin(admin)
    alloc = await VoteAllocation.get(id)
    if not alloc:
        raise HTTPException(404, "Vote allocation not found")
    if alloc.used_votes > 0:
        raise HTTPException(400, "Cannot delete an allocation that already has recorded votes. Consider pausing it.")
    await alloc.delete()
    await log_action(str(admin.id), "delete_vote_allocation", "vote_allocation", id, request)
    return {"message": "Vote allocation deleted"}


# =============================================================================
# SECTION 17 — VOTE REPORTING & AUDIT (Organizer & Super Admin)
# =============================================================================

@router.get("/voting-campaigns/{campaign_id}/report", summary="Campaign vote report (Admin/Organizer)")
async def admin_campaign_vote_report(
    campaign_id: str,
    admin=Depends(get_admin_or_owner_user),
):
    """
    Comprehensive organizer report for a campaign:
      - Total votes
      - Per-platform allocation breakdown (Allocated, Used, Remaining)
      - Per-contestant totals
      - Daily vote breakdown
    Computed via DB queries and aggregations.
    """
    db = get_db()
    campaign = await VotingCampaign.get(campaign_id)
    if not campaign:
        raise HTTPException(404, "Voting campaign not found")

    # If scoped owner/organizer, verify campaign ownership
    if _is_owner(admin) and campaign.organizer_id and campaign.organizer_id != str(admin.id):
        raise HTTPException(403, "Access denied to this campaign report")

    # 1. Per-allocation stats
    allocations = await VoteAllocation.find({"campaign_id": campaign_id}).to_list()
    allocation_stats = []
    for alloc in allocations:
        platform = await VotingPlatform.get(alloc.platform_id)
        alloc_pipeline = [
            {
                "$match": {
                    "campaign_id": campaign_id,
                    "allocation_id": str(alloc.id),
                    "status": VoteStatus.confirmed.value,
                }
            },
            {"$group": {"_id": None, "total": {"$sum": "$quantity"}}},
        ]
        alloc_res = await db["vote_records"].aggregate(alloc_pipeline).to_list(1)
        votes = int(alloc_res[0]["total"]) if alloc_res and alloc_res[0].get("total") is not None else 0
        allocation_stats.append({
            "allocation_id":           str(alloc.id),
            "platform_id":             alloc.platform_id,
            "platform_name":           platform.name if platform else "Unknown",
            "platform_slug":           platform.slug if platform else "unknown",
            "allocated_votes":         alloc.allocated_votes,
            "used_votes":              alloc.used_votes,
            "remaining_votes":         alloc.remaining_votes,
            "status":                  alloc.status,
            "vote_count_from_records": votes,
        })

    # 2. Per-contestant stats
    contestants = await Contestant.find({"campaign_id": campaign_id}).sort("-total_votes").to_list()
    contestant_stats = [
        {
            "contestant_id":     str(c.id),
            "name":              c.name,
            "contestant_number": c.contestant_number,
            "total_votes":       c.total_votes,
        }
        for c in contestants
    ]

    # 3. Daily breakdown using MongoDB aggregation
    daily_pipeline = [
        {"$match": {"campaign_id": campaign_id, "status": VoteStatus.confirmed.value}},
        {"$group": {"_id": "$vote_date", "votes": {"$sum": "$quantity"}}},
        {"$sort": {"_id": 1}},
        {"$project": {"date": "$_id", "votes": 1, "_id": 0}},
    ]
    daily_breakdown = await db["vote_records"].aggregate(daily_pipeline).to_list(None)

    # 4. Verified Confirmed Votes & Revenue from confirmed records
    rec_pipeline = [
        {"$match": {"campaign_id": campaign_id, "status": VoteStatus.confirmed.value}},
        {
            "$group": {
                "_id": None,
                "total_votes": {"$sum": "$quantity"},
                "total_revenue": {"$sum": "$total_amount"},
                "record_count": {"$sum": 1},
            }
        },
    ]
    rec_res = await db["vote_records"].aggregate(rec_pipeline).to_list(1)
    total_confirmed_from_records = int(rec_res[0]["total_votes"]) if rec_res and rec_res[0].get("total_votes") is not None else 0
    total_revenue = round(float(rec_res[0]["total_revenue"]), 2) if rec_res and rec_res[0].get("total_revenue") is not None else 0.0
    total_vote_records = int(rec_res[0]["record_count"]) if rec_res and rec_res[0].get("record_count") is not None else 0

    total_votes_sum = sum(c.total_votes for c in contestants)
    price_per_vote = float(getattr(campaign, "price_per_vote", 0.0) or 0.0)

    return {
        "campaign_id":           campaign_id,
        "campaign_title":        campaign.title,
        "event_id":              campaign.event_id,
        "price_per_vote":        price_per_vote,
        "total_revenue":         total_revenue,
        "total_votes":           total_votes_sum,
        "total_confirmed_votes": total_confirmed_from_records,
        "total_vote_records":    total_vote_records,
        "allocations":           allocation_stats,
        "contestants":           contestant_stats,
        "daily_breakdown":       daily_breakdown,
    }


@router.get("/voting-campaigns/{campaign_id}/votes", summary="List vote records for a campaign (Admin/Organizer)")
async def admin_list_votes(
    campaign_id: str,
    event_id:      Optional[str] = None,
    platform_id:   Optional[str] = None,
    allocation_id: Optional[str] = None,
    contestant_id: Optional[str] = None,
    user_id:       Optional[str] = None,
    vote_date:     Optional[str] = None,
    page:  int = Query(1, ge=1),
    limit: int = Query(50, le=500),
    admin=Depends(get_admin_or_owner_user),
):
    """Query vote records with flexible filters. Fully indexed."""
    query: dict = {"campaign_id": campaign_id}
    if event_id:      query["event_id"]      = event_id
    if platform_id:   query["platform_id"]   = platform_id
    if allocation_id: query["allocation_id"] = allocation_id
    if contestant_id: query["contestant_id"] = contestant_id
    if user_id:       query["user_id"]       = user_id
    if vote_date:     query["vote_date"]     = vote_date

    votes = (
        await VoteRecord.find(query)
        .sort("-created_at")
        .skip((page - 1) * limit)
        .limit(limit)
        .to_list()
    )
    total = await VoteRecord.find(query).count()
    return {
        "data":  [v.model_dump(by_alias=True) for v in votes],
        "total": total,
        "page":  page,
    }


@router.get("/voting-campaigns/{campaign_id}/audit-logs", summary="Vote audit log for campaign (Admin/Organizer)")
async def admin_vote_audit_logs(
    campaign_id: str,
    action:   Optional[str] = None,
    user_id:  Optional[str] = None,
    result:   Optional[str] = None,
    page:  int = Query(1, ge=1),
    limit: int = Query(50, le=500),
    admin=Depends(get_admin_or_owner_user),
):
    """Inspect the immutable vote audit trail for a specific campaign."""
    query: dict = {"campaign_id": campaign_id}
    if action:  query["action"]  = action
    if user_id: query["user_id"] = user_id
    if result:  query["result"]  = result

    logs = (
        await VoteAuditLog.find(query)
        .sort("-created_at")
        .skip((page - 1) * limit)
        .limit(limit)
        .to_list()
    )
    total = await VoteAuditLog.find(query).count()
    return {
        "data":  [l.model_dump(by_alias=True) for l in logs],
        "total": total,
        "page":  page,
    }


@router.get("/voting/reports/aggregated", summary="Organizer cross-campaign vote aggregation")
async def admin_aggregated_vote_report(
    group_by: str = Query("platform", pattern="^(platform|contestant|event|date|campaign)$"),
    campaign_id: Optional[str] = None,
    event_id: Optional[str] = None,
    admin=Depends(get_admin_or_owner_user),
):
    """
    Organizer aggregation endpoint supporting:
      votes by platform, contestant, event, date, or campaign.
    Executed completely via MongoDB aggregation.
    """
    db = get_db()
    match_stage: dict = {"status": VoteStatus.confirmed.value}
    if campaign_id:
        match_stage["campaign_id"] = campaign_id
    if event_id:
        match_stage["event_id"] = event_id

    group_field_map = {
        "platform":   "$platform_id",
        "contestant": "$contestant_id",
        "event":      "$event_id",
        "date":       "$vote_date",
        "campaign":   "$campaign_id",
    }
    field = group_field_map.get(group_by, "$platform_id")

    pipeline = [
        {"$match": match_stage},
        {
            "$group": {
                "_id":   field,
                "votes": {"$sum": "$quantity"},
            }
        },
        {"$sort": {"votes": -1}},
    ]

    results = await db["vote_records"].aggregate(pipeline).to_list(None)
    return {"group_by": group_by, "data": [{"key": r["_id"], "votes": r["votes"]} for r in results]}


@router.post("/voting-campaigns/{campaign_id}/reconcile", summary="Reconcile and fix vote counters from VoteRecords")
async def admin_reconcile_campaign(
    campaign_id: str,
    request: Request,
    admin=Depends(get_admin_or_owner_user),
):
    """
    Automated Counter Reconciliation Engine:
    Recalculates Contestant total_votes and VoteAllocation used_votes / remaining_votes
    directly from immutable confirmed VoteRecord quantities, repairing any counter drift.
    """
    _require_super_admin(admin)
    campaign = await VotingCampaign.get(campaign_id)
    if not campaign:
        raise HTTPException(404, "Voting campaign not found")

    result = await reconcile_campaign_counters(campaign_id)
    await log_action(str(admin.id), "reconcile_voting_counters", "voting_campaign", campaign_id, request)
    return result
