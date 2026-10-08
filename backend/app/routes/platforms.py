"""
Platform & Ticket Allocation Routes — KrazyNepal

Implements Option 2: Separate Ticket Allocations architecture.
Covers:
- Platform Partner Management (CRUD, API key generation/rotation)
- Ticket Allocation Management (Capacity validation, Isolation)
- Organizer Reporting (Per-platform breakdown, commission, payouts)
- Platform Partner Dashboard (Scoped strictly to own sales)
"""

from fastapi import APIRouter, HTTPException, Depends, Query, Request, Header
from pydantic import BaseModel, Field, EmailStr
from typing import Optional, List, Dict, Any
from datetime import datetime, timezone
from beanie import PydanticObjectId

from app.models.event import Event, Ticket, TicketStatus
from app.models.payment import Payment, PaymentStatus
from app.models.user import User
from app.models.ticket_allocation import (
    Platform,
    TicketAllocation,
    AllocationStatus,
    ORGANIZER_PLATFORM_SLUG,
    generate_platform_api_key,
    hash_api_key,
)
from app.auth.dependencies import get_admin_user, get_admin_or_owner_user
from app.utils.helpers import log_action

router = APIRouter()


# ── Platform Authentication Dependency ─────────────────────────────────────────

async def get_authenticated_platform(
    x_api_key: Optional[str] = Header(None, alias="X-API-Key"),
    x_platform_key: Optional[str] = Header(None, alias="X-Platform-Key"),
) -> Optional[Platform]:
    """
    Authenticate an external selling platform using its secret API key.
    Does NOT accept plaintext keys in responses; compares against SHA-256 hash.
    """
    api_key = x_api_key or x_platform_key
    if not api_key:
        return None

    hashed = hash_api_key(api_key)
    platform = await Platform.find_one(Platform.api_key_hash == hashed, Platform.is_active == True)
    if not platform:
        raise HTTPException(status_code=401, detail="Invalid or deactivated Platform API Key")
    return platform


DEFAULT_PLATFORM_SLUG = "taraharautsav"


async def get_or_create_default_platform() -> Platform:
    """Return or create our default selling platform (Tarahara Utsav distributor channel)."""
    platform = await Platform.find_one({"slug": {"$in": [DEFAULT_PLATFORM_SLUG, ORGANIZER_PLATFORM_SLUG]}})
    if not platform:
        platform = Platform(
            name="Tarahara Utsav Platform",
            slug=DEFAULT_PLATFORM_SLUG,
            description="Tarahara Utsav authorized ticket distribution platform",
            commission_rate=0.05,
            is_active=True,
        )
        await platform.insert()
    return platform


# Alias for backward compatibility
get_or_create_organizer_platform = get_or_create_default_platform


async def sync_event_allocations(event: Event) -> List[TicketAllocation]:
    """
    Automatically input / synchronize ticket quota allocations for Tarahara Utsav
    from the event's ticket categories.
    For each category defined in the event, ensures a TicketAllocation exists
    with allocated_quantity = category.total_quantity, remaining_quantity = available_quantity.
    """
    platform = await get_or_create_default_platform()
    synced = []
    for cat in event.ticket_categories:
        cat_name = cat.get("name")
        total_qty = int(cat.get("total_quantity", 0))
        avail_qty = int(cat.get("available_quantity", total_qty))
        sold_qty = max(0, total_qty - avail_qty)

        alloc = await TicketAllocation.find_one(
            TicketAllocation.event_id == str(event.id),
            TicketAllocation.category_name == cat_name,
            TicketAllocation.platform_id == str(platform.id),
        )
        if not alloc:
            alloc = TicketAllocation(
                event_id=str(event.id),
                category_name=cat_name,
                platform_id=str(platform.id),
                allocated_quantity=total_qty,
                sold_quantity=sold_qty,
                remaining_quantity=avail_qty,
                status=AllocationStatus.active if avail_qty > 0 else AllocationStatus.depleted,
            )
            await alloc.insert()
        else:
            # Synchronize quota numbers
            alloc.allocated_quantity = total_qty
            alloc.remaining_quantity = avail_qty
            alloc.sold_quantity = sold_qty
            if avail_qty == 0:
                alloc.status = AllocationStatus.depleted
            elif alloc.status == AllocationStatus.depleted and avail_qty > 0:
                alloc.status = AllocationStatus.active
            alloc.updated_at = datetime.now(timezone.utc)
            await alloc.save()
        synced.append(alloc)
    return synced


# ── Schemas ───────────────────────────────────────────────────────────────────

class PlatformCreate(BaseModel):
    name: str = Field(..., min_length=2, max_length=100)
    slug: str = Field(..., min_length=2, max_length=50)
    description: Optional[str] = None
    contact_email: Optional[EmailStr] = None
    commission_rate: float = Field(0.0, ge=0.0, le=1.0, description="Commission percentage (e.g. 0.05 for 5%)")


class PlatformUpdate(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None
    contact_email: Optional[EmailStr] = None
    commission_rate: Optional[float] = Field(None, ge=0.0, le=1.0)
    is_active: Optional[bool] = None


class AllocationCreate(BaseModel):
    event_id: str
    category_name: str
    platform_id: str
    allocated_quantity: int = Field(..., ge=1, description="Number of tickets to allocate")


class AllocationUpdate(BaseModel):
    allocated_quantity: Optional[int] = Field(None, ge=1)
    status: Optional[AllocationStatus] = None


class OrganizerQuotaUpdate(BaseModel):
    event_id: str
    category_name: str
    quota_allocated: int = Field(..., ge=1, description="New quota allocated by the organizer")


class AutoSyncRequest(BaseModel):
    event_id: Optional[str] = None


# ── Platform Management Endpoints (Admin) ─────────────────────────────────────

@router.post("/platforms", status_code=201, summary="Register a selling platform")
async def create_platform(
    body: PlatformCreate,
    request: Request,
    admin: User = Depends(get_admin_user),
):
    """
    Register an independent selling platform (e.g. MyPlatform, OtherPlatform).
    Generates a secure API key, stores only its SHA-256 hash, and returns the key once.
    """
    clean_slug = body.slug.strip().lower()
    existing = await Platform.find_one(Platform.slug == clean_slug)
    if existing:
        raise HTTPException(status_code=400, detail=f"Platform with slug '{clean_slug}' already exists")

    raw_api_key = generate_platform_api_key()
    hashed_key = hash_api_key(raw_api_key)

    platform = Platform(
        name=body.name.strip(),
        slug=clean_slug,
        description=body.description,
        contact_email=body.contact_email,
        commission_rate=round(body.commission_rate, 4),
        api_key_hash=hashed_key,
        is_active=True,
    )
    await platform.insert()
    await log_action(str(admin.id), "create_platform", "platform", str(platform.id), request)

    res = platform.model_dump(by_alias=True)
    res.pop("api_key_hash", None)
    res["api_key"] = raw_api_key  # Provided once on creation
    return res


@router.get("/platforms", summary="List all selling platforms")
async def list_platforms(
    is_active: Optional[bool] = None,
    admin: User = Depends(get_admin_or_owner_user),
):
    query: Dict[str, Any] = {}
    if is_active is not None:
        query["is_active"] = is_active

    platforms = await Platform.find(query).sort("name").to_list()
    result = []
    for p in platforms:
        d = p.model_dump(by_alias=True)
        d.pop("api_key_hash", None)
        result.append(d)
    return {"data": result}


# ── Platform Partner Self-Service Reporting (Scoped strictly to own sales) ────

@router.get("/platforms/my-sales", summary="Platform partner view of own sales & allocations")
async def get_my_platform_sales(
    platform: Platform = Depends(get_authenticated_platform),
):
    """
    Platform self-service dashboard.
    Platform A can view ONLY Platform A's allocations and sales.
    Zero visibility into Platform B or other sellers.
    """
    if not platform:
        raise HTTPException(status_code=401, detail="Platform authentication required (X-API-Key header)")

    allocations = await TicketAllocation.find(TicketAllocation.platform_id == str(platform.id)).to_list()
    event_ids = list({a.event_id for a in allocations})
    events = await Event.find({"_id": {"$in": [PydanticObjectId(eid) for eid in event_ids]}}).to_list() if event_ids else []
    event_map = {str(e.id): e for e in events}

    all_tickets = await Ticket.find(
        Ticket.platform_id == str(platform.id),
        {"status": {"$in": [TicketStatus.active.value, TicketStatus.used.value]}},
    ).to_list()

    allocations_detail = []
    for alloc in allocations:
        ev = event_map.get(alloc.event_id)
        alloc_tickets = [t for t in all_tickets if t.allocation_id == str(alloc.id)]
        gross = sum(t.total_price for t in alloc_tickets)
        comm = round(gross * platform.commission_rate, 2)
        payout = round(gross - comm, 2)

        allocations_detail.append({
            "allocation_id": str(alloc.id),
            "event_id": alloc.event_id,
            "event_title": ev.title if ev else "Event",
            "category_name": alloc.category_name,
            "allocated_quantity": alloc.allocated_quantity,
            "sold_quantity": alloc.sold_quantity,
            "remaining_quantity": alloc.remaining_quantity,
            "status": alloc.status,
            "gross_sales": round(gross, 2),
            "earned_commission": comm,
            "payable_to_organizer": payout,
        })

    total_gross = sum(t.total_price for t in all_tickets)
    total_commission = round(total_gross * platform.commission_rate, 2)

    return {
        "platform_id": str(platform.id),
        "platform_name": platform.name,
        "commission_rate": platform.commission_rate,
        "total_tickets_sold": sum(t.quantity for t in all_tickets),
        "total_gross_sales": round(total_gross, 2),
        "total_commission_earned": total_commission,
        "allocations": allocations_detail,
    }


@router.get("/platforms/{platform_id}", summary="Get platform details")
async def get_platform(
    platform_id: str,
    admin: User = Depends(get_admin_or_owner_user),
):
    platform = await Platform.get(platform_id)
    if not platform:
        raise HTTPException(status_code=404, detail="Platform not found")
    d = platform.model_dump(by_alias=True)
    d.pop("api_key_hash", None)
    return d


@router.patch("/platforms/{platform_id}", summary="Update platform details")
async def update_platform(
    platform_id: str,
    body: PlatformUpdate,
    request: Request,
    admin: User = Depends(get_admin_user),
):
    platform = await Platform.get(platform_id)
    if not platform:
        raise HTTPException(status_code=404, detail="Platform not found")

    updates = body.model_dump(exclude_unset=True)
    for k, v in updates.items():
        if k == "commission_rate" and v is not None:
            setattr(platform, k, round(v, 4))
        else:
            setattr(platform, k, v)

    platform.updated_at = datetime.now(timezone.utc)
    await platform.save()
    await log_action(str(admin.id), "update_platform", "platform", platform_id, request, updates)

    d = platform.model_dump(by_alias=True)
    d.pop("api_key_hash", None)
    return d


@router.post("/platforms/{platform_id}/regenerate-key", summary="Regenerate platform API key")
async def regenerate_platform_api_key(
    platform_id: str,
    request: Request,
    admin: User = Depends(get_admin_user),
):
    platform = await Platform.get(platform_id)
    if not platform:
        raise HTTPException(status_code=404, detail="Platform not found")

    raw_api_key = generate_platform_api_key()
    platform.api_key_hash = hash_api_key(raw_api_key)
    platform.updated_at = datetime.now(timezone.utc)
    await platform.save()
    await log_action(str(admin.id), "regenerate_platform_key", "platform", platform_id, request)

    return {
        "message": "Platform API key regenerated successfully",
        "platform_id": platform_id,
        "api_key": raw_api_key,
    }


# ── Ticket Allocation Management Endpoints (Admin) ───────────────────────────

@router.post("/allocations", status_code=201, summary="Create ticket allocation")
async def create_allocation(
    body: AllocationCreate,
    request: Request,
    admin: User = Depends(get_admin_user),
):
    """
    Allocate a specific number of tickets in a category to a platform.
    
    Validations:
    1. Event exists and is active.
    2. Category exists in Event.
    3. Platform exists and is active.
    4. No duplicate allocation for (event, category, platform).
    5. Total allocated across platforms does NOT exceed category total_quantity.
    """
    event = await Event.get(body.event_id)
    if not event or not event.is_active:
        raise HTTPException(status_code=404, detail="Event not found or inactive")

    category = next((c for c in event.ticket_categories if c["name"] == body.category_name), None)
    if not category:
        raise HTTPException(status_code=404, detail=f"Ticket category '{body.category_name}' not found on event")

    platform = await Platform.get(body.platform_id)
    if not platform or not platform.is_active:
        raise HTTPException(status_code=404, detail="Selling platform not found or inactive")

    # Check for existing allocation
    existing = await TicketAllocation.find_one(
        TicketAllocation.event_id == body.event_id,
        TicketAllocation.category_name == body.category_name,
        TicketAllocation.platform_id == body.platform_id,
    )
    if existing:
        raise HTTPException(
            status_code=400,
            detail=f"Allocation already exists for platform '{platform.name}' in category '{body.category_name}'",
        )

    # Validate global capacity constraint (Requirement #7)
    existing_allocations = await TicketAllocation.find(
        TicketAllocation.event_id == body.event_id,
        TicketAllocation.category_name == body.category_name,
    ).to_list()
    current_allocated_total = sum(a.allocated_quantity for a in existing_allocations)
    max_capacity = category["total_quantity"]

    if current_allocated_total + body.allocated_quantity > max_capacity:
        remaining_unallocated = max_capacity - current_allocated_total
        raise HTTPException(
            status_code=400,
            detail=(
                f"Cannot allocate {body.allocated_quantity} tickets. "
                f"Category '{body.category_name}' total capacity is {max_capacity}. "
                f"Already allocated: {current_allocated_total}. "
                f"Remaining unallocated capacity: {remaining_unallocated}."
            ),
        )

    allocation = TicketAllocation(
        event_id=body.event_id,
        category_name=body.category_name,
        platform_id=body.platform_id,
        allocated_quantity=body.allocated_quantity,
        sold_quantity=0,
        remaining_quantity=body.allocated_quantity,
        status=AllocationStatus.active,
    )
    await allocation.insert()
    await log_action(str(admin.id), "create_allocation", "allocation", str(allocation.id), request)

    return {
        **allocation.model_dump(by_alias=True),
        "platform_name": platform.name,
        "platform_slug": platform.slug,
    }


@router.get("/allocations", summary="List ticket allocations")
async def list_allocations(
    event_id: Optional[str] = None,
    platform_id: Optional[str] = None,
    category_name: Optional[str] = None,
    admin: User = Depends(get_admin_or_owner_user),
):
    query: Dict[str, Any] = {}
    if event_id:
        query["event_id"] = event_id
    if platform_id:
        query["platform_id"] = platform_id
    if category_name:
        query["category_name"] = category_name

    allocations = await TicketAllocation.find(query).sort("category_name").to_list()

    platform_ids = {a.platform_id for a in allocations}
    platforms = await Platform.find({"_id": {"$in": [PydanticObjectId(pid) for pid in platform_ids]}}).to_list() if platform_ids else []
    platform_map = {str(p.id): p for p in platforms}

    enriched = []
    for a in allocations:
        d = a.model_dump(by_alias=True)
        plat = platform_map.get(a.platform_id)
        d["platform_name"] = plat.name if plat else "Unknown"
        d["platform_slug"] = plat.slug if plat else "unknown"
        d["commission_rate"] = plat.commission_rate if plat else 0.0
        enriched.append(d)

    return {"data": enriched}


@router.patch("/allocations/{allocation_id}", summary="Update allocation capacity or status")
async def update_allocation(
    allocation_id: str,
    body: AllocationUpdate,
    request: Request,
    admin: User = Depends(get_admin_user),
):
    allocation = await TicketAllocation.get(allocation_id)
    if not allocation:
        raise HTTPException(status_code=404, detail="Allocation not found")

    event = await Event.get(allocation.event_id)
    category = next((c for c in event.ticket_categories if c["name"] == allocation.category_name), None) if event else None

    if body.allocated_quantity is not None:
        # Cannot reduce below tickets already sold
        if body.allocated_quantity < allocation.sold_quantity:
            raise HTTPException(
                status_code=400,
                detail=f"Cannot reduce allocation to {body.allocated_quantity}; {allocation.sold_quantity} tickets have already been sold",
            )

        # Check total capacity against category
        if category:
            other_allocations = await TicketAllocation.find(
                TicketAllocation.event_id == allocation.event_id,
                TicketAllocation.category_name == allocation.category_name,
                TicketAllocation.id != PydanticObjectId(allocation_id),
            ).to_list()
            other_total = sum(a.allocated_quantity for a in other_allocations)
            if other_total + body.allocated_quantity > category["total_quantity"]:
                max_allowed = category["total_quantity"] - other_total
                raise HTTPException(
                    status_code=400,
                    detail=f"New allocation of {body.allocated_quantity} exceeds category total capacity. Max allowed: {max_allowed}",
                )

        allocation.allocated_quantity = body.allocated_quantity
        allocation.remaining_quantity = body.allocated_quantity - allocation.sold_quantity

    if body.status is not None:
        allocation.status = body.status

    allocation.updated_at = datetime.now(timezone.utc)
    await allocation.save()
    await log_action(str(admin.id), "update_allocation", "allocation", allocation_id, request)

    return allocation.model_dump(by_alias=True)


@router.delete("/allocations/{allocation_id}", summary="Delete allocation")
async def delete_allocation(
    allocation_id: str,
    request: Request,
    admin: User = Depends(get_admin_user),
):
    allocation = await TicketAllocation.get(allocation_id)
    if not allocation:
        raise HTTPException(status_code=404, detail="Allocation not found")

    if allocation.sold_quantity > 0:
        raise HTTPException(
            status_code=400,
            detail=f"Cannot delete allocation: {allocation.sold_quantity} tickets have already been sold from it",
        )

    await allocation.delete()
    await log_action(str(admin.id), "delete_allocation", "allocation", allocation_id, request)
    return {"message": "Allocation deleted successfully"}


@router.post("/allocations/auto-sync-all", summary="Automatically input / sync allocations from event categories")
async def auto_sync_allocations(
    body: Optional[AutoSyncRequest] = None,
    admin: User = Depends(get_admin_or_owner_user),
):
    """
    Automatically input / synchronize ticket quotas for Tarahara Utsav
    from event categories for all events (or a specific event if event_id is supplied).
    """
    query = {"is_active": True}
    if body and body.event_id:
        try:
            query["_id"] = PydanticObjectId(body.event_id)
        except Exception:
            raise HTTPException(status_code=400, detail="Invalid event ID")

    events = await Event.find(query).to_list()
    total_synced = 0
    for evt in events:
        synced_allocs = await sync_event_allocations(evt)
        total_synced += len(synced_allocs)

    return {
        "success": True,
        "message": f"Successfully synchronized {total_synced} quota allocations across {len(events)} events",
        "synced_count": total_synced,
        "events_count": len(events),
    }


@router.post("/allocations/organizer-quota", summary="Update or input quota allocated by organizer")
async def update_organizer_quota(
    body: OrganizerQuotaUpdate,
    request: Request,
    admin: User = Depends(get_admin_or_owner_user),
):
    """
    Directly update the quota received from an event organizer for a specific category.
    Updates both the Event category totals and the platform TicketAllocation in lockstep.
    """
    event = await Event.get(body.event_id)
    if not event:
        raise HTTPException(status_code=404, detail="Event not found")

    cat_idx = None
    for idx, cat in enumerate(event.ticket_categories):
        if cat.get("name") == body.category_name:
            cat_idx = idx
            break

    if cat_idx is None:
        raise HTTPException(status_code=404, detail=f"Category '{body.category_name}' not found on event")

    current_cat = event.ticket_categories[cat_idx]
    old_total = int(current_cat.get("total_quantity", 0))
    old_avail = int(current_cat.get("available_quantity", old_total))
    sold = max(0, old_total - old_avail)

    if body.quota_allocated < sold:
        raise HTTPException(
            status_code=400,
            detail=f"Cannot reduce quota below already sold tickets ({sold} tickets sold)",
        )

    new_avail = body.quota_allocated - sold
    event.ticket_categories[cat_idx]["total_quantity"] = body.quota_allocated
    event.ticket_categories[cat_idx]["available_quantity"] = new_avail
    event.updated_at = datetime.now(timezone.utc)
    await event.save()

    # Sync allocation
    platform = await get_or_create_default_platform()
    alloc = await TicketAllocation.find_one(
        TicketAllocation.event_id == body.event_id,
        TicketAllocation.category_name == body.category_name,
        TicketAllocation.platform_id == str(platform.id),
    )
    if not alloc:
        alloc = TicketAllocation(
            event_id=body.event_id,
            category_name=body.category_name,
            platform_id=str(platform.id),
            allocated_quantity=body.quota_allocated,
            sold_quantity=sold,
            remaining_quantity=new_avail,
            status=AllocationStatus.active if new_avail > 0 else AllocationStatus.depleted,
        )
        await alloc.insert()
    else:
        alloc.allocated_quantity = body.quota_allocated
        alloc.sold_quantity = sold
        alloc.remaining_quantity = new_avail
        alloc.status = AllocationStatus.active if new_avail > 0 else AllocationStatus.depleted
        alloc.updated_at = datetime.now(timezone.utc)
        await alloc.save()

    await log_action(str(admin.id), "update_organizer_quota", "event", body.event_id, request, body.model_dump())

    return {
        "success": True,
        "message": f"Quota for '{body.category_name}' updated to {body.quota_allocated} tickets",
        "category_name": body.category_name,
        "allocated_quantity": body.quota_allocated,
        "remaining_quantity": new_avail,
        "sold_quantity": sold,
    }


# ── Organizer Reporting & Reconciliation Endpoints ────────────────────────────

@router.get("/admin/events/{event_id}/sales-by-platform", summary="Organizer Multi-Platform Sales Report")
async def event_sales_by_platform(
    event_id: str,
    admin: User = Depends(get_admin_or_owner_user),
):
    """
    Organizer report answering:
    - How many tickets were sold by each platform?
    - How much money did each platform generate?
    - What is the platform commission and net organizer payout?
    """
    event = await Event.get(event_id)
    if not event:
        raise HTTPException(status_code=404, detail="Event not found")

    allocations = await TicketAllocation.find(TicketAllocation.event_id == event_id).to_list()
    all_tickets = await Ticket.find(
        Ticket.event_id == event_id,
        {"status": {"$in": [TicketStatus.active.value, TicketStatus.used.value]}},
    ).to_list()

    platform_ids = {a.platform_id for a in allocations}.union({t.platform_id for t in all_tickets if t.platform_id})
    platforms = await Platform.find(
        {"_id": {"$in": [PydanticObjectId(pid) for pid in platform_ids if pid and pid != "organizer"]}}
    ).to_list() if platform_ids else []
    platform_map = {str(p.id): p for p in platforms}

    # Group sold tickets by platform
    tickets_by_platform: Dict[str, List[Ticket]] = {}
    for t in all_tickets:
        key = t.platform_id or "organizer"
        tickets_by_platform.setdefault(key, []).append(t)

    # Categories breakdown
    categories_summary = []
    for cat in event.ticket_categories:
        cat_name = cat["name"]
        cat_total = cat["total_quantity"]
        cat_sold = sum(t.quantity for t in all_tickets if t.category_name == cat_name)
        categories_summary.append({
            "category_name": cat_name,
            "unit_price": cat["price"],
            "total_capacity": cat_total,
            "sold_quantity": cat_sold,
            "remaining_quantity": max(0, cat_total - cat_sold),
        })

    # Platforms breakdown
    platforms_summary = []
    seen_platform_keys = set()

    for alloc in allocations:
        p_id = alloc.platform_id
        if p_id in seen_platform_keys:
            continue
        seen_platform_keys.add(p_id)

        plat = platform_map.get(p_id)
        plat_name = plat.name if plat else ("Tarahara Utsav (Distributor)" if p_id in ["organizer", "taraharautsav"] else "Platform")
        plat_slug = plat.slug if plat else p_id
        comm_rate = plat.commission_rate if plat else 0.0

        p_allocs = [a for a in allocations if a.platform_id == p_id]
        total_allocated = sum(a.allocated_quantity for a in p_allocs)

        plat_tickets = tickets_by_platform.get(p_id, [])
        total_sold = sum(t.quantity for t in plat_tickets)
        gross_rev = sum(t.total_price for t in plat_tickets)
        commission = round(gross_rev * comm_rate, 2)
        payout = round(gross_rev - commission, 2)

        platforms_summary.append({
            "platform_id": p_id,
            "platform_name": plat_name,
            "platform_slug": plat_slug,
            "commission_rate": comm_rate,
            "allocated_quantity": total_allocated,
            "sold_quantity": total_sold,
            "remaining_quantity": max(0, total_allocated - total_sold),
            "gross_revenue": round(gross_rev, 2),
            "commission_amount": commission,
            "organizer_payout": payout,
        })

    # Also capture tickets sold with no allocation (legacy or direct unallocated)
    for p_id, p_tickets in tickets_by_platform.items():
        if p_id not in seen_platform_keys:
            plat = platform_map.get(p_id)
            plat_name = plat.name if plat else ("Tarahara Utsav (Distributor)" if p_id in ["organizer", "taraharautsav"] else "Direct")
            plat_slug = plat.slug if plat else p_id
            comm_rate = plat.commission_rate if plat else 0.0

            total_sold = sum(t.quantity for t in p_tickets)
            gross_rev = sum(t.total_price for t in p_tickets)
            commission = round(gross_rev * comm_rate, 2)
            payout = round(gross_rev - commission, 2)

            platforms_summary.append({
                "platform_id": p_id,
                "platform_name": plat_name,
                "platform_slug": plat_slug,
                "commission_rate": comm_rate,
                "allocated_quantity": total_sold,  # Derived
                "sold_quantity": total_sold,
                "remaining_quantity": 0,
                "gross_revenue": round(gross_rev, 2),
                "commission_amount": commission,
                "organizer_payout": payout,
            })

    total_capacity = sum(c["total_quantity"] for c in event.ticket_categories)
    total_sold = sum(t.quantity for t in all_tickets)
    total_gross = sum(p["gross_revenue"] for p in platforms_summary)
    total_commission = sum(p["commission_amount"] for p in platforms_summary)
    total_payout = sum(p["organizer_payout"] for p in platforms_summary)

    return {
        "event_id": event_id,
        "event_title": event.title,
        "event_slug": event.slug,
        "organizer_name": event.organizer or "Primary Event Organizer",
        "total_capacity": total_capacity,
        "total_sold": total_sold,
        "total_remaining": max(0, total_capacity - total_sold),
        "total_gross_revenue": round(total_gross, 2),
        "total_platform_commission": round(total_commission, 2),
        "net_organizer_payout": round(total_payout, 2),
        "categories": categories_summary,
        "platforms": platforms_summary,
    }


class PlatformSettlementRequest(BaseModel):
    platform_id: str
    settlement_reference: Optional[str] = None
    note: Optional[str] = None


@router.post("/admin/events/{event_id}/settle-platform", summary="Disburse/Record platform payout settlement")
async def settle_platform_payout(
    event_id: str,
    body: PlatformSettlementRequest,
    request: Request,
    admin: User = Depends(get_admin_user),
):
    """
    Mark platform ticket sales for an event as settled / disbursed.
    Records settlement reference, timestamp, and updates Payment records atomically.
    """
    import secrets
    event = await Event.get(event_id)
    if not event:
        raise HTTPException(status_code=404, detail="Event not found")

    tickets = await Ticket.find(
        Ticket.event_id == event_id,
        Ticket.platform_id == body.platform_id,
        {"status": {"$in": [TicketStatus.active.value, TicketStatus.used.value]}},
    ).to_list()

    ticket_ids = [str(t.id) for t in tickets]
    if not ticket_ids:
        return {"message": "No active tickets found for this platform and event", "settled_count": 0, "settled_amount": 0.0}

    now = datetime.now(timezone.utc)
    ref = body.settlement_reference or f"SETTLE-{secrets.token_hex(4).upper()}"
    res = await Payment.get_motor_collection().update_many(
        {
            "reference_id": {"$in": ticket_ids},
            "reference_type": "ticket",
            "is_settled": False,
        },
        {
            "$set": {
                "is_settled": True,
                "settled_at": now,
                "settlement_reference": ref,
            }
        },
    )

    settled_payments = await Payment.find(
        {"reference_id": {"$in": ticket_ids}, "reference_type": "ticket", "is_settled": True}
    ).to_list()
    total_payout = sum(p.organizer_payout or 0.0 for p in settled_payments)

    await log_action(str(admin.id), "settle_platform_payout", "payment", event_id, request, {
        "platform_id": body.platform_id,
        "modified_count": res.modified_count,
        "total_payout": total_payout,
    })

    return {
        "message": f"Successfully settled {res.modified_count} payment(s)",
        "settled_count": res.modified_count,
        "total_payout_settled": round(total_payout, 2),
        "settlement_reference": ref,
        "settled_at": str(now),
    }
