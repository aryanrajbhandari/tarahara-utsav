from fastapi import APIRouter, HTTPException, Request, Depends
from pydantic import BaseModel
from typing import Optional
import logging
import httpx
from datetime import datetime, timezone, timedelta

from beanie import PydanticObjectId
from bson import ObjectId

from app.config.settings import settings
from app.models.payment import Payment, PaymentStatus, PaymentGateway
from app.models.booking import Booking, BookingStatus
from app.models.ecommerce import Order, OrderStatus
from app.models.event import Ticket, TicketStatus

from app.models.user import User, UserRole
from app.auth.dependencies import get_current_user, get_admin_user, get_optional_user
from app.utils.connectips import generate_connectips_token, generate_connectips_validation_token
from app.utils.helpers import send_booking_confirmation, send_ticket_confirmation

router = APIRouter()


ALLOWED_REFERENCE_TYPES = {"booking", "order", "ticket", "vote"}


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

    if not ObjectId.is_valid(reference_id):
        raise HTTPException(status_code=400, detail="Invalid reference_id format")

    if reference_type in ("booking", "order", "vote") and not user:
        raise HTTPException(status_code=401, detail="Authentication required for this reservation")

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

    elif reference_type == "ticket":
        ref = await Ticket.get(reference_id)
        if not ref:
            raise HTTPException(status_code=404, detail="Ticket not found")
        if ref.user_id not in (None, "guest"):
            if not user or (str(ref.user_id) != str(user.id) and getattr(user, "role", None) != UserRole.admin):
                raise HTTPException(status_code=403, detail="Ticket does not belong to this account")
        if ref.status not in (TicketStatus.pending_payment, TicketStatus.active):
            raise HTTPException(status_code=400, detail=f"Ticket status is '{ref.status}'")
        if ref.payment_id:
            paid = await Payment.get(ref.payment_id)
            if paid and paid.status == PaymentStatus.completed:
                raise HTTPException(status_code=400, detail="Ticket is already paid")
        expected = ref.total_price

    elif reference_type == "vote":
        from app.models.voting import VoteRecord, VoteStatus
        ref = await VoteRecord.get(reference_id)
        if not ref or str(ref.user_id) != str(user.id):
            raise HTTPException(status_code=404, detail="Vote record not found")
        if ref.status == VoteStatus.confirmed:
            raise HTTPException(status_code=400, detail="This vote is already paid and confirmed")
        expected = ref.total_amount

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
    user_id_val = str(user.id) if user else "guest"
    return Payment(
        user_id=user_id_val,
        amount=amount,
        currency=currency,
        status=PaymentStatus.pending,
        reference_id=reference_id,
        reference_type=reference_type,
    )


# ── ConnectIPS ────────────────────────────────────────────────────────────────

_connectips_logger = logging.getLogger("connectips")


@router.post("/connectips/initiate")
async def initiate_connectips(body: ConnectIPSInitiateRequest, user: Optional[User] = Depends(get_optional_user)):
    await _validate_reference(user, body.reference_id, body.reference_type, body.amount)

    payment = await _get_or_create_pending_payment(
        user, body.reference_id, body.reference_type, body.amount, "NPR"
    )
    if not payment.id:
        await payment.insert()

    # ── Transaction parameters strictly conforming to NCHL specifications ──
    # 1. Amount in paisa (integer string, e.g. "10000" for Rs 100.00)
    amt_paisa = str(int(round(body.amount * 100)))

    # 2. Date in Nepal Standard Time (UTC+5:45) as DD-MM-YYYY to match gateway server clock
    npt_tz = timezone(timedelta(hours=5, minutes=45))
    txn_date = datetime.now(npt_tz).strftime("%d-%m-%Y")

    # 3. Unique Transaction ID: strictly <= 20 characters, alphanumeric
    # Format: TXN{epoch_sec}{pay_suffix} -> 3 + 10 + 6 = 19 characters max
    epoch_sec = int(datetime.now(timezone.utc).timestamp())
    pay_suffix = str(payment.id)[-6:] if payment.id else "000000"
    txn_id = f"TXN{epoch_sec}{pay_suffix}"[:20]

    # 4. REFERENCEID: strictly <= 20 characters, alphanumeric
    clean_ref = "".join(c for c in str(body.reference_id) if c.isalnum() or c in "-_")
    connectips_ref_id = clean_ref[-20:] if clean_ref else "REF"

    # 5. Remarks & Particulars: sanitize commas (to avoid breaking comma-separated token string) and truncate
    remarks = (body.remarks or "KrazyNepal Payment").replace(",", " ").strip()[:50]
    particulars = (body.particulars or "KrazyNepal Order").replace(",", " ").strip()[:100]
    app_name = settings.CONNECTIPS_APP_NAME[:30]

    # Set all fields before single save
    payment.gateway = PaymentGateway.connectips
    payment.gateway_payment_id = txn_id
    await payment.save()

    try:
        token = generate_connectips_token(
            merchant_id=settings.CONNECTIPS_MERCHANT_ID,
            app_id=settings.CONNECTIPS_USER_ID,
            app_name=app_name,
            txn_id=txn_id,
            txn_date=txn_date,
            txn_crncy="NPR",
            txn_amt=amt_paisa,
            reference_id=connectips_ref_id,
            remarks=remarks,
            particulars=particulars,
        )
    except Exception as e:
        _connectips_logger.error("Token generation failed: %s", e, exc_info=True)
        raise HTTPException(status_code=500, detail=f"Failed to generate payment token: {e}")

    return {
        "gateway_url": settings.CONNECTIPS_LOGIN_URL,
        "merchant_id": settings.CONNECTIPS_MERCHANT_ID,
        "app_id": settings.CONNECTIPS_USER_ID,
        "app_name": app_name,
        "txn_id": txn_id,
        "txn_date": txn_date,
        "txn_crncy": "NPR",
        "txn_amt": amt_paisa,
        "reference_id": connectips_ref_id,
        "remarks": remarks,
        "particulars": particulars,
        "token": token,
        "payment_id": str(payment.id),
        "return_url": f"{settings.APP_URL}/checkout/callback",
        "ru": f"{settings.APP_URL}/checkout/callback",
    }


# ── ConnectIPS Live Reconciliation Engine ─────────────────────────────────────

async def reconcile_pending_connectips_payment(payment: Payment, source: str = "callback") -> bool:
    """Validate a pending ConnectIPS payment with the live gateway and fulfill if settled.
    Returns True if payment was successfully verified and fulfilled, False otherwise."""
    if payment.status == PaymentStatus.completed:
        return True

    txn_id = payment.gateway_payment_id
    if not txn_id:
        return False

    amt_paisa = int(round(payment.amount * 100))

    try:
        token = generate_connectips_validation_token(
            merchant_id=settings.CONNECTIPS_MERCHANT_ID,
            app_id=settings.CONNECTIPS_USER_ID,
            txn_id=txn_id,
            txn_amt=str(amt_paisa),
        )
    except Exception as e:
        _connectips_logger.error("Token generation failed during reconciliation for %s: %s", txn_id, e)
        return False

    payload = {
        "merchantId": settings.CONNECTIPS_MERCHANT_ID,
        "appId": settings.CONNECTIPS_USER_ID,
        "referenceId": txn_id,
        "txnAmt": amt_paisa,
        "token": token,
    }

    try:
        async with httpx.AsyncClient(timeout=15.0) as client:
            resp = await client.post(
                settings.CONNECTIPS_VALIDATION_URL,
                json=payload,
                auth=(settings.CONNECTIPS_BASIC_AUTH_USER, settings.CONNECTIPS_BASIC_AUTH_PASS),
                timeout=15.0,
            )
            if resp.status_code != 200:
                _connectips_logger.warning("Reconciliation HTTP %s for %s: %s", resp.status_code, txn_id, resp.text)
                return False

            data = resp.json()
            status_resp = str(data.get("status", "")).upper()
            if status_resp == "SUCCESS":
                payment.gateway_response = data
                payment.status = PaymentStatus.completed
                payment.verified_at = datetime.now(timezone.utc)
                payment.reconciled_by = source
                payment.updated_at = datetime.now(timezone.utc)
                await payment.save()
                await _fulfill_payment(txn_id, payment.reference_id, payment.reference_type, payment.amount)
                _connectips_logger.info("Successfully reconciled payment %s via %s", txn_id, source)
                return True
            elif status_resp in ("FAILURE", "FAILED"):
                payment.gateway_response = data
                payment.status = PaymentStatus.failed
                payment.error_detail = "ConnectIPS returned FAILURE during verification"
                payment.updated_at = datetime.now(timezone.utc)
                await payment.save()
                return False
    except Exception as exc:
        _connectips_logger.warning("Reconciliation check failed for %s: %s", txn_id, exc)

    return False


async def reconcile_stale_pending_payments(max_age_minutes: int = 5, batch_size: int = 25) -> int:
    """Periodic task: finds ConnectIPS payments pending for > max_age_minutes and queries ConnectIPS."""
    cutoff = datetime.now(timezone.utc) - timedelta(minutes=max_age_minutes)
    pending_list = await Payment.find(
        Payment.gateway == PaymentGateway.connectips,
        Payment.status == PaymentStatus.pending,
        Payment.created_at < cutoff,
    ).limit(batch_size).to_list()

    recovered = 0
    for p in pending_list:
        success = await reconcile_pending_connectips_payment(p, source="background_worker")
        if success:
            recovered += 1
    return recovered


@router.post("/connectips/verify")
async def verify_connectips(body: ConnectIPSVerifyRequest, user: Optional[User] = Depends(get_optional_user)):
    # 1. Look up payment by gateway_payment_id using indexed query
    payment = await Payment.find_one(Payment.gateway_payment_id == body.txn_id)
    if not payment:
        raise HTTPException(status_code=404, detail="Payment not found for this transaction")
    if user and payment.user_id and payment.user_id != "guest":
        if str(payment.user_id) != str(user.id):
            raise HTTPException(status_code=403, detail="Payment not authorized for this account")

    if payment.status == PaymentStatus.completed:
        return {
            "message": "Payment already verified",
            "payment_id": str(payment.id),
            "reference_id": payment.reference_id,
            "reference_type": payment.reference_type,
        }

    # 2. Concurrency Claim Lock: Atomically claim payment for verification
    claimed = await Payment.get_motor_collection().find_one_and_update(
        {"_id": payment.id, "status": {"$in": [PaymentStatus.pending, PaymentStatus.verifying]}},
        {"$set": {"status": PaymentStatus.verifying, "updated_at": datetime.now(timezone.utc)}},
        return_document=True,
    )
    if not claimed:
        refreshed = await Payment.get(payment.id)
        if refreshed and refreshed.status == PaymentStatus.completed:
            return {
                "message": "Payment already verified",
                "payment_id": str(payment.id),
                "reference_id": payment.reference_id,
                "reference_type": payment.reference_type,
            }
        raise HTTPException(
            status_code=409,
            detail="Payment verification is already in progress. Please check again in a few seconds."
        )

    # 3. Perform live verification via reconcile function
    success = await reconcile_pending_connectips_payment(payment, source="callback")
    if not success:
        refreshed = await Payment.get(payment.id)
        if refreshed and refreshed.status == PaymentStatus.verifying:
            refreshed.status = PaymentStatus.pending
            await refreshed.save()
        raise HTTPException(status_code=400, detail="ConnectIPS payment verification failed or is not yet settled by the bank")

    refreshed = await Payment.get(payment.id)
    return {
        "message": "ConnectIPS payment verified successfully",
        "payment_id": str(refreshed.id),
        "reference_id": refreshed.reference_id,
        "reference_type": refreshed.reference_type,
    }


@router.post("/{payment_id}/reconcile", summary="Manually trigger gateway status reconciliation for a payment")
async def manual_reconcile_payment(payment_id: str, admin=Depends(get_admin_user)):
    payment = await Payment.get(payment_id)
    if not payment:
        raise HTTPException(status_code=404, detail="Payment not found")
    if payment.status == PaymentStatus.completed:
        return {"message": "Payment is already completed", "status": payment.status, "payment_id": payment_id}
    if payment.gateway != PaymentGateway.connectips:
        raise HTTPException(status_code=400, detail="Reconciliation is only applicable to online gateways like ConnectIPS")

    success = await reconcile_pending_connectips_payment(payment, source="admin_manual")
    if success:
        return {
            "message": "Payment successfully verified and fulfilled from ConnectIPS gateway",
            "status": "completed",
            "payment_id": payment_id
        }
    else:
        refreshed = await Payment.get(payment_id)
        return {
            "message": "ConnectIPS reports transaction not completed or settled yet",
            "status": refreshed.status if refreshed else "pending",
            "payment_id": payment_id
        }


# ── Internal fulfillment ──────────────────────────────────────────────────────

async def _fulfill_payment(gateway_id: str, reference_id: str, reference_type: str, amount: float):
    """Mark the payment as completed (unless COD) and update the related booking/order/ticket."""
    payment = await Payment.find_one(Payment.gateway_payment_id == gateway_id)
    payment_internal_id = str(payment.id) if payment else gateway_id
    if payment and payment.gateway != PaymentGateway.cod:
        payment.status = PaymentStatus.completed
        payment.verified_at = payment.verified_at or datetime.now(timezone.utc)
        payment.updated_at = datetime.now(timezone.utc)
        await payment.save()

    # Populate commission & organizer payout if missing
    if payment and payment.platform_id and not payment.commission_amount:
        from app.models.event import Platform
        try:
            platform = await Platform.get(payment.platform_id)
            rate = platform.commission_rate if platform else 0.05
            payment.commission_amount = round(payment.amount * rate, 2)
            payment.organizer_payout = round(payment.amount - payment.commission_amount, 2)
            await payment.save()
        except Exception:
            pass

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
            if ticket.status == TicketStatus.cancelled:
                # Ticket was cancelled by timeout while user was paying at the bank!
                from app.models.event import Event
                event = await Event.get(ticket.event_id)
                cat = next((c for c in (event.ticket_categories if event else []) if c.name == ticket.category_name), None)
                if cat and cat.available_quantity >= ticket.quantity:
                    await Event.get_motor_collection().find_one_and_update(
                        {"_id": event.id, "ticket_categories.name": ticket.category_name},
                        {"$inc": {"ticket_categories.$.available_quantity": -ticket.quantity}}
                    )
                    ticket.status = TicketStatus.active
                    ticket.payment_id = payment_internal_id
                    ticket.updated_at = datetime.now(timezone.utc)
                    await ticket.save()
                else:
                    if payment:
                        payment.error_detail = "Paid after ticket expired; category sold out. Requires admin refund or seat allocation."
                        await payment.save()
                    _connectips_logger.error("Ticket %s paid after timeout but category is sold out!", reference_id)
            elif ticket.status != TicketStatus.active:
                ticket.status = TicketStatus.active
                ticket.payment_id = payment_internal_id
                ticket.updated_at = datetime.now(timezone.utc)
                await ticket.save()
                try:
                    from app.models.event import Event
                    event = await Event.get(ticket.event_id)
                    ticket_dict = ticket.model_dump()
                    ticket_dict["event_name"] = event.title if event else "Special Event"
                    ticket_dict["event_date"] = str(event.start_datetime) if event else ""
                    ticket_dict["venue"] = event.venue if event else ""
                    await send_ticket_confirmation(ticket.attendee_email, ticket.attendee_name, ticket_dict)
                except Exception as e:
                    _connectips_logger.warning("Failed to send ticket confirmation email: %s", e)

    elif reference_type == "vote":
        from app.models.voting import VoteRecord, VoteStatus, Contestant, VoteAllocation, VoteAuditLog, VoteAuditAction
        from bson import ObjectId
        vote = await VoteRecord.get(reference_id)
        if vote and vote.status != VoteStatus.confirmed:
            vote.status = VoteStatus.confirmed
            vote.payment_id = payment_internal_id
            vote.updated_at = datetime.now(timezone.utc)
            await vote.save()

            # Atomically increment contestant total_votes counter by quantity
            await Contestant.get_motor_collection().update_one(
                {"_id": ObjectId(vote.contestant_id)},
                {"$inc": {"total_votes": vote.quantity}}
            )

            # Atomically decrement allocation capacity if valid allocation
            if vote.allocation_id and vote.allocation_id != "default":
                try:
                    await VoteAllocation.get_motor_collection().update_one(
                        {"_id": ObjectId(vote.allocation_id)},
                        {"$inc": {"used_votes": vote.quantity, "remaining_votes": -vote.quantity}}
                    )
                except Exception:
                    pass

            # Record audit log
            try:
                audit = VoteAuditLog(
                    action=VoteAuditAction.VOTE_CREATED,
                    result="success",
                    campaign_id=vote.campaign_id,
                    event_id=vote.event_id,
                    organizer_id=vote.organizer_id,
                    vote_id=str(vote.id),
                    user_id=vote.user_id,
                    platform_id=vote.platform_id,
                    allocation_id=vote.allocation_id,
                    contestant_id=vote.contestant_id,
                    reason=f"Paid {vote.quantity} vote(s) via ConnectIPS (NPR {amount})",
                    vote_date=vote.vote_date,
                )
                await audit.insert()
            except Exception as exc:
                _connectips_logger.error("Failed to write vote audit log: %s", exc)


# ── Cash on Delivery & Demo Gateway ──────────────────────────────────────────

class CODConfirmRequest(BaseModel):
    reference_id: str
    reference_type: str
    amount: float


@router.post("/cod/confirm", summary="Confirm Cash on Delivery or Pay on Arrival")
async def confirm_cod(body: CODConfirmRequest, user=Depends(get_current_user)):
    if body.reference_type in ("ticket", "vote"):
        raise HTTPException(
            status_code=400,
            detail="Cash on Delivery is not allowed for tickets or voting. Please pay online via ConnectIPS."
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
async def confirm_demo(body: CODConfirmRequest, user: Optional[User] = Depends(get_optional_user)):
    user_id_log = str(user.id) if user else "guest"
    if settings.ENV == "production" and not settings.DEBUG:
        _connectips_logger.warning(
            "Blocked sandbox payment attempt in production by user %s for %s (%s)",
            user_id_log, body.reference_id, body.reference_type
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

    elif payment.reference_type == "vote":
        from app.models.voting import VoteRecord, VoteStatus, Contestant
        from bson import ObjectId
        vote = await VoteRecord.get(payment.reference_id)
        if vote and vote.status == VoteStatus.confirmed:
            vote.status = VoteStatus.reversed
            vote.updated_at = datetime.now(timezone.utc)
            await vote.save()
            await Contestant.get_motor_collection().update_one(
                {"_id": ObjectId(vote.contestant_id)},
                {"$inc": {"total_votes": -vote.quantity}}
            )

    return {"message": "Refund processed and resource cancelled successfully", "payment_id": payment_id}

