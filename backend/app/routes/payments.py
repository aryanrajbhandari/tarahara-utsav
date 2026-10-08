from fastapi import APIRouter, HTTPException, Request, Depends
from pydantic import BaseModel
from typing import Optional
import logging
import httpx
from datetime import datetime, timezone, timedelta

from beanie import PydanticObjectId

from app.config.settings import settings
from app.models.payment import Payment, PaymentStatus, PaymentGateway
from app.models.booking import Booking, BookingStatus
from app.models.ecommerce import Order, OrderStatus
from app.models.event import Ticket, TicketStatus

from app.auth.dependencies import get_current_user, get_admin_user
from app.utils.connectips import generate_connectips_token, generate_connectips_validation_token
from app.utils.helpers import send_booking_confirmation, send_ticket_confirmation

router = APIRouter()


ALLOWED_REFERENCE_TYPES = {"booking", "order", "ticket"}


# ── Schemas ───────────────────────────────────────────────────────────────────


class ConnectIPSInitiateRequest(BaseModel):
    amount: float
    reference_id: str
    reference_type: str
    remarks: Optional[str] = "KrazyNepal Payment"
    particulars: Optional[str] = "KrazyNepal Order"


class ConnectIPSVerifyRequest(BaseModel):
    txn_id: str
    reference_id: Optional[str] = None
    reference_type: Optional[str] = None


# ── Internal validation ───────────────────────────────────────────────────────

async def _validate_reference(user, reference_id: str, reference_type: str, expected_amount: float):
    """Ensure the reference exists, belongs to the user, is payable and the
    amount matches what is stored server-side (prevents underpayment)."""
    if reference_type not in ALLOWED_REFERENCE_TYPES:
        raise HTTPException(status_code=400, detail=f"Invalid reference_type '{reference_type}'")

    if reference_type == "booking":
        ref = await Booking.get(reference_id)
        if not ref or str(ref.user_id) != str(user.id):
            raise HTTPException(status_code=404, detail="Booking not found")
        if ref.status != BookingStatus.pending:
            raise HTTPException(status_code=400, detail="Booking is not pending payment")
        expected = ref.total_price

    elif reference_type == "order":
        ref = await Order.get(reference_id)
        if not ref or str(ref.user_id) != str(user.id):
            raise HTTPException(status_code=404, detail="Order not found")
        if ref.status != OrderStatus.pending:
            raise HTTPException(status_code=400, detail="Order is not pending payment")
        expected = ref.total

    else:  # ticket
        ref = await Ticket.get(reference_id)
        if not ref or str(ref.user_id) != str(user.id):
            raise HTTPException(status_code=404, detail="Ticket not found")
        if ref.status not in (TicketStatus.pending_payment, TicketStatus.active):
            raise HTTPException(status_code=400, detail=f"Ticket status is '{ref.status}'")
        if ref.payment_id:
            paid = await Payment.get(ref.payment_id)
            if paid and paid.status == PaymentStatus.completed:
                raise HTTPException(status_code=400, detail="Ticket is already paid")
        expected = ref.total_price

    if abs(float(expected_amount) - float(expected)) > 0.01:
        raise HTTPException(
            status_code=400,
            detail=f"Amount mismatch: expected {expected}, got {expected_amount}",
        )

    return ref


async def _get_or_create_pending_payment(user, reference_id: str, reference_type: str, amount: float, currency: str):
    """Return the existing pending payment for a reference (tickets create one at
    purchase) or build a fresh one for bookings/orders."""
    existing = await Payment.find_one(
        Payment.reference_id == reference_id,
        Payment.reference_type == reference_type,
        Payment.status == PaymentStatus.pending,
    )
    if existing:
        existing.amount = amount
        existing.currency = currency
        return existing
    return Payment(
        user_id=str(user.id),
        amount=amount,
        currency=currency,
        status=PaymentStatus.pending,
        reference_id=reference_id,
        reference_type=reference_type,
    )


# ── ConnectIPS ────────────────────────────────────────────────────────────────

_connectips_logger = logging.getLogger("connectips")


@router.post("/connectips/initiate")
async def initiate_connectips(body: ConnectIPSInitiateRequest, user=Depends(get_current_user)):
    await _validate_reference(user, body.reference_id, body.reference_type, body.amount)

    payment = await _get_or_create_pending_payment(
        user, body.reference_id, body.reference_type, body.amount, "NPR"
    )
    if not payment.id:
        await payment.insert()

    # Build transaction parameters
    amt_paisa = str(int(round(body.amount * 100)))
    txn_date = datetime.now().strftime("%d-%m-%Y")
    txn_id = f"TXN-{int(datetime.now().timestamp())}-{str(payment.id)[-6:]}"
    remarks = body.remarks or "KrazyNepal Payment"
    particulars = body.particulars or "KrazyNepal Order"

    # Set all fields before single save
    payment.gateway = PaymentGateway.connectips
    payment.gateway_payment_id = txn_id
    await payment.save()

    try:
        token = generate_connectips_token(
            merchant_id=settings.CONNECTIPS_MERCHANT_ID,
            app_name=settings.CONNECTIPS_APP_NAME,
            txn_id=txn_id,
            txn_date=txn_date,
            txn_crncy="NPR",
            txn_amt=amt_paisa,
            reference_id=body.reference_id,
            remarks=remarks,
            particulars=particulars,
        )
    except Exception as e:
        _connectips_logger.error("Token generation failed: %s", e, exc_info=True)
        raise HTTPException(status_code=500, detail="Failed to generate payment token")

    return {
        "gateway_url": settings.CONNECTIPS_LOGIN_URL,
        "merchant_id": settings.CONNECTIPS_MERCHANT_ID,
        "app_id": settings.CONNECTIPS_USER_ID,
        "app_name": settings.CONNECTIPS_APP_NAME,
        "txn_id": txn_id,
        "txn_date": txn_date,
        "txn_crncy": "NPR",
        "txn_amt": amt_paisa,
        "reference_id": body.reference_id,
        "remarks": remarks,
        "particulars": particulars,
        "token": token,
        "payment_id": str(payment.id),
        "return_url": f"{settings.APP_URL}/checkout/callback",
        "ru": f"{settings.APP_URL}/checkout/callback",
    }


@router.post("/connectips/verify")
async def verify_connectips(body: ConnectIPSVerifyRequest, user=Depends(get_current_user)):
    # Look up the payment record by txn_id instead of trusting client-supplied amount
    payment = await Payment.find_one(Payment.gateway_payment_id == body.txn_id)
    if not payment or str(payment.user_id) != str(user.id):
        raise HTTPException(status_code=404, detail="Payment not found for this transaction")
    if payment.status == PaymentStatus.completed:
        return {"message": "Payment already verified", "payment_id": str(payment.id)}

    # Use the server-stored amount (not client-supplied) to prevent manipulation
    amt_paisa = int(round(payment.amount * 100))

    # Generate verification token
    try:
        token = generate_connectips_validation_token(
            merchant_id=settings.CONNECTIPS_MERCHANT_ID,
            app_id=settings.CONNECTIPS_USER_ID,
            txn_id=body.txn_id,
            txn_amt=str(amt_paisa),
        )
    except Exception as e:
        _connectips_logger.error("Verification token generation failed: %s", e, exc_info=True)
        raise HTTPException(status_code=500, detail="Failed to generate verification token")

    payload = {
        "merchantId": settings.CONNECTIPS_MERCHANT_ID,
        "appId": settings.CONNECTIPS_USER_ID,
        "referenceId": body.txn_id,
        "txnAmt": amt_paisa,
        "token": token,
    }

    async with httpx.AsyncClient(timeout=15.0) as client:
        try:
            resp = await client.post(
                settings.CONNECTIPS_VALIDATION_URL,
                json=payload,
                auth=(settings.CONNECTIPS_BASIC_AUTH_USER, settings.CONNECTIPS_BASIC_AUTH_PASS),
                timeout=15.0,
            )
        except httpx.HTTPError as e:
            _connectips_logger.error("ConnectIPS API unreachable: %s", e, exc_info=True)
            raise HTTPException(status_code=502, detail="ConnectIPS gateway is unreachable")

    if resp.status_code != 200:
        _connectips_logger.warning("ConnectIPS returned HTTP %s: %s", resp.status_code, resp.text)
        raise HTTPException(status_code=400, detail="ConnectIPS verification failed")

    try:
        data = resp.json()
    except ValueError:
        raise HTTPException(status_code=400, detail="Invalid response from ConnectIPS")

    # ConnectIPS validatetxn returns {"status": "SUCCESS"} or {"status": "FAILURE"}
    status_resp = str(data.get("status", "")).upper()
    if status_resp != "SUCCESS":
        _connectips_logger.warning("ConnectIPS verification failed for %s: %s", body.txn_id, data)
        raise HTTPException(status_code=400, detail="ConnectIPS payment verification failed")

    payment.gateway_response = data
    payment.status = PaymentStatus.completed
    payment.updated_at = datetime.now(timezone.utc)
    await payment.save()

    await _fulfill_payment(body.txn_id, payment.reference_id, payment.reference_type, payment.amount)
    return {"message": "ConnectIPS payment verified successfully", "payment_id": str(payment.id)}


# ── Internal fulfillment ──────────────────────────────────────────────────────

async def _fulfill_payment(gateway_id: str, reference_id: str, reference_type: str, amount: float):
    """Mark the payment as completed (unless COD) and update the related booking/order/ticket."""
    payment = await Payment.find_one(Payment.gateway_payment_id == gateway_id)
    payment_internal_id = str(payment.id) if payment else gateway_id
    if payment and payment.gateway != PaymentGateway.cod:
        payment.status = PaymentStatus.completed
        payment.updated_at = datetime.now(timezone.utc)
        await payment.save()

    if reference_type == "booking":
        booking = await Booking.get(reference_id)
        if booking:
            booking.status = BookingStatus.confirmed
            booking.payment_id = payment_internal_id
            booking.updated_at = datetime.now(timezone.utc)
            await booking.save()
            try:
                from app.models.hotel import Hotel
                from app.models.user import User
                hotel = await Hotel.get(booking.hotel_id)
                user = await User.get(booking.user_id)
                booking_dict = booking.model_dump()
                booking_dict["hotel_name"] = hotel.name if hotel else "Hotel"
                guest_name = f"{user.first_name} {user.last_name}" if user else "Guest"
                guest_email = user.email if user else ""
                if guest_email:
                    await send_booking_confirmation(guest_email, guest_name, booking_dict)
            except Exception as e:
                _connectips_logger.warning("Failed to send booking confirmation email: %s", e)

    elif reference_type == "order":
        order = await Order.get(reference_id)
        if order:
            order.status = OrderStatus.confirmed
            order.payment_id = payment_internal_id
            order.updated_at = datetime.now(timezone.utc)
            await order.save()

    elif reference_type == "ticket":
        ticket = await Ticket.get(reference_id)
        if ticket:
            ticket.status = TicketStatus.active
            ticket.payment_id = payment_internal_id
            ticket.created_at = datetime.now(timezone.utc)
            await ticket.save()
            try:
                from app.models.event import Event
                event = await Event.get(ticket.event_id)
                ticket_dict = ticket.model_dump()
                ticket_dict["event_name"] = event.title if event else "Special Event"
                await send_ticket_confirmation(ticket.attendee_email, ticket.attendee_name, ticket_dict)
            except Exception as e:
                _connectips_logger.warning("Failed to send ticket confirmation email: %s", e)


# ── Cash on Delivery & Demo Gateway ──────────────────────────────────────────

class CODConfirmRequest(BaseModel):
    reference_id: str
    reference_type: str
    amount: float


@router.post("/cod/confirm", summary="Confirm Cash on Delivery or Pay on Arrival")
async def confirm_cod(body: CODConfirmRequest, user=Depends(get_current_user)):
    if body.reference_type == "ticket":
        raise HTTPException(
            status_code=400,
            detail="Cash on Delivery is not allowed for event tickets. Please pay online via ConnectIPS."
        )

    ref = await _validate_reference(user, body.reference_id, body.reference_type, body.amount)

    payment = await _get_or_create_pending_payment(
        user, body.reference_id, body.reference_type, body.amount, "NPR"
    )
    if not payment.id:
        await payment.insert()

    payment.gateway = PaymentGateway.cod
    payment.gateway_payment_id = f"COD-{int(datetime.now().timestamp())}-{str(payment.id)[-6:]}"
    payment.status = PaymentStatus.pending
    payment.updated_at = datetime.now(timezone.utc)
    await payment.save()

    await _fulfill_payment(payment.gateway_payment_id, body.reference_id, body.reference_type, body.amount)

    return {
        "success": True,
        "message": "Order confirmed with Cash on Delivery / Pay on Arrival",
        "payment_id": str(payment.id),
        "reference_id": body.reference_id,
        "reference_type": body.reference_type,
    }


@router.post("/demo/confirm", summary="Simulate instant payment for test / sandbox")
async def confirm_demo(body: CODConfirmRequest, user=Depends(get_current_user)):
    if settings.ENV == "production" and not settings.DEBUG:
        _connectips_logger.warning(
            "Blocked sandbox payment attempt in production by user %s for %s (%s)",
            user.id, body.reference_id, body.reference_type
        )
        raise HTTPException(
            status_code=403,
            detail="Instant sandbox payment gateway is disabled in production."
        )

    ref = await _validate_reference(user, body.reference_id, body.reference_type, body.amount)

    payment = await _get_or_create_pending_payment(
        user, body.reference_id, body.reference_type, body.amount, "NPR"
    )
    if not payment.id:
        await payment.insert()

    payment.gateway = PaymentGateway.demo
    payment.gateway_payment_id = f"DEMO-{int(datetime.now().timestamp())}-{str(payment.id)[-6:]}"
    payment.status = PaymentStatus.completed
    payment.updated_at = datetime.now(timezone.utc)
    await payment.save()

    await _fulfill_payment(payment.gateway_payment_id, body.reference_id, body.reference_type, body.amount)

    return {
        "success": True,
        "message": "Payment verified and completed successfully",
        "payment_id": str(payment.id),
        "reference_id": body.reference_id,
        "reference_type": body.reference_type,
    }


# ── Payment Collection (COD mark-paid) ────────────────────────────────────────

@router.patch("/{payment_id}/mark-paid", summary="Mark Cash on Delivery / Pay on Arrival as collected/completed")
async def mark_payment_paid(payment_id: str, admin=Depends(get_admin_user)):
    payment = await Payment.get(payment_id)
    if not payment:
        raise HTTPException(status_code=404, detail="Payment not found")
    if payment.status == PaymentStatus.completed:
        return {"message": "Payment is already marked completed", "payment_id": payment_id}
    
    payment.status = PaymentStatus.completed
    payment.updated_at = datetime.now(timezone.utc)
    await payment.save()
    return {"message": "Payment successfully marked as completed", "payment_id": payment_id}


# ── Refund (admin only with resource cascade) ─────────────────────────────────

@router.post("/{payment_id}/refund", summary="Refund a completed payment and cascade cancellation to resource")
async def refund_payment(payment_id: str, admin=Depends(get_admin_user)):
    payment = await Payment.get(payment_id)
    if not payment:
        raise HTTPException(status_code=404, detail="Payment not found")
    if payment.status != PaymentStatus.completed:
        raise HTTPException(status_code=400, detail="Only completed payments can be refunded")

    payment.status = PaymentStatus.refunded
    payment.refunded_at = datetime.now(timezone.utc)
    payment.updated_at = datetime.now(timezone.utc)
    await payment.save()

    # Cascade cancellation to related resource
    if payment.reference_type == "booking":
        from app.models.hotel import Room
        booking = await Booking.get(payment.reference_id)
        if booking and booking.status != BookingStatus.cancelled:
            booking.status = BookingStatus.cancelled
            booking.cancellation_reason = "Admin refund"
            booking.cancelled_at = datetime.now(timezone.utc)
            booking.updated_at = datetime.now(timezone.utc)
            await booking.save()
            nights_list = [
                (booking.check_in + timedelta(days=i)).date().isoformat()
                for i in range(booking.nights)
            ]
            await Room.get_motor_collection().update_one(
                {"_id": PydanticObjectId(booking.room_id)},
                {"$pullAll": {"booked_nights": nights_list}},
            )

    elif payment.reference_type == "order":
        from app.models.ecommerce import Product
        from beanie import PydanticObjectId
        order = await Order.get(payment.reference_id)
        if order and order.status != OrderStatus.cancelled:
            order.status = OrderStatus.cancelled
            order.updated_at = datetime.now(timezone.utc)
            await order.save()
            for item in order.items:
                await Product.get_motor_collection().update_one(
                    {"_id": PydanticObjectId(item["product_id"])},
                    {"$inc": {"stock": item["quantity"]}},
                )

    elif payment.reference_type == "ticket":
        from app.models.event import Event
        ticket = await Ticket.get(payment.reference_id)
        if ticket and ticket.status != TicketStatus.cancelled:
            ticket.status = TicketStatus.cancelled
            await ticket.save()
            event = await Event.get(ticket.event_id)
            if event:
                await Event.get_motor_collection().find_one_and_update(
                    {"_id": event.id, "ticket_categories.name": ticket.category_name},
                    {"$inc": {"ticket_categories.$.available_quantity": ticket.quantity}},
                )
            if ticket.allocation_id:
                from app.models.ticket_allocation import TicketAllocation
                try:
                    await TicketAllocation.get_motor_collection().find_one_and_update(
                        {"_id": PydanticObjectId(ticket.allocation_id)},
                        {"$inc": {"remaining_quantity": ticket.quantity, "sold_quantity": -ticket.quantity}},
                    )
                except Exception:
                    pass

    return {"message": "Refund processed and resource cancelled successfully", "payment_id": payment_id}

