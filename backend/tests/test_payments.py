"""
KrazyNepal — Payment & Checkout Pipeline Test Suite
Tests: ConnectIPS/Demo/COD flows, Ticket Security Gate, Expiry Loops, and Cascade Refunds.
"""

import pytest
import pytest_asyncio
from httpx import AsyncClient, ASGITransport
from datetime import datetime, timedelta, timezone

from app.main import app
from app.database.connection import connect_db, disconnect_db
from app.auth.jwt import hash_password
from app.models.user import User, UserRole
from app.models.hotel import Hotel, Room
from app.models.booking import Booking, BookingStatus
from app.models.event import Event, Ticket, TicketStatus
from app.models.ecommerce import Product, Order, OrderStatus
from app.models.payment import Payment, PaymentStatus, PaymentGateway
from app.routes.orders import expire_stale_pending_orders
from app.routes.bookings import expire_stale_pending_bookings
from app.routes.tickets import expire_stale_pending_tickets


@pytest_asyncio.fixture(autouse=True)
async def db():
    """Isolated test DB per test run."""
    from app.config.settings import settings
    import app.database.connection as conn

    settings.MONGODB_URL = "mongodb://localhost:27017"
    settings.DB_NAME     = "krazynepal_test_payments"
    settings.JWT_SECRET  = "test-secret-key-32-chars-minimum!"
    settings.SECRET_KEY  = "test-app-secret"
    settings.BREVO_API_KEY = ""
    settings.RESEND_API_KEY = ""

    await connect_db()
    if conn.client is not None:
        await conn.client.drop_database(settings.DB_NAME)
    yield
    if conn.client is not None:
        await conn.client.drop_database(settings.DB_NAME)
    await disconnect_db()


@pytest_asyncio.fixture
async def client():
    async with AsyncClient(
        transport=ASGITransport(app=app), base_url="http://localhost"
    ) as c:
        yield c


@pytest_asyncio.fixture
async def test_user(client: AsyncClient):
    user = User(
        first_name="Customer",
        last_name="User",
        email="customer@example.com",
        hashed_password=hash_password("Password@123"),
        role=UserRole.customer,
        is_active=True,
        is_verified=True,
    )
    await user.insert()
    r = await client.post("/api/v1/auth/login", json={"email": user.email, "password": "Password@123"})
    token = r.json().get("access_token", "")
    return {"user": user, "headers": {"Authorization": f"Bearer {token}"}}


@pytest_asyncio.fixture
async def admin_user(client: AsyncClient):
    admin = User(
        first_name="Super",
        last_name="Admin",
        email="admin@example.com",
        hashed_password=hash_password("Admin@1234"),
        role=UserRole.admin,
        is_active=True,
        is_verified=True,
    )
    await admin.insert()
    r = await client.post("/api/v1/auth/login", json={"email": admin.email, "password": "Admin@1234"})
    token = r.json().get("access_token", "")
    return {"admin": admin, "headers": {"Authorization": f"Bearer {token}"}}


# ── Demo & COD Payment Flow Tests ─────────────────────────────────────────────

@pytest.mark.asyncio
async def test_demo_payment_order_fulfillment(client: AsyncClient, test_user):
    # 1. Create a product
    product = Product(
        name="Handmade Nepali Scarf",
        slug="handmade-nepali-scarf",
        description="Silk scarf",
        category="Apparel",
        price=1500.0,
        stock=10,
        is_active=True,
    )
    await product.insert()

    # 2. Place order
    headers = test_user["headers"]
    order_payload = {
        "items": [{"product_id": str(product.id), "quantity": 2}],
        "shipping_address": {
            "full_name": "Customer User",
            "street": "100 Main St",
            "city": "Dharan",
            "state": "Koshi",
            "country": "Nepal",
            "zip_code": "56700",
            "phone": "+9779800000000",
        },
    }
    r = await client.post("/api/v1/orders", json=order_payload, headers=headers)
    assert r.status_code == 201
    order_data = r.json()
    order_id = order_data["_id"]

    # Check product stock decremented
    p_updated = await Product.get(product.id)
    assert p_updated.stock == 8

    # 3. Complete payment via Demo gateway
    demo_payload = {
        "reference_id": order_id,
        "reference_type": "order",
        "amount": 3000.0,
    }
    r_pay = await client.post("/api/v1/payments/demo/confirm", json=demo_payload, headers=headers)
    assert r_pay.status_code == 200
    assert r_pay.json()["success"] is True

    # 4. Verify Order is confirmed
    order_db = await Order.get(order_id)
    assert order_db.status == OrderStatus.confirmed
    assert order_db.payment_id is not None

    # Verify Payment record
    payment_db = await Payment.find_one(Payment.reference_id == order_id)
    assert payment_db.status == PaymentStatus.completed
    assert payment_db.gateway == PaymentGateway.demo


@pytest.mark.asyncio
async def test_cod_confirmation_and_mark_paid(client: AsyncClient, test_user, admin_user):
    # 1. Setup hotel and room
    hotel = Hotel(
        name="Krazy Resort",
        slug="krazy-resort",
        description="Resort",
        address={"street": "Main Rd", "city": "Kathmandu", "country": "Nepal", "state": "Bagmati", "zip_code": "44600"},
        type="Resort",
        is_active=True,
    )
    await hotel.insert()

    room = Room(
        palace_id=str(hotel.id),
        hotel_id=str(hotel.id),
        name="Deluxe Suite",
        room_number="101",
        type="Deluxe",
        description="Room",
        base_price=2000.0,
        max_guests=2,
        is_available=True,
    )
    await room.insert()

    # 2. Create Booking
    check_in = (datetime.now(timezone.utc) + timedelta(days=2)).date().isoformat()
    check_out = (datetime.now(timezone.utc) + timedelta(days=4)).date().isoformat()
    booking_payload = {
        "room_id": str(room.id),
        "check_in": check_in,
        "check_out": check_out,
        "guests": 2,
    }
    r_book = await client.post("/api/v1/bookings", json=booking_payload, headers=test_user["headers"])
    assert r_book.status_code == 201
    booking_id = r_book.json()["_id"]

    # 3. Confirm with COD (Pay on Arrival)
    cod_payload = {
        "reference_id": booking_id,
        "reference_type": "booking",
        "amount": 4000.0,
    }
    r_cod = await client.post("/api/v1/payments/cod/confirm", json=cod_payload, headers=test_user["headers"])
    assert r_cod.status_code == 200
    payment_id = r_cod.json()["payment_id"]

    # Booking should be confirmed, payment should be pending
    booking_db = await Booking.get(booking_id)
    assert booking_db.status == BookingStatus.confirmed

    payment_db = await Payment.get(payment_id)
    assert payment_db.status == PaymentStatus.pending
    assert payment_db.gateway == PaymentGateway.cod

    # 4. Admin marks payment as collected / paid
    r_mark = await client.patch(f"/api/v1/payments/{payment_id}/mark-paid", headers=admin_user["headers"])
    assert r_mark.status_code == 200

    payment_db_updated = await Payment.get(payment_id)
    assert payment_db_updated.status == PaymentStatus.completed


# ── Ticket Security Gate Tests ────────────────────────────────────────────────

@pytest.mark.asyncio
async def test_ticket_security_gate_unpaid_rejection(client: AsyncClient, test_user, admin_user):
    # 1. Create active event with categories
    event = Event(
        title="Krazy Music Fest",
        slug="krazy-music-fest",
        description="Annual Music Festival",
        category="Music",
        venue="Main Grounds",
        address={"street": "Ring Rd", "city": "Kathmandu", "country": "Nepal"},
        start_datetime=datetime.now(timezone.utc) + timedelta(days=5),
        end_datetime=datetime.now(timezone.utc) + timedelta(days=6),
        ticket_categories=[
            {"name": "VIP", "price": 1000.0, "total_quantity": 50, "available_quantity": 50},
        ],
        is_active=True,
    )
    await event.insert()

    # 2. Purchase ticket
    ticket_payload = {
        "event_id": str(event.id),
        "category_name": "VIP",
        "quantity": 1,
        "attendee_name": "Music Lover",
        "attendee_email": "lover@example.com",
    }
    r_ticket = await client.post("/api/v1/tickets", json=ticket_payload, headers=test_user["headers"])
    assert r_ticket.status_code == 201
    ticket_data = r_ticket.json()
    ticket_id = ticket_data["_id"]
    ticket_number = ticket_data["ticket_number"]

    # Security check 1: Ticket MUST be pending_payment, NOT active
    ticket_db = await Ticket.get(ticket_id)
    assert ticket_db.status == TicketStatus.pending_payment

    # Security check 2: Gate Scanner MUST reject unpaid ticket (requires admin/owner)
    r_admit = await client.post(f"/api/v1/tickets/checkin-admit/{ticket_number}", headers=admin_user["headers"])
    assert r_admit.status_code == 400
    assert "pending" in r_admit.json()["detail"].lower()

    # 3. Pay for ticket via Sandbox / Demo
    demo_payload = {
        "reference_id": ticket_id,
        "reference_type": "ticket",
        "amount": 1000.0,
    }
    r_pay = await client.post("/api/v1/payments/demo/confirm", json=demo_payload, headers=test_user["headers"])
    assert r_pay.status_code == 200

    # Verification: Ticket is now active
    ticket_paid = await Ticket.get(ticket_id)
    assert ticket_paid.status == TicketStatus.active

    # Security check 3: Gate Scanner admits now that ticket is paid
    r_admit_success = await client.post(f"/api/v1/tickets/checkin-admit/{ticket_number}", headers=admin_user["headers"])
    assert r_admit_success.status_code == 200
    assert r_admit_success.json()["success"] is True

    # Verification: Ticket is now used
    ticket_used = await Ticket.get(ticket_id)
    assert ticket_used.status == TicketStatus.used


# ── Cascade Refund Tests ──────────────────────────────────────────────────────

@pytest.mark.asyncio
async def test_cascade_refund_releases_inventory(client: AsyncClient, test_user, admin_user):
    # 1. Product & Order
    product = Product(name="Souvenir Plate", slug="souvenir-plate", description="Plate", category="Crafts", price=500.0, stock=5, is_active=True)
    await product.insert()

    r_order = await client.post("/api/v1/orders", json={
        "items": [{"product_id": str(product.id), "quantity": 2}],
        "shipping_address": {"full_name": "U", "street": "S", "city": "C", "state": "K", "country": "Nepal", "zip_code": "0", "phone": "1"},
    }, headers=test_user["headers"])
    order_data = r_order.json()
    order_id = order_data["_id"]
    order_total = order_data["total"]

    # Stock is decremented to 3
    p_check = await Product.get(product.id)
    assert p_check.stock == 3

    # Pay order (using total which includes shipping fee if applicable)
    r_pay = await client.post("/api/v1/payments/demo/confirm", json={"reference_id": order_id, "reference_type": "order", "amount": order_total}, headers=test_user["headers"])
    assert r_pay.status_code == 200
    payment_id = r_pay.json()["payment_id"]

    # Admin refunds payment
    r_refund = await client.post(f"/api/v1/payments/{payment_id}/refund", headers=admin_user["headers"])
    assert r_refund.status_code == 200

    # Verify Order is cancelled & Product stock is restored
    order_after = await Order.get(order_id)
    assert order_after.status == OrderStatus.cancelled

    p_restored = await Product.get(product.id)
    assert p_restored.stock == 5


# ── Inventory Expiration Routine Tests ────────────────────────────────────────

@pytest.mark.asyncio
async def test_inventory_expiry_routines():
    # 1. Expire stale order
    product = Product(name="Item", slug="item", description="D", category="C", price=100.0, stock=10, is_active=True)
    await product.insert()

    stale_time = datetime.now(timezone.utc) - timedelta(minutes=40)
    order = Order(
        user_id="user1",
        order_number="ORD-STALE",
        items=[{"product_id": str(product.id), "name": "Item", "price": 100.0, "quantity": 3}],
        subtotal=300.0,
        total=300.0,
        status=OrderStatus.pending,
        shipping_address={"street": "S", "city": "C", "country": "Nepal"},
        created_at=stale_time,
    )
    await order.insert()
    await Product.get_motor_collection().update_one({"_id": product.id}, {"$inc": {"stock": -3}})

    # Run order expiry
    expired_orders = await expire_stale_pending_orders()
    assert expired_orders >= 1
    p_after = await Product.get(product.id)
    assert p_after.stock == 10

    # 2. Expire stale ticket
    event = Event(
        title="Fest", slug="fest", description="D", category="Music", venue="V",
        address={"street": "S", "city": "C", "country": "Nepal"},
        start_datetime=datetime.now(timezone.utc) + timedelta(days=3),
        end_datetime=datetime.now(timezone.utc) + timedelta(days=4),
        ticket_categories=[{"name": "Gen", "price": 500.0, "total_quantity": 20, "available_quantity": 18}],
        is_active=True,
    )
    await event.insert()

    ticket = Ticket(
        event_id=str(event.id),
        user_id="user1",
        category_name="Gen",
        quantity=2,
        unit_price=500.0,
        total_price=1000.0,
        qr_code="data:...",
        ticket_number="SN-STALE",
        status=TicketStatus.pending_payment,
        attendee_name="Attendee",
        attendee_email="attendee@example.com",
        created_at=stale_time,
    )
    await ticket.insert()

    # Run ticket expiry
    expired_tickets = await expire_stale_pending_tickets()
    assert expired_tickets >= 1

    event_after = await Event.get(event.id)
    assert event_after.ticket_categories[0]["available_quantity"] == 20


# ── Production Security & Proxy Rate Limit Tests ──────────────────────────────

@pytest.mark.asyncio
async def test_demo_payment_blocked_in_production(client: AsyncClient, test_user):
    from app.config.settings import settings

    # Setup pending order
    product = Product(name="Cap", slug="cap", description="C", category="A", price=500.0, stock=5, is_active=True)
    await product.insert()

    r_order = await client.post("/api/v1/orders", json={
        "items": [{"product_id": str(product.id), "quantity": 1}],
        "shipping_address": {"full_name": "U", "street": "S", "city": "C", "state": "K", "country": "Nepal", "zip_code": "0", "phone": "1"},
    }, headers=test_user["headers"])
    order_id = r_order.json()["_id"]

    # Temporarily simulate production mode
    original_env = settings.ENV
    original_debug = settings.DEBUG
    try:
        settings.ENV = "production"
        settings.DEBUG = False

        r_pay = await client.post("/api/v1/payments/demo/confirm", json={
            "reference_id": order_id,
            "reference_type": "order",
            "amount": 500.0,
        }, headers=test_user["headers"])
        assert r_pay.status_code == 403
        assert "disabled in production" in r_pay.json()["detail"]
    finally:
        settings.ENV = original_env
        settings.DEBUG = original_debug


@pytest.mark.asyncio
async def test_rate_limit_respects_proxy_ip(client: AsyncClient):
    # Hit an endpoint with different X-Forwarded-For headers
    r1 = await client.get("/api/v1/hotels", headers={"X-Forwarded-For": "198.51.100.1, 10.0.0.1"})
    assert r1.status_code == 200
    assert "x-ratelimit-remaining" in r1.headers

    r2 = await client.get("/api/v1/hotels", headers={"CF-Connecting-IP": "203.0.113.50"})
    assert r2.status_code == 200
    assert "x-ratelimit-remaining" in r2.headers


@pytest.mark.asyncio
async def test_health_check_database_status(client: AsyncClient):
    r = await client.get("/health")
    assert r.status_code == 200
    data = r.json()
    assert data["status"] == "healthy"
    assert data["database"] == "connected"
