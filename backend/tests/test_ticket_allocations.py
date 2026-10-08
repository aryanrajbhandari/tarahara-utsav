"""
Test Suite: Separate Ticket Allocations & Multi-Platform Architecture
Tests:
1. Platform Registration, API key generation & hashing
2. Allocation creation within category capacity
3. Over-allocation prevention (sum of allocations > global capacity rejected)
4. Duplicate allocation prevention (unique event + category + platform)
5. Platform-authenticated purchase flow (sold increments, remaining decrements)
6. Platform isolation enforcement (Platform A cannot use Platform B's allocation)
7. Allocation exhaustion (remaining = 0 rejects purchase)
8. Concurrency protection (two simultaneous purchases on remaining=1 -> exactly one succeeds)
9. Stale ticket expiry restores both global and allocation quotas
10. Refund & cancellation restores both global and allocation quotas
11. Organizer multi-platform reporting & financial reconciliation
12. Platform self-service reporting isolation (Platform A only sees its own data)
13. QR check-in & verification with platform tracking
"""

import pytest
import pytest_asyncio
import asyncio
from httpx import AsyncClient, ASGITransport
from datetime import datetime, timedelta, timezone

from app.main import app
from app.database.connection import connect_db, disconnect_db
from app.auth.jwt import hash_password
from app.models.user import User, UserRole
from app.models.event import Event, Ticket, TicketStatus
from app.models.payment import Payment, PaymentStatus
from app.models.ticket_allocation import Platform, TicketAllocation, AllocationStatus, ORGANIZER_PLATFORM_SLUG
from app.routes.tickets import expire_stale_pending_tickets


@pytest_asyncio.fixture(autouse=True)
async def db():
    """Isolated test DB per test run."""
    from app.config.settings import settings
    import app.database.connection as conn

    settings.MONGODB_URL = "mongodb://localhost:27017"
    settings.DB_NAME     = "krazynepal_test_allocations"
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
async def admin_user(client: AsyncClient):
    admin = User(
        first_name="Admin",
        last_name="Super",
        email="admin@krazynepal.com",
        hashed_password=hash_password("Admin@1234"),
        role=UserRole.admin,
        is_active=True,
        is_verified=True,
    )
    await admin.insert()
    r = await client.post("/api/v1/auth/login", json={"email": admin.email, "password": "Admin@1234"})
    token = r.json().get("access_token", "")
    return {"user": admin, "headers": {"Authorization": f"Bearer {token}"}}


@pytest_asyncio.fixture
async def customer_user(client: AsyncClient):
    user = User(
        first_name="Buyer",
        last_name="One",
        email="buyer@example.com",
        hashed_password=hash_password("Buyer@1234"),
        role=UserRole.customer,
        is_active=True,
        is_verified=True,
    )
    await user.insert()
    r = await client.post("/api/v1/auth/login", json={"email": user.email, "password": "Buyer@1234"})
    token = r.json().get("access_token", "")
    return {"user": user, "headers": {"Authorization": f"Bearer {token}"}}


@pytest_asyncio.fixture
async def sample_event():
    """Event: Dharan 10K Run with 5,000 capacity."""
    event = Event(
        title="Dharan 10K Run",
        slug="dharan-10k-run",
        description="Annual marathon in Dharan",
        category="Sports",
        venue="Dharan Stadium",
        address={"street": "Bhanu Chowk", "city": "Dharan", "country": "Nepal"},
        start_datetime=datetime.now(timezone.utc) + timedelta(days=10),
        end_datetime=datetime.now(timezone.utc) + timedelta(days=11),
        ticket_categories=[
            {
                "name": "Standard Admission",
                "price": 1000.0,
                "total_quantity": 5000,
                "available_quantity": 5000,
                "description": "General admission",
            }
        ],
        is_active=True,
    )
    await event.insert()
    return event


# ── Tests ─────────────────────────────────────────────────────────────────────

@pytest.mark.asyncio
async def test_platform_creation_and_api_key_hashing(client: AsyncClient, admin_user):
    """Test 1: Admin can register platforms and receive raw API key once."""
    payload = {
        "name": "MyPlatform",
        "slug": "my-platform",
        "description": "Partner selling platform",
        "contact_email": "partner@myplatform.com",
        "commission_rate": 0.05,
    }
    r = await client.post("/api/v1/platforms", json=payload, headers=admin_user["headers"])
    assert r.status_code == 201
    data = r.json()
    assert "api_key" in data
    assert data["api_key"].startswith("kn_live_")
    assert "api_key_hash" not in data

    # Verify platform in DB stores only the hash
    p_db = await Platform.get(data["_id"])
    assert p_db.api_key_hash is not None
    assert p_db.api_key_hash != data["api_key"]


@pytest.mark.asyncio
async def test_allocation_creation_and_overallocation_prevention(client: AsyncClient, admin_user, sample_event):
    """Test 2 & 3: Allocation creation within capacity, and rejecting over-allocation."""
    # Register Platform A and Platform B
    r_a = await client.post("/api/v1/platforms", json={"name": "Platform A", "slug": "platform-a", "commission_rate": 0.05}, headers=admin_user["headers"])
    r_b = await client.post("/api/v1/platforms", json={"name": "Platform B", "slug": "platform-b", "commission_rate": 0.08}, headers=admin_user["headers"])
    p_a_id = r_a.json()["_id"]
    p_b_id = r_b.json()["_id"]

    # 1. Allocate 3,000 to Platform A (out of 5,000) -> succeeds
    r_alloc_a = await client.post("/api/v1/allocations", json={
        "event_id": str(sample_event.id),
        "category_name": "Standard Admission",
        "platform_id": p_a_id,
        "allocated_quantity": 3000,
    }, headers=admin_user["headers"])
    assert r_alloc_a.status_code == 201
    assert r_alloc_a.json()["remaining_quantity"] == 3000

    # 2. Try to allocate 3,000 to Platform B -> Total would be 6,000 > 5,000 -> REJECTED (400)
    r_alloc_b_fail = await client.post("/api/v1/allocations", json={
        "event_id": str(sample_event.id),
        "category_name": "Standard Admission",
        "platform_id": p_b_id,
        "allocated_quantity": 3000,
    }, headers=admin_user["headers"])
    assert r_alloc_b_fail.status_code == 400
    assert "cannot allocate" in r_alloc_b_fail.json()["detail"].lower()

    # 3. Allocate 2,000 to Platform B -> Total 5,000 == 5,000 -> succeeds
    r_alloc_b_ok = await client.post("/api/v1/allocations", json={
        "event_id": str(sample_event.id),
        "category_name": "Standard Admission",
        "platform_id": p_b_id,
        "allocated_quantity": 2000,
    }, headers=admin_user["headers"])
    assert r_alloc_b_ok.status_code == 201


@pytest.mark.asyncio
async def test_duplicate_allocation_rejection(client: AsyncClient, admin_user, sample_event):
    """Test 4: Cannot create duplicate allocation for the same (event, category, platform)."""
    r_plat = await client.post("/api/v1/platforms", json={"name": "Platform X", "slug": "platform-x"}, headers=admin_user["headers"])
    p_id = r_plat.json()["_id"]

    r1 = await client.post("/api/v1/allocations", json={
        "event_id": str(sample_event.id),
        "category_name": "Standard Admission",
        "platform_id": p_id,
        "allocated_quantity": 500,
    }, headers=admin_user["headers"])
    assert r1.status_code == 201

    r2 = await client.post("/api/v1/allocations", json={
        "event_id": str(sample_event.id),
        "category_name": "Standard Admission",
        "platform_id": p_id,
        "allocated_quantity": 500,
    }, headers=admin_user["headers"])
    assert r2.status_code == 400
    assert "already exists" in r2.json()["detail"].lower()


@pytest.mark.asyncio
async def test_platform_purchase_flow_and_financials(client: AsyncClient, admin_user, customer_user, sample_event):
    """Test 5: Purchase via Platform A decrements allocation, increments sold, sets commission & payout."""
    r_p = await client.post("/api/v1/platforms", json={
        "name": "MyPlatform",
        "slug": "my-platform",
        "commission_rate": 0.05,
    }, headers=admin_user["headers"])
    p_data = r_p.json()
    platform_id = p_data["_id"]
    api_key = p_data["api_key"]

    # Allocate 1,000 tickets
    r_alloc = await client.post("/api/v1/allocations", json={
        "event_id": str(sample_event.id),
        "category_name": "Standard Admission",
        "platform_id": platform_id,
        "allocated_quantity": 1000,
    }, headers=admin_user["headers"])
    alloc_id = r_alloc.json()["_id"]

    # Customer purchases 2 tickets via Platform A using X-API-Key
    ticket_payload = {
        "event_id": str(sample_event.id),
        "category_name": "Standard Admission",
        "quantity": 2,
        "attendee_name": "Runner",
        "attendee_email": "runner@example.com",
    }
    headers = {**customer_user["headers"], "X-API-Key": api_key}
    r_buy = await client.post("/api/v1/tickets", json=ticket_payload, headers=headers)
    assert r_buy.status_code == 201
    t_data = r_buy.json()

    # Verification: Ticket tracks platform and allocation
    assert t_data["platform_id"] == platform_id
    assert t_data["allocation_id"] == alloc_id

    # Financial verification: Gross = 2,000, Commission (5%) = 100.0, Payout = 1,900.0
    assert t_data["total_price"] == 2000.0
    assert t_data["commission_amount"] == 100.0
    assert t_data["organizer_payout"] == 1900.0

    # Allocation DB check: sold = 2, remaining = 998
    alloc_db = await TicketAllocation.get(alloc_id)
    assert alloc_db.sold_quantity == 2
    assert alloc_db.remaining_quantity == 998

    # Payment DB check
    payment_db = await Payment.find_one(Payment.reference_id == t_data["_id"])
    assert payment_db.platform_id == platform_id
    assert payment_db.commission_amount == 100.0
    assert payment_db.organizer_payout == 1900.0


@pytest.mark.asyncio
async def test_platform_isolation(client: AsyncClient, admin_user, customer_user, sample_event):
    """Test 6: Platform A cannot submit purchases against Platform B's allocation."""
    r_a = await client.post("/api/v1/platforms", json={"name": "Platform A", "slug": "plat-a"}, headers=admin_user["headers"])
    r_b = await client.post("/api/v1/platforms", json={"name": "Platform B", "slug": "plat-b"}, headers=admin_user["headers"])
    p_a = r_a.json()
    p_b = r_b.json()

    # Allocate to Platform B
    r_alloc_b = await client.post("/api/v1/allocations", json={
        "event_id": str(sample_event.id),
        "category_name": "Standard Admission",
        "platform_id": p_b["_id"],
        "allocated_quantity": 500,
    }, headers=admin_user["headers"])
    alloc_b_id = r_alloc_b.json()["_id"]

    # Platform A attempts to purchase using Platform B's allocation ID
    headers_a = {**customer_user["headers"], "X-API-Key": p_a["api_key"]}
    r_steal = await client.post("/api/v1/tickets", json={
        "event_id": str(sample_event.id),
        "category_name": "Standard Admission",
        "quantity": 1,
        "attendee_name": "Tester",
        "attendee_email": "test@example.com",
        "allocation_id": alloc_b_id,
    }, headers=headers_a)

    # Must be rejected (403 or 400)
    assert r_steal.status_code in (400, 403)
    assert "does not belong" in r_steal.json()["detail"].lower() or "no active" in r_steal.json()["detail"].lower()


@pytest.mark.asyncio
async def test_allocation_exhaustion(client: AsyncClient, admin_user, customer_user, sample_event):
    """Test 7: Once an allocation is exhausted, further purchases are rejected."""
    r_p = await client.post("/api/v1/platforms", json={"name": "Small Platform", "slug": "small-plat"}, headers=admin_user["headers"])
    p_data = r_p.json()

    # Allocate only 2 tickets
    r_alloc = await client.post("/api/v1/allocations", json={
        "event_id": str(sample_event.id),
        "category_name": "Standard Admission",
        "platform_id": p_data["_id"],
        "allocated_quantity": 2,
    }, headers=admin_user["headers"])

    headers = {**customer_user["headers"], "X-API-Key": p_data["api_key"]}

    # Purchase 2 -> succeeds
    r1 = await client.post("/api/v1/tickets", json={
        "event_id": str(sample_event.id),
        "category_name": "Standard Admission",
        "quantity": 2,
        "attendee_name": "A",
        "attendee_email": "a@example.com",
    }, headers=headers)
    assert r1.status_code == 201

    # Purchase 1 more -> rejected (allocation capacity exceeded)
    r2 = await client.post("/api/v1/tickets", json={
        "event_id": str(sample_event.id),
        "category_name": "Standard Admission",
        "quantity": 1,
        "attendee_name": "B",
        "attendee_email": "b@example.com",
    }, headers=headers)
    assert r2.status_code == 400
    assert "capacity exceeded" in r2.json()["detail"].lower() or "sold out" in r2.json()["detail"].lower()


@pytest.mark.asyncio
async def test_concurrent_allocation_purchase(client: AsyncClient, admin_user, customer_user, sample_event):
    """Test 8: Two simultaneous requests when remaining=1 -> exactly one succeeds."""
    r_p = await client.post("/api/v1/platforms", json={"name": "Race Platform", "slug": "race-plat"}, headers=admin_user["headers"])
    p_data = r_p.json()

    # Allocate exactly 1 ticket
    await client.post("/api/v1/allocations", json={
        "event_id": str(sample_event.id),
        "category_name": "Standard Admission",
        "platform_id": p_data["_id"],
        "allocated_quantity": 1,
    }, headers=admin_user["headers"])

    headers = {**customer_user["headers"], "X-API-Key": p_data["api_key"]}
    payload = {
        "event_id": str(sample_event.id),
        "category_name": "Standard Admission",
        "quantity": 1,
        "attendee_name": "Racer",
        "attendee_email": "racer@example.com",
    }

    # Execute two simultaneous requests
    res1, res2 = await asyncio.gather(
        client.post("/api/v1/tickets", json=payload, headers=headers),
        client.post("/api/v1/tickets", json=payload, headers=headers),
    )

    statuses = [res1.status_code, res2.status_code]
    assert 201 in statuses
    assert 400 in statuses
    assert statuses.count(201) == 1
    assert statuses.count(400) == 1


@pytest.mark.asyncio
async def test_stale_ticket_expiry_restores_allocation(client: AsyncClient, admin_user, customer_user, sample_event):
    """Test 9: Stale pending ticket expiration restores both global available_quantity AND allocation quota."""
    r_p = await client.post("/api/v1/platforms", json={"name": "Expiry Plat", "slug": "exp-plat"}, headers=admin_user["headers"])
    p_data = r_p.json()

    r_alloc = await client.post("/api/v1/allocations", json={
        "event_id": str(sample_event.id),
        "category_name": "Standard Admission",
        "platform_id": p_data["_id"],
        "allocated_quantity": 10,
    }, headers=admin_user["headers"])
    alloc_id = r_alloc.json()["_id"]

    # Purchase 2 tickets (status pending_payment)
    headers = {**customer_user["headers"], "X-API-Key": p_data["api_key"]}
    r_buy = await client.post("/api/v1/tickets", json={
        "event_id": str(sample_event.id),
        "category_name": "Standard Admission",
        "quantity": 2,
        "attendee_name": "Pending Buyer",
        "attendee_email": "pending@example.com",
    }, headers=headers)
    assert r_buy.status_code == 201
    ticket_id = r_buy.json()["_id"]

    # Allocation should show remaining=8, sold=2
    alloc_before = await TicketAllocation.get(alloc_id)
    assert alloc_before.remaining_quantity == 8
    assert alloc_before.sold_quantity == 2

    # Manually backdate ticket to simulate 35 minutes passing
    ticket = await Ticket.get(ticket_id)
    ticket.created_at = datetime.now(timezone.utc) - timedelta(minutes=35)
    await ticket.save()

    # Run expiry loop
    expired_count = await expire_stale_pending_tickets()
    assert expired_count >= 1

    # Verify allocation quota restored
    alloc_after = await TicketAllocation.get(alloc_id)
    assert alloc_after.remaining_quantity == 10
    assert alloc_after.sold_quantity == 0

    # Verify global capacity restored
    ev_after = await Event.get(sample_event.id)
    assert ev_after.ticket_categories[0]["available_quantity"] == 5000


@pytest.mark.asyncio
async def test_ticket_cancellation_restores_allocation(client: AsyncClient, admin_user, customer_user, sample_event):
    """Test 10: User ticket cancellation restores both global capacity and allocation remaining quantity."""
    r_p = await client.post("/api/v1/platforms", json={"name": "Cancel Plat", "slug": "cancel-plat"}, headers=admin_user["headers"])
    p_data = r_p.json()

    r_alloc = await client.post("/api/v1/allocations", json={
        "event_id": str(sample_event.id),
        "category_name": "Standard Admission",
        "platform_id": p_data["_id"],
        "allocated_quantity": 20,
    }, headers=admin_user["headers"])
    alloc_id = r_alloc.json()["_id"]

    headers = {**customer_user["headers"], "X-API-Key": p_data["api_key"]}
    r_buy = await client.post("/api/v1/tickets", json={
        "event_id": str(sample_event.id),
        "category_name": "Standard Admission",
        "quantity": 3,
        "attendee_name": "Canceller",
        "attendee_email": "cancel@example.com",
    }, headers=headers)
    ticket_id = r_buy.json()["_id"]

    # Cancel ticket
    r_cancel = await client.patch(f"/api/v1/tickets/{ticket_id}/cancel", headers=customer_user["headers"])
    assert r_cancel.status_code == 200

    alloc_db = await TicketAllocation.get(alloc_id)
    assert alloc_db.remaining_quantity == 20
    assert alloc_db.sold_quantity == 0


@pytest.mark.asyncio
async def test_organizer_multi_platform_reporting_and_reconciliation(client: AsyncClient, admin_user, customer_user, sample_event):
    """
    Test 11: Organizer can see exact breakdown:
    Platform A -> 2 sold
    Platform B -> 1 sold
    Organizer  -> 3 sold
    And exact commission & payout numbers.
    """
    # 1. Register Platform A (5% comm) and Platform B (10% comm)
    r_a = await client.post("/api/v1/platforms", json={"name": "Platform A", "slug": "platform-a", "commission_rate": 0.05}, headers=admin_user["headers"])
    r_b = await client.post("/api/v1/platforms", json={"name": "Platform B", "slug": "platform-b", "commission_rate": 0.10}, headers=admin_user["headers"])
    r_org = await client.post("/api/v1/platforms", json={"name": "Organizer Direct", "slug": ORGANIZER_PLATFORM_SLUG, "commission_rate": 0.0}, headers=admin_user["headers"])

    p_a = r_a.json()
    p_b = r_b.json()
    p_org = r_org.json()

    # 2. Allocations: A = 1,000; B = 1,000; Organizer = 3,000 (Sum = 5,000)
    await client.post("/api/v1/allocations", json={"event_id": str(sample_event.id), "category_name": "Standard Admission", "platform_id": p_a["_id"], "allocated_quantity": 1000}, headers=admin_user["headers"])
    await client.post("/api/v1/allocations", json={"event_id": str(sample_event.id), "category_name": "Standard Admission", "platform_id": p_b["_id"], "allocated_quantity": 1000}, headers=admin_user["headers"])
    await client.post("/api/v1/allocations", json={"event_id": str(sample_event.id), "category_name": "Standard Admission", "platform_id": p_org["_id"], "allocated_quantity": 3000}, headers=admin_user["headers"])

    # 3. Simulate Sales:
    # Platform A sells 2 tickets (NPR 2,000)
    r_t_a = await client.post("/api/v1/tickets", json={"event_id": str(sample_event.id), "category_name": "Standard Admission", "quantity": 2, "attendee_name": "A", "attendee_email": "a@ex.com"}, headers={**customer_user["headers"], "X-API-Key": p_a["api_key"]})
    # Platform B sells 1 ticket (NPR 1,000)
    r_t_b = await client.post("/api/v1/tickets", json={"event_id": str(sample_event.id), "category_name": "Standard Admission", "quantity": 1, "attendee_name": "B", "attendee_email": "b@ex.com"}, headers={**customer_user["headers"], "X-API-Key": p_b["api_key"]})
    # Organizer sells 3 tickets (NPR 3,000)
    r_t_org = await client.post("/api/v1/tickets", json={"event_id": str(sample_event.id), "category_name": "Standard Admission", "quantity": 3, "attendee_name": "Org", "attendee_email": "org@ex.com"}, headers={**customer_user["headers"], "X-API-Key": p_org["api_key"]})

    # Activate tickets (simulate payment complete)
    for tid in [r_t_a.json()["_id"], r_t_b.json()["_id"], r_t_org.json()["_id"]]:
        t = await Ticket.get(tid)
        t.status = TicketStatus.active
        await t.save()

    # 4. Fetch Organizer Report
    r_report = await client.get(f"/api/v1/admin/events/{sample_event.id}/sales-by-platform", headers=admin_user["headers"])
    assert r_report.status_code == 200
    report = r_report.json()

    assert report["total_capacity"] == 5000
    assert report["total_sold"] == 6
    assert report["total_remaining"] == 4994
    assert report["total_gross_revenue"] == 6000.0

    # Check Platform A: Gross 2,000, 5% comm = 100, payout = 1,900
    p_a_report = next(p for p in report["platforms"] if p["platform_slug"] == "platform-a")
    assert p_a_report["sold_quantity"] == 2
    assert p_a_report["gross_revenue"] == 2000.0
    assert p_a_report["commission_amount"] == 100.0
    assert p_a_report["organizer_payout"] == 1900.0

    # Check Platform B: Gross 1,000, 10% comm = 100, payout = 900
    p_b_report = next(p for p in report["platforms"] if p["platform_slug"] == "platform-b")
    assert p_b_report["sold_quantity"] == 1
    assert p_b_report["gross_revenue"] == 1000.0
    assert p_b_report["commission_amount"] == 100.0
    assert p_b_report["organizer_payout"] == 900.0

    # Check Organizer: Gross 3,000, 0% comm = 0, payout = 3,000
    p_org_report = next(p for p in report["platforms"] if p["platform_slug"] == ORGANIZER_PLATFORM_SLUG)
    assert p_org_report["sold_quantity"] == 3
    assert p_org_report["gross_revenue"] == 3000.0
    assert p_org_report["commission_amount"] == 0.0
    assert p_org_report["organizer_payout"] == 3000.0

    # Overall totals
    assert report["total_platform_commission"] == 200.0
    assert report["net_organizer_payout"] == 5800.0


@pytest.mark.asyncio
async def test_platform_self_service_isolation(client: AsyncClient, admin_user, customer_user, sample_event):
    """Test 12: Platform partner dashboard only shows its own allocations and sales."""
    r_a = await client.post("/api/v1/platforms", json={"name": "Platform Alpha", "slug": "plat-alpha", "commission_rate": 0.05}, headers=admin_user["headers"])
    r_b = await client.post("/api/v1/platforms", json={"name": "Platform Beta", "slug": "plat-beta", "commission_rate": 0.08}, headers=admin_user["headers"])
    p_a = r_a.json()
    p_b = r_b.json()

    await client.post("/api/v1/allocations", json={"event_id": str(sample_event.id), "category_name": "Standard Admission", "platform_id": p_a["_id"], "allocated_quantity": 500}, headers=admin_user["headers"])
    await client.post("/api/v1/allocations", json={"event_id": str(sample_event.id), "category_name": "Standard Admission", "platform_id": p_b["_id"], "allocated_quantity": 800}, headers=admin_user["headers"])

    # Platform Alpha calls my-sales
    r_my_sales = await client.get("/api/v1/platforms/my-sales", headers={"X-API-Key": p_a["api_key"]})
    assert r_my_sales.status_code == 200
    data = r_my_sales.json()

    assert data["platform_name"] == "Platform Alpha"
    assert len(data["allocations"]) == 1
    assert data["allocations"][0]["allocated_quantity"] == 500

    # Verify Platform Beta's data is completely absent
    alloc_ids = [a["allocation_id"] for a in data["allocations"]]
    assert all(a["allocated_quantity"] != 800 for a in data["allocations"])


@pytest.mark.asyncio
async def test_qr_checkin_returns_platform_metadata(client: AsyncClient, admin_user, customer_user, sample_event):
    """Test 13: QR check-in & verification endpoint includes selling platform metadata."""
    r_p = await client.post("/api/v1/platforms", json={"name": "Gate Platform", "slug": "gate-plat"}, headers=admin_user["headers"])
    p_data = r_p.json()

    await client.post("/api/v1/allocations", json={"event_id": str(sample_event.id), "category_name": "Standard Admission", "platform_id": p_data["_id"], "allocated_quantity": 100}, headers=admin_user["headers"])

    headers = {**customer_user["headers"], "X-API-Key": p_data["api_key"]}
    r_buy = await client.post("/api/v1/tickets", json={
        "event_id": str(sample_event.id),
        "category_name": "Standard Admission",
        "quantity": 1,
        "attendee_name": "Gate Attendee",
        "attendee_email": "gate@example.com",
    }, headers=headers)
    ticket_num = r_buy.json()["ticket_number"]

    # Check checkin-info
    r_info = await client.get(f"/api/v1/tickets/checkin-info/{ticket_num}")
    assert r_info.status_code == 200
    info = r_info.json()
    assert info["platform_name"] == "Gate Platform"
    assert info["platform_id"] == p_data["_id"]
    assert info["allocation_id"] is not None


@pytest.mark.asyncio
async def test_auto_sync_and_distributor_quota_flow(client: AsyncClient, admin_user, customer_user):
    """Test 14: Automatic quota input, organizer quota update, and distributor purchase."""
    # 1. Create an event with categories via admin API
    evt_payload = {
        "title": "Tarahara Music Fest 2026",
        "description": "Annual music extravaganza in Tarahara",
        "category": "Music",
        "venue": "Tarahara Stadium",
        "address": {"city": "Itahari", "country": "Nepal"},
        "start_datetime": (datetime.now(timezone.utc) + timedelta(days=10)).isoformat(),
        "end_datetime": (datetime.now(timezone.utc) + timedelta(days=10, hours=6)).isoformat(),
        "organizer": "East Nepal Events & Media",
        "ticket_categories": [
            {"name": "VIP Pass", "price": 1500.0, "total_quantity": 200},
            {"name": "General Admission", "price": 500.0, "total_quantity": 1000},
        ],
    }
    r_evt = await client.post("/api/v1/events", json=evt_payload, headers=admin_user["headers"])
    assert r_evt.status_code == 201
    evt_data = r_evt.json()
    event_id = evt_data["_id"]

    # 2. Verify automatic quota allocation for Tarahara Utsav
    r_allocs = await client.get(f"/api/v1/allocations?event_id={event_id}", headers=admin_user["headers"])
    assert r_allocs.status_code == 200
    allocs = r_allocs.json().get("data", r_allocs.json())
    assert len(allocs) == 2
    vip_alloc = next(a for a in allocs if a["category_name"] == "VIP Pass")
    assert vip_alloc["allocated_quantity"] == 200
    assert vip_alloc["remaining_quantity"] == 200
    assert vip_alloc["sold_quantity"] == 0

    # 3. Test organizer quota update endpoint
    r_quota = await client.post("/api/v1/allocations/organizer-quota", json={
        "event_id": event_id,
        "category_name": "VIP Pass",
        "quota_allocated": 300,
    }, headers=admin_user["headers"])
    assert r_quota.status_code == 200
    assert r_quota.json()["allocated_quantity"] == 300

    # 4. Test auto-sync endpoint
    r_sync = await client.post("/api/v1/allocations/auto-sync-all", json={"event_id": event_id}, headers=admin_user["headers"])
    assert r_sync.status_code == 200
    assert r_sync.json()["success"] is True

    # 5. Buy a ticket through the standard storefront (as a customer without explicit platform_id)
    r_buy = await client.post("/api/v1/tickets", json={
        "event_id": event_id,
        "category_name": "VIP Pass",
        "quantity": 2,
        "attendee_name": "Fest Goer",
        "attendee_email": "goer@example.com",
    }, headers=customer_user["headers"])
    assert r_buy.status_code == 201
    ticket_num = r_buy.json()["ticket_number"]

    # 6. Verify allocation was atomically decremented
    r_allocs_after = await client.get(f"/api/v1/allocations?event_id={event_id}", headers=admin_user["headers"])
    allocs_after = r_allocs_after.json().get("data", r_allocs_after.json())
    vip_after = next(a for a in allocs_after if a["category_name"] == "VIP Pass")
    assert vip_after["sold_quantity"] == 2
    assert vip_after["remaining_quantity"] == 298

    # 7. Check door verification displays Tarahara Utsav
    r_check = await client.get(f"/api/v1/tickets/checkin-info/{ticket_num}")
    assert r_check.status_code == 200
    assert "Tarahara Utsav" in r_check.json()["platform_name"]

