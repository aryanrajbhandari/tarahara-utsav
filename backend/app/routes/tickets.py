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
from app.auth.dependencies import get_current_user, get_admin_user, get_admin_or_owner_user
from app.utils.helpers import log_action, send_ticket_confirmation
from app.config.settings import settings

router = APIRouter()

PENDING_TICKET_TTL_MINUTES = 30


# ── Stale Ticket Cleanup ──────────────────────────────────────────────────────

async def expire_stale_pending_tickets() -> int:
    """Cancel pending (unpaid) tickets older than TTL and restore event capacity."""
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
    return len(stale)


from pydantic import BaseModel, EmailStr, Field

# ── Schemas ───────────────────────────────────────────────────────────────────

class TicketPurchase(BaseModel):
    event_id: str
    category_name: str
    quantity: int = Field(..., ge=1, le=20, description="Ticket quantity must be between 1 and 20")
    attendee_name: str = Field(..., min_length=1, max_length=100, description="Attendee full name")
    attendee_email: EmailStr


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

    unit_price    = max(0.0, float(category.get("price", 0.0)))
    total_price   = round(unit_price * body.quantity, 2)
    ticket_number = f"SN-{secrets.token_hex(6).upper()}"

    # QR encodes direct mobile check-in URL for universal phone camera scanning
    qr_code = _make_qr(
        f"{settings.APP_URL}/tickets/checkin/{ticket_number}"
    )

    is_free = total_price <= 0
    ticket_status = TicketStatus.active if is_free else TicketStatus.pending_payment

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
    )
    await ticket.insert()

    # Record a payment entry (invoice) so the ticket can be settled
    # against a gateway (ConnectIPS/Khalti/eSewa) before it is considered paid.
    payment = Payment(
        user_id        = str(user.id),
        amount         = total_price,
        currency       = "NPR",
        status         = PaymentStatus.completed if is_free else PaymentStatus.pending,
        reference_id   = str(ticket.id),
        reference_type = "ticket",
    )
    await payment.insert()
    ticket.payment_id = str(payment.id)
    await ticket.save()

    # Decrement available quantity atomically
    result = await Event.get_motor_collection().find_one_and_update(
        {
            "_id": event.id,
            "ticket_categories.name": body.category_name,
            "ticket_categories.available_quantity": {"$gte": body.quantity},
        },
        {"$inc": {"ticket_categories.$.available_quantity": -body.quantity}},
    )
    if not result:
        # Rollback: delete the ticket and payment we just created
        await ticket.delete()
        await payment.delete()
        raise HTTPException(400, "Tickets sold out while processing your request")

    await log_action(str(user.id), "purchase_ticket", "ticket", str(ticket.id), request)
    
    # Only send confirmation email immediately if ticket is free; paid tickets receive email upon payment fulfillment
    if is_free:
        await send_ticket_confirmation(body.attendee_email, body.attendee_name, ticket.model_dump())

    return {
        **ticket.model_dump(by_alias=True),
        "event_title": event.title,
        "event_date":  str(event.start_datetime),
        "venue":       event.venue,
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

    await log_action(str(user.id), "cancel_ticket", "ticket", ticket_id, request)
    return {"message": "Ticket cancelled", "ticket_id": ticket_id}


# ── Gate Check-in & QR Verification ──────────────────────────────────────────
@router.get("/checkin-info/{ticket_number}", summary="Get ticket verification details for door scanning")
async def get_ticket_checkin_info(ticket_number: str):
    ticket = await Ticket.find_one(Ticket.ticket_number == ticket_number)
    if not ticket:
        raise HTTPException(status_code=404, detail="Invalid ticket: Not found in database")
    
    event = await Event.get(ticket.event_id)
    return {
        "ticket_number": ticket.ticket_number,
        "attendee_name": ticket.attendee_name,
        "attendee_email": ticket.attendee_email,
        "category_name": ticket.category_name,
        "quantity": ticket.quantity,
        "total_price": ticket.total_price,
        "status": ticket.status,
        "used_at": str(ticket.used_at) if ticket.used_at else None,
        "event_title": event.title if event else "Special Event",
        "venue": event.venue if event else "Main Venue",
        "event_date": str(event.start_datetime) if event else None,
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
    return {
        "success": True,
        "message": f"Successfully admitted {ticket.attendee_name}",
        "ticket_number": ticket_number,
        "attendee_name": ticket.attendee_name,
        "category_name": ticket.category_name,
        "quantity": ticket.quantity,
        "admitted_at": str(ticket.used_at),
        "event_title": event.title if event else "Special Event",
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
    return {
        "valid":         True,
        "ticket_number": ticket_number,
        "attendee":      ticket.attendee_name,
        "email":         ticket.attendee_email,
        "category":      ticket.category_name,
        "quantity":      ticket.quantity,
        "event":         event.title if event else None,
        "validated_at":  str(ticket.used_at),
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
