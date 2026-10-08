from fastapi import APIRouter, HTTPException, Depends, Response
from fastapi import Request
from pydantic import BaseModel, EmailStr
from typing import Optional
from datetime import datetime, timezone, timedelta
import qrcode
import io
import base64
import secrets

from app.models.event import Ticket, Event, TicketStatus
from app.models.user import UserRole
from app.models.payment import Payment, PaymentStatus
from app.models.ticket_allocation import (
    Platform,
    TicketAllocation,
    AllocationStatus,
    ORGANIZER_PLATFORM_SLUG,
    hash_api_key,
)
from beanie import PydanticObjectId
from app.auth.dependencies import get_current_user, get_admin_user, get_admin_or_owner_user
from app.utils.helpers import log_action, send_ticket_confirmation
from app.config.settings import settings

router = APIRouter()

PENDING_TICKET_TTL_MINUTES = 30


# ── Stale Ticket Cleanup ──────────────────────────────────────────────────────

async def expire_stale_pending_tickets() -> int:
    """Cancel pending (unpaid) tickets older than TTL and restore event and allocation capacity."""
    cutoff = datetime.now(timezone.utc) - timedelta(minutes=PENDING_TICKET_TTL_MINUTES)
    stale = await Ticket.find(
        Ticket.status == TicketStatus.pending_payment,
        Ticket.created_at < cutoff,
    ).to_list()
    for t in stale:
        t.status = TicketStatus.cancelled
        await t.save()
        event = await Event.get(t.event_id)
        if event:
            await Event.get_motor_collection().find_one_and_update(
                {"_id": event.id, "ticket_categories.name": t.category_name},
                {"$inc": {"ticket_categories.$.available_quantity": t.quantity}},
            )
        if t.allocation_id:
            try:
                await TicketAllocation.get_motor_collection().find_one_and_update(
                    {"_id": PydanticObjectId(t.allocation_id)},
                    {"$inc": {"remaining_quantity": t.quantity, "sold_quantity": -t.quantity}},
                )
            except Exception:
                pass
    return len(stale)


from pydantic import BaseModel, EmailStr, Field

# ── Schemas ───────────────────────────────────────────────────────────────────

class TicketPurchase(BaseModel):
    event_id: str
    category_name: str
    quantity: int = Field(..., ge=1, le=20, description="Ticket quantity must be between 1 and 20")
    attendee_name: str = Field(..., min_length=1, max_length=100, description="Attendee full name")
    attendee_email: EmailStr
    platform_id: Optional[str] = None
    allocation_id: Optional[str] = None


# ── Helpers ───────────────────────────────────────────────────────────────────

def _make_qr(data: str) -> str:
    """Generate a base64-encoded PNG QR code."""
    qr = qrcode.QRCode(version=1, box_size=10, border=4)
    qr.add_data(data)
    qr.make(fit=True)
    img = qr.make_image(fill_color="black", back_color="white")
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    buf.seek(0)
    return "data:image/png;base64," + base64.b64encode(buf.read()).decode()


# ── Endpoints ─────────────────────────────────────────────────────────────────

@router.post("", status_code=201, summary="Purchase ticket(s) for an event")
async def purchase_ticket(body: TicketPurchase, request: Request, user=Depends(get_current_user)):
    if body.quantity < 1 or body.quantity > 20:
        raise HTTPException(400, "Ticket quantity must be between 1 and 20")
    
    clean_name = body.attendee_name.strip()
    if not clean_name:
        raise HTTPException(400, "Attendee name cannot be blank")

    event = await Event.get(body.event_id)
    if not event or not event.is_active:
        raise HTTPException(404, "Event not found or inactive")

    event_dt = event.start_datetime.replace(tzinfo=timezone.utc) if event.start_datetime.tzinfo is None else event.start_datetime
    if event_dt < datetime.now(timezone.utc):
        raise HTTPException(400, "Event has already started")

    # Find category
    category = next(
        (c for c in event.ticket_categories if c["name"] == body.category_name), None
    )
    if not category:
        raise HTTPException(404, f"Ticket category '{body.category_name}' not found")
    if category.get("available_quantity", 0) < body.quantity:
        raise HTTPException(400, "Not enough tickets available")

    # ── Platform & Allocation Resolution (Requirement #1, #2, #8) ────────────
    platform: Optional[Platform] = None
    allocation: Optional[TicketAllocation] = None

    # 1. Check Platform API Key in headers (external platform integration)
    api_key = request.headers.get("X-API-Key") or request.headers.get("X-Platform-Key")
    if api_key:
        platform = await Platform.find_one(
            Platform.api_key_hash == hash_api_key(api_key),
            Platform.is_active == True,
        )
        if not platform:
            raise HTTPException(status_code=401, detail="Invalid or deactivated Platform API Key")
    elif body.platform_id:
        if body.platform_id == ORGANIZER_PLATFORM_SLUG:
            platform = await Platform.find_one(Platform.slug == ORGANIZER_PLATFORM_SLUG)
        else:
            try:
                platform = await Platform.get(body.platform_id)
            except Exception:
                platform = None
        if not platform or not platform.is_active:
            raise HTTPException(status_code=404, detail="Specified selling platform not found or inactive")

    # 2. Resolve Allocation & Enforce Isolation
    if platform:
        # Platform isolation check: Platform can only sell from its own allocation
        alloc_query = {
            "event_id": body.event_id,
            "category_name": body.category_name,
            "platform_id": str(platform.id),
        }
        allocation = await TicketAllocation.find_one(alloc_query)
        if body.allocation_id:
            if not allocation or str(allocation.id) != body.allocation_id:
                raise HTTPException(
                    status_code=403,
                    detail="Requested allocation does not belong to the authorized platform",
                )
        if not allocation:
            raise HTTPException(
                status_code=400,
                detail=f"Platform '{platform.name}' has no active ticket allocation for category '{body.category_name}'",
            )
        if allocation.status != AllocationStatus.active:
            raise HTTPException(status_code=400, detail="This ticket allocation is currently paused or inactive")
        if allocation.remaining_quantity < body.quantity:
            raise HTTPException(status_code=400, detail="Platform allocation capacity exceeded; no tickets remaining in this quota")
    elif body.allocation_id:
        # Allocation ID provided directly
        allocation = await TicketAllocation.get(body.allocation_id)
        if not allocation:
            raise HTTPException(status_code=404, detail="Ticket allocation not found")
        if allocation.event_id != body.event_id or allocation.category_name != body.category_name:
            raise HTTPException(status_code=400, detail="Allocation does not match requested event or category")
        if allocation.status != AllocationStatus.active:
            raise HTTPException(status_code=400, detail="This ticket allocation is currently paused or inactive")
        if allocation.remaining_quantity < body.quantity:
            raise HTTPException(status_code=400, detail="Platform allocation capacity exceeded; no tickets remaining in this quota")
        platform = await Platform.get(allocation.platform_id)
    else:
        # Standard purchase on Tarahara Utsav storefront:
        # Resolve our distributor platform and its allocated quota
        platform = await Platform.find_one({"slug": {"$in": ["taraharautsav", ORGANIZER_PLATFORM_SLUG]}})
        if not platform:
            from app.routes.platforms import get_or_create_default_platform
            platform = await get_or_create_default_platform()

        allocation = await TicketAllocation.find_one(
            TicketAllocation.event_id == body.event_id,
            TicketAllocation.category_name == body.category_name,
            TicketAllocation.platform_id == str(platform.id),
            TicketAllocation.status == AllocationStatus.active,
        )
        if not allocation:
            # Auto-provision allocation directly from event category quota
            total_qty = int(category.get("total_quantity", 100))
            avail_qty = int(category.get("available_quantity", total_qty))
            allocation = TicketAllocation(
                event_id=body.event_id,
                category_name=body.category_name,
                platform_id=str(platform.id),
                allocated_quantity=total_qty,
                sold_quantity=max(0, total_qty - avail_qty),
                remaining_quantity=avail_qty,
                status=AllocationStatus.active if avail_qty > 0 else AllocationStatus.depleted,
            )
            await allocation.insert()

        if allocation.remaining_quantity < body.quantity:
            raise HTTPException(status_code=400, detail="Tarahara Utsav ticket allocation capacity exceeded; this quota is sold out")

    unit_price    = max(0.0, float(category.get("price", 0.0)))
    total_price   = round(unit_price * body.quantity, 2)
    ticket_number = f"SN-{secrets.token_hex(6).upper()}"

    # Calculate financial reconciliation figures (Requirement #5)
    comm_rate = platform.commission_rate if platform else 0.0
    commission_amount = round(total_price * comm_rate, 2)
    organizer_payout = round(total_price - commission_amount, 2)

    # ── Atomic Capacity Updates (Requirement #6) ─────────────────────────────
    # 1. If allocation exists, atomically decrement allocation remaining quota
    if allocation:
        alloc_res = await TicketAllocation.get_motor_collection().find_one_and_update(
            {
                "_id": PydanticObjectId(allocation.id),
                "status": AllocationStatus.active.value,
                "remaining_quantity": {"$gte": body.quantity},
            },
            {
                "$inc": {
                    "remaining_quantity": -body.quantity,
                    "sold_quantity": body.quantity,
                }
            },
            return_document=True,
        )
        if not alloc_res:
            raise HTTPException(status_code=400, detail="Platform allocation sold out while processing your request")

    # 2. Atomically decrement global event category quantity
    event_res = await Event.get_motor_collection().find_one_and_update(
        {
            "_id": event.id,
            "ticket_categories.name": body.category_name,
            "ticket_categories.available_quantity": {"$gte": body.quantity},
        },
        {"$inc": {"ticket_categories.$.available_quantity": -body.quantity}},
    )
    if not event_res:
        # Rollback allocation decrement if global decrement failed
        if allocation:
            await TicketAllocation.get_motor_collection().update_one(
                {"_id": PydanticObjectId(allocation.id)},
                {"$inc": {"remaining_quantity": body.quantity, "sold_quantity": -body.quantity}},
            )
        raise HTTPException(400, "Event tickets sold out while processing your request")

    # QR encodes direct mobile check-in URL for universal phone camera scanning
    qr_code = _make_qr(
        f"{settings.APP_URL}/tickets/checkin/{ticket_number}"
    )

    is_free = total_price <= 0
    ticket_status = TicketStatus.active if is_free else TicketStatus.pending_payment

    platform_ref = str(platform.id) if platform else None
    allocation_ref = str(allocation.id) if allocation else None

    ticket = Ticket(
        event_id       = body.event_id,
        user_id        = str(user.id),
        category_name  = body.category_name,
        quantity       = body.quantity,
        unit_price     = unit_price,
        total_price    = total_price,
        qr_code        = qr_code,
        ticket_number  = ticket_number,
        status         = ticket_status,
        attendee_name  = clean_name,
        attendee_email = body.attendee_email,
        platform_id    = platform_ref,
        allocation_id  = allocation_ref,
    )
    await ticket.insert()

    # Record a payment entry with platform & commission reconciliation
    payment = Payment(
        user_id           = str(user.id),
        amount            = total_price,
        currency          = "NPR",
        status            = PaymentStatus.completed if is_free else PaymentStatus.pending,
        reference_id      = str(ticket.id),
        reference_type    = "ticket",
        platform_id       = platform_ref,
        commission_amount = commission_amount,
        organizer_payout  = organizer_payout,
    )
    await payment.insert()
    ticket.payment_id = str(payment.id)
    await ticket.save()

    await log_action(str(user.id), "purchase_ticket", "ticket", str(ticket.id), request)
    
    # Only send confirmation email immediately if ticket is free; paid tickets receive email upon payment fulfillment
    if is_free:
        await send_ticket_confirmation(body.attendee_email, body.attendee_name, ticket.model_dump())

    return {
        **ticket.model_dump(by_alias=True),
        "event_title": event.title,
        "event_date":  str(event.start_datetime),
        "venue":       event.venue,
        "platform_id": platform_ref,
        "allocation_id": allocation_ref,
        "commission_amount": commission_amount,
        "organizer_payout": organizer_payout,
    }


@router.get("/my", summary="All tickets for the current user")
async def my_tickets(user=Depends(get_current_user)):
    tickets = (
        await Ticket.find(Ticket.user_id == str(user.id))
        .sort([("created_at", -1)])
        .to_list()
    )
    result = []
    for t in tickets:
        d = t.model_dump(by_alias=True)
        event = await Event.get(t.event_id)
        d["event_title"] = event.title if event else None
        d["event_date"]  = str(event.start_datetime) if event else None
        d["venue"]       = event.venue if event else None
        result.append(d)
    return {"data": result}


@router.get("/{ticket_id}", summary="Get a single ticket by ID")
async def get_ticket(ticket_id: str, user=Depends(get_current_user)):
    ticket = await Ticket.get(ticket_id)
    if not ticket:
        raise HTTPException(404, "Ticket not found")
    if str(ticket.user_id) != str(user.id) and user.role != UserRole.admin:
        raise HTTPException(403, "Access denied")
    return ticket.model_dump(by_alias=True)


@router.get("/{ticket_id}/qr", summary="Return raw QR code PNG for a ticket")
async def get_ticket_qr(ticket_id: str, user=Depends(get_current_user)):
    ticket = await Ticket.get(ticket_id)
    if not ticket:
        raise HTTPException(404, "Ticket not found")
    if str(ticket.user_id) != str(user.id) and user.role != UserRole.admin:
        raise HTTPException(403, "Access denied")

    # Strip data-URL prefix if present
    qr_data = ticket.qr_code
    if qr_data.startswith("data:image/png;base64,"):
        qr_data = qr_data.split(",", 1)[1]

    png_bytes = base64.b64decode(qr_data)
    return Response(content=png_bytes, media_type="image/png")


@router.patch("/{ticket_id}/cancel", summary="Cancel a ticket")
async def cancel_ticket(ticket_id: str, request: Request, user=Depends(get_current_user)):
    ticket = await Ticket.get(ticket_id)
    if not ticket:
        raise HTTPException(404, "Ticket not found")
    if str(ticket.user_id) != str(user.id) and user.role != UserRole.admin:
        raise HTTPException(403, "Access denied")
    if ticket.status == TicketStatus.used:
        raise HTTPException(400, "Cannot cancel a used ticket")
    if ticket.status == TicketStatus.cancelled:
        raise HTTPException(400, "Ticket is already cancelled")

    ticket.status = TicketStatus.cancelled
    await ticket.save()

    # Restore available quantity atomically
    event = await Event.get(ticket.event_id)
    if event:
        await Event.get_motor_collection().find_one_and_update(
            {"_id": event.id, "ticket_categories.name": ticket.category_name},
            {"$inc": {"ticket_categories.$.available_quantity": ticket.quantity}},
        )
    if ticket.allocation_id:
        try:
            await TicketAllocation.get_motor_collection().find_one_and_update(
                {"_id": PydanticObjectId(ticket.allocation_id)},
                {"$inc": {"remaining_quantity": ticket.quantity, "sold_quantity": -ticket.quantity}},
            )
        except Exception:
            pass

    await log_action(str(user.id), "cancel_ticket", "ticket", ticket_id, request)
    return {"message": "Ticket cancelled", "ticket_id": ticket_id}


# ── Gate Check-in & QR Verification ──────────────────────────────────────────
@router.get("/checkin-info/{ticket_number}", summary="Get ticket verification details for door scanning")
async def get_ticket_checkin_info(ticket_number: str):
    ticket = await Ticket.find_one(Ticket.ticket_number == ticket_number)
    if not ticket:
        raise HTTPException(status_code=404, detail="Invalid ticket: Not found in database")
    
    event = await Event.get(ticket.event_id)
    platform = None
    if ticket.platform_id and ticket.platform_id != ORGANIZER_PLATFORM_SLUG:
        try:
            platform = await Platform.get(ticket.platform_id)
        except Exception:
            platform = None

    platform_name = platform.name if platform else ("Tarahara Utsav" if ticket.platform_id in [ORGANIZER_PLATFORM_SLUG, "taraharautsav"] else "Tarahara Utsav")

    return {
        "ticket_number": ticket.ticket_number,
        "attendee_name": ticket.attendee_name,
        "attendee_email": ticket.attendee_email,
        "category_name": ticket.category_name,
        "quantity": ticket.quantity,
        "total_price": ticket.total_price,
        "status": ticket.status,
        "used_at": str(ticket.used_at) if ticket.used_at else None,
        "event_id": ticket.event_id,
        "event_title": event.title if event else "Special Event",
        "venue": event.venue if event else "Main Venue",
        "event_date": str(event.start_datetime) if event else None,
        "platform_id": ticket.platform_id,
        "platform_name": platform_name,
        "allocation_id": ticket.allocation_id,
    }


@router.post("/checkin-admit/{ticket_number}", summary="Admit attendee and mark ticket as used")
async def admit_ticket(ticket_number: str, request: Request, admin=Depends(get_admin_or_owner_user)):
    ticket = await Ticket.find_one(Ticket.ticket_number == ticket_number)
    if not ticket:
        raise HTTPException(status_code=404, detail="Ticket not found")
    if ticket.status == TicketStatus.pending_payment:
        raise HTTPException(status_code=400, detail="Cannot admit: Ticket payment is pending. Please complete payment before entry.")
    if ticket.status == TicketStatus.cancelled:
        raise HTTPException(status_code=400, detail="Cannot admit: Ticket was cancelled or refunded")
    if ticket.status == TicketStatus.used:
        raise HTTPException(status_code=400, detail=f"Already used at {ticket.used_at.strftime('%I:%M %p') if ticket.used_at else 'earlier'}")

    ticket.status = TicketStatus.used
    ticket.used_at = datetime.now(timezone.utc)
    await ticket.save()
    await log_action(str(admin.id), "admit_ticket", "ticket", str(ticket.id), request)

    event = await Event.get(ticket.event_id)
    platform = None
    if ticket.platform_id and ticket.platform_id != ORGANIZER_PLATFORM_SLUG:
        try:
            platform = await Platform.get(ticket.platform_id)
        except Exception:
            platform = None
    platform_name = platform.name if platform else ("Tarahara Utsav" if ticket.platform_id in [ORGANIZER_PLATFORM_SLUG, "taraharautsav"] else "Tarahara Utsav")

    return {
        "success": True,
        "message": f"Successfully admitted {ticket.attendee_name}",
        "ticket_number": ticket_number,
        "attendee_name": ticket.attendee_name,
        "category_name": ticket.category_name,
        "quantity": ticket.quantity,
        "admitted_at": str(ticket.used_at),
        "event_title": event.title if event else "Special Event",
        "platform_name": platform_name,
    }


# ── Admin: validate at door ───────────────────────────────────────────────────

@router.get(
    "/validate/{ticket_number}",
    summary="Scan and validate a QR ticket at the event door",
    dependencies=[Depends(get_admin_user)],
)
async def validate_ticket(ticket_number: str, request: Request, admin=Depends(get_admin_user)):
    ticket = await Ticket.find_one(Ticket.ticket_number == ticket_number)
    if not ticket:
        return {"valid": False, "reason": "Ticket not found"}
    if ticket.status == TicketStatus.pending_payment:
        return {"valid": False, "reason": "Payment pending / unpaid"}
    if ticket.status == TicketStatus.cancelled:
        return {"valid": False, "reason": "Ticket was cancelled"}
    if ticket.status == TicketStatus.used:
        return {"valid": False, "reason": "Ticket already used", "used_at": str(ticket.used_at)}

    ticket.status  = TicketStatus.used
    ticket.used_at = datetime.now(timezone.utc)
    await ticket.save()
    await log_action(str(admin.id), "validate_ticket", "ticket", str(ticket.id), request)

    event = await Event.get(ticket.event_id)
    platform = None
    if ticket.platform_id and ticket.platform_id != ORGANIZER_PLATFORM_SLUG:
        try:
            platform = await Platform.get(ticket.platform_id)
        except Exception:
            platform = None
    platform_name = platform.name if platform else ("Tarahara Utsav" if ticket.platform_id in [ORGANIZER_PLATFORM_SLUG, "taraharautsav"] else "Tarahara Utsav")

    return {
        "valid":         True,
        "ticket_number": ticket_number,
        "attendee":      ticket.attendee_name,
        "email":         ticket.attendee_email,
        "category":      ticket.category_name,
        "quantity":      ticket.quantity,
        "event":         event.title if event else None,
        "validated_at":  str(ticket.used_at),
        "platform_name": platform_name,
    }


# ── Admin: all tickets ────────────────────────────────────────────────────────

@router.get("", summary="List all tickets (admin)", dependencies=[Depends(get_admin_user)])
async def all_tickets(
    event_id: Optional[str]   = None,
    status: Optional[str]     = None,
    page: int = 1,
    limit: int = 50,
):
    query: dict = {}
    if event_id: query["event_id"] = event_id
    if status:   query["status"]   = status

    tickets = (
        await Ticket.find(query)
        .sort([("created_at", -1)])
        .skip((page - 1) * limit)
        .limit(limit)
        .to_list()
    )
    total = await Ticket.find(query).count()
    return {"data": [t.model_dump(by_alias=True) for t in tickets], "total": total}
