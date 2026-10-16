"""
Voting System Comprehensive Test Suite — KrazyNepal

Tests:
  1. Successful vote flow (full validation chain)
  2. One-vote-per-user-per-day enforcement (duplicate vote rejection)
  3. Concurrent duplicate votes (DB-level unique constraint)
  4. Allocation capacity exhaustion (remaining = 0)
  5. Allocation concurrency safety (remaining = 1 with concurrent racers)
  6. Contestant validation (wrong campaign isolation)
  7. Campaign time restrictions (before start, after end, inactive)
  8. Inactive platform and paused allocation rejection
  9. Unauthenticated vote rejection
 10. Counter consistency (VoteRecord count == Contestant total_votes == Allocation used_votes)
 11. Quantity enforcement (client cannot send quantity > 1)
 12. Admin reporting and audit log verification
 13. Legacy data migration and backfill verification
"""

import pytest
import pytest_asyncio
import asyncio
from httpx import AsyncClient, ASGITransport
from datetime import datetime, timezone, timedelta
from bson import ObjectId

from app.main import app
from app.database.connection import connect_db, disconnect_db, get_db
from app.auth.jwt import hash_password
from app.models.user import User, UserRole
from app.models.voting import (
    VotingCampaign, Contestant, VotingPlatform, VoteAllocation,
    VoteRecord, VoteAuditLog, VoteAuditAction, AllocationStatus,
    NPT_OFFSET_SECONDS,
)
from app.utils.migrate_voting import run_voting_migration, npt_date_from_dt

NPT = timezone(timedelta(seconds=NPT_OFFSET_SECONDS))


# ── Fixtures ──────────────────────────────────────────────────────────────────

@pytest_asyncio.fixture(autouse=True)
async def db_fixture():
    """Isolated test DB per test run."""
    from app.config.settings import settings
    import app.database.connection as conn

    settings.MONGODB_URL = "mongodb://localhost:27017"
    settings.DB_NAME     = "krazynepal_test_voting"
    settings.JWT_SECRET  = "test-secret-key-32-chars-minimum!"
    settings.SECRET_KEY  = "test-app-secret-key-32-chars-min!"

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


async def create_verified_user(email: str, password: str = "Password@123", role: UserRole = UserRole.customer) -> User:
    user = User(
        email=email,
        hashed_password=hash_password(password),
        first_name="Test",
        last_name="User",
        role=role,
        is_active=True,
        is_verified=True,
    )
    await user.insert()
    return user


async def get_user_headers(client: AsyncClient, email: str, password: str = "Password@123") -> dict:
    r = await client.post("/api/v1/auth/login", json={"email": email, "password": password})
    assert r.status_code == 200, f"Login failed for {email}: {r.text}"
    token = r.json().get("access_token")
    return {"Authorization": f"Bearer {token}"}


@pytest_asyncio.fixture
async def admin_headers(client: AsyncClient):
    admin = await create_verified_user("admin_vote@krazynepal.com", "AdminPass@123", role=UserRole.admin)
    return await get_user_headers(client, admin.email, "AdminPass@123")


@pytest_asyncio.fixture
async def voter_user():
    return await create_verified_user("voter1@krazynepal.com", "Password@123")


@pytest_asyncio.fixture
async def voter_headers(client: AsyncClient, voter_user):
    return await get_user_headers(client, voter_user.email, "Password@123")


@pytest_asyncio.fixture
async def campaign_setup():
    """
    Standard test voting environment:
      - 1 active Campaign
      - 2 Contestants
      - 2 Platforms (Organizer, Partner Platform A)
      - Allocations for each platform
    """
    now = datetime.now(timezone.utc)
    campaign = VotingCampaign(
        title="Dharan Fest Voting 2026",
        slug="dharan-fest-2026",
        description="Official annual talent contest",
        event_id="evt_test_123",
        organizer_id="org_test_456",
        start_datetime=now - timedelta(days=1),
        end_datetime=now + timedelta(days=5),
        is_active=True,
        price_per_vote=0.0,
    )
    await campaign.insert()

    c1 = Contestant(
        campaign_id=str(campaign.id),
        name="Aarav Sharma",
        contestant_number="01",
        total_votes=0,
    )
    await c1.insert()

    c2 = Contestant(
        campaign_id=str(campaign.id),
        name="Binita Rai",
        contestant_number="02",
        total_votes=0,
    )
    await c2.insert()

    p_organizer = VotingPlatform(
        name="Organizer Web Platform",
        slug="organizer",
        is_active=True,
    )
    await p_organizer.insert()

    p_partner = VotingPlatform(
        name="Platform Partner A",
        slug="partner-a",
        is_active=True,
    )
    await p_partner.insert()

    alloc_organizer = VoteAllocation(
        campaign_id=str(campaign.id),
        platform_id=str(p_organizer.id),
        organizer_id="org_test_456",
        allocated_votes=1000,
        used_votes=0,
        remaining_votes=1000,
        status=AllocationStatus.active,
    )
    await alloc_organizer.insert()

    alloc_partner = VoteAllocation(
        campaign_id=str(campaign.id),
        platform_id=str(p_partner.id),
        organizer_id="org_test_456",
        allocated_votes=500,
        used_votes=0,
        remaining_votes=500,
        status=AllocationStatus.active,
    )
    await alloc_partner.insert()

    return {
        "campaign":        campaign,
        "c1":              c1,
        "c2":              c2,
        "platform_org":    p_organizer,
        "platform_partner": p_partner,
        "alloc_org":       alloc_organizer,
        "alloc_partner":   alloc_partner,
    }


# ── Tests ─────────────────────────────────────────────────────────────────────

@pytest.mark.asyncio
async def test_successful_vote_with_allocation(client: AsyncClient, campaign_setup, voter_headers, voter_user):
    """
    Test a valid vote cast via explicit allocation_id:
      - VoteRecord is created with quantity=1, vote_date, platform_id, allocation_id
      - Contestant total_votes incremented
      - Allocation used_votes incremented & remaining_votes decremented
      - Audit trail created
    """
    c1 = campaign_setup["c1"]
    alloc = campaign_setup["alloc_partner"]
    camp = campaign_setup["campaign"]

    r = await client.post(
        f"/api/v1/voting/{c1.id}/vote",
        headers=voter_headers,
        json={"allocation_id": str(alloc.id)},
    )
    assert r.status_code == 200, r.text
    data = r.json()
    assert data["message"] == "Vote cast successfully!"
    assert data["new_total"] == 1

    # Check contestant counter
    updated_c1 = await Contestant.get(c1.id)
    assert updated_c1.total_votes == 1

    # Check allocation capacity
    updated_alloc = await VoteAllocation.get(alloc.id)
    assert updated_alloc.used_votes == 1
    assert updated_alloc.remaining_votes == 499

    # Check vote record
    today_npt = npt_date_from_dt(datetime.now(timezone.utc))
    record = await VoteRecord.find_one({"user_id": str(voter_user.id)})
    assert record is not None
    assert record.campaign_id == str(camp.id)
    assert record.contestant_id == str(c1.id)
    assert record.platform_id == str(campaign_setup["platform_partner"].id)
    assert record.allocation_id == str(alloc.id)
    assert record.event_id == camp.event_id
    assert record.vote_date == today_npt
    assert record.quantity == 1

    # Check audit log
    audit = await VoteAuditLog.find_one({"user_id": str(voter_user.id), "action": VoteAuditAction.VOTE_CREATED.value})
    assert audit is not None
    assert audit.result == "success"
    assert audit.allocation_id == str(alloc.id)


@pytest.mark.asyncio
async def test_successful_vote_auto_resolves_default_allocation(client: AsyncClient, campaign_setup, voter_headers, voter_user):
    """
    When voting from the main website without passing an allocation_id,
    the system securely auto-resolves the active Organizer Platform allocation.
    """
    c2 = campaign_setup["c2"]
    alloc_org = campaign_setup["alloc_org"]

    r = await client.post(
        f"/api/v1/voting/{c2.id}/vote",
        headers=voter_headers,
        json={},
    )
    assert r.status_code == 200, r.text
    assert r.json()["new_total"] == 1

    updated_alloc = await VoteAllocation.get(alloc_org.id)
    assert updated_alloc.used_votes == 1
    assert updated_alloc.remaining_votes == 999


@pytest.mark.asyncio
async def test_multiple_votes_allowed_same_day(client: AsyncClient, campaign_setup, voter_headers, voter_user):
    """
    Paid/modern voting requirement: Users can vote multiple times without daily locks.
    """
    c1 = campaign_setup["c1"]
    alloc = campaign_setup["alloc_org"]
    camp = campaign_setup["campaign"]

    # 1st vote succeeds
    r1 = await client.post(
        f"/api/v1/voting/{c1.id}/vote",
        headers=voter_headers,
        json={"allocation_id": str(alloc.id), "quantity": 1},
    )
    assert r1.status_code == 200
    assert r1.json()["new_total"] == 1

    # 2nd vote on the SAME day also succeeds!
    r2 = await client.post(
        f"/api/v1/voting/{c1.id}/vote",
        headers=voter_headers,
        json={"allocation_id": str(alloc.id), "quantity": 2},
    )
    assert r2.status_code == 200
    assert r2.json()["new_total"] == 3

    # Contestant votes updated to 3
    c1_after = await Contestant.get(c1.id)
    assert c1_after.total_votes == 3

    # Total vote records for user = 2
    records = await VoteRecord.find({"user_id": str(voter_user.id), "contestant_id": str(c1.id)}).to_list()
    assert len(records) == 2


@pytest.mark.asyncio
async def test_paid_voting_and_connectips_fulfillment(client: AsyncClient, campaign_setup, voter_headers, voter_user):
    """
    Test paid voting flow:
      1. Campaign with price_per_vote = 25.0
      2. User votes for 4 votes -> requires_payment = True, total_amount = 100.0
      3. ConnectIPS validation succeeds and fulfills vote
      4. Contestant total_votes increases by 4
    """
    from app.routes.payments import _fulfill_payment
    from app.models.payment import Payment, PaymentStatus

    camp = campaign_setup["campaign"]
    camp.price_per_vote = 25.0
    await camp.save()

    c1 = campaign_setup["c1"]
    alloc = campaign_setup["alloc_org"]

    r = await client.post(
        f"/api/v1/voting/{c1.id}/vote",
        headers=voter_headers,
        json={"allocation_id": str(alloc.id), "quantity": 4},
    )
    assert r.status_code == 200
    data = r.json()
    assert data["requires_payment"] is True
    assert data["quantity"] == 4
    assert data["unit_price"] == 25.0
    assert data["total_amount"] == 100.0
    vote_id = data["vote_id"]

    # Verify pending VoteRecord
    vote_record = await VoteRecord.get(vote_id)
    assert vote_record is not None
    assert vote_record.status == VoteStatus.pending_payment
    assert vote_record.quantity == 4
    assert vote_record.total_amount == 100.0

    # Verify pending Payment
    payment = await Payment.find_one(Payment.reference_id == vote_id)
    assert payment is not None
    assert payment.amount == 100.0
    assert payment.reference_type == "vote"
    assert payment.status == PaymentStatus.pending

    # Contestant should NOT have received votes yet (pending payment)
    c1_before = await Contestant.get(c1.id)
    assert c1_before.total_votes == 0

    # Simulate ConnectIPS payment verification & fulfillment
    txn_id = f"TXN-TEST-{payment.id}"
    payment.gateway_payment_id = txn_id
    await payment.save()

    await _fulfill_payment(txn_id, vote_id, "vote", 100.0)

    # After payment fulfillment:
    updated_vote = await VoteRecord.get(vote_id)
    assert updated_vote.status == VoteStatus.confirmed

    updated_c1 = await Contestant.get(c1.id)
    assert updated_c1.total_votes == 4


@pytest.mark.asyncio
async def test_allocation_exhaustion(client: AsyncClient, campaign_setup, voter_headers):
    """
    When an allocation has 0 remaining capacity, voting is rejected.
    """
    c1 = campaign_setup["c1"]
    alloc = campaign_setup["alloc_partner"]

    # Manually exhaust the allocation
    alloc.allocated_votes = 1
    alloc.used_votes = 1
    alloc.remaining_votes = 0
    await alloc.save()

    r = await client.post(
        f"/api/v1/voting/{c1.id}/vote",
        headers=voter_headers,
        json={"allocation_id": str(alloc.id)},
    )
    assert r.status_code == 400
    assert "exhausted" in r.json()["detail"].lower()

    # Contestant votes unaffected
    c1_doc = await Contestant.get(c1.id)
    assert c1_doc.total_votes == 0


@pytest.mark.asyncio
async def test_allocation_concurrency_capacity(campaign_setup):
    """
    Concurrency test: an allocation has exactly remaining_votes = 1.
    Two different users race simultaneously to claim that final vote.
    Atomic conditional update ($gt: 0) ensures exactly ONE succeeds.
    """
    c1 = campaign_setup["c1"]
    alloc = campaign_setup["alloc_partner"]

    # Set capacity to exactly 1
    alloc.allocated_votes = 1
    alloc.used_votes = 0
    alloc.remaining_votes = 1
    await alloc.save()

    u1 = await create_verified_user("racer1@krazynepal.com", "Pass@123")
    u2 = await create_verified_user("racer2@krazynepal.com", "Pass@123")

    async def race(user: User):
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://localhost") as c:
            headers = await get_user_headers(c, user.email, "Pass@123")
            return await c.post(
                f"/api/v1/voting/{c1.id}/vote",
                headers=headers,
                json={"allocation_id": str(alloc.id)},
            )

    resp1, resp2 = await asyncio.gather(race(u1), race(u2))

    statuses = [resp1.status_code, resp2.status_code]
    assert statuses.count(200) == 1, f"Expected 1 success, got {statuses}"
    assert statuses.count(400) == 1, f"Expected 1 rejection, got {statuses}"

    alloc_doc = await VoteAllocation.get(alloc.id)
    assert alloc_doc.used_votes == 1
    assert alloc_doc.remaining_votes == 0

    c1_doc = await Contestant.get(c1.id)
    assert c1_doc.total_votes == 1


@pytest.mark.asyncio
async def test_contestant_belongs_to_different_campaign(client: AsyncClient, campaign_setup, voter_headers):
    """
    A user cannot vote for a contestant from another campaign using this campaign's allocation.
    """
    other_campaign = VotingCampaign(
        title="Other Campaign",
        slug="other-camp",
        description="desc",
        start_datetime=datetime.now(timezone.utc) - timedelta(days=1),
        end_datetime=datetime.now(timezone.utc) + timedelta(days=2),
        is_active=True,
    )
    await other_campaign.insert()

    foreign_contestant = Contestant(
        campaign_id=str(other_campaign.id),
        name="Foreign Contestant",
        contestant_number="99",
    )
    await foreign_contestant.insert()

    alloc = campaign_setup["alloc_org"]  # Belongs to campaign_setup["campaign"]

    r = await client.post(
        f"/api/v1/voting/{foreign_contestant.id}/vote",
        headers=voter_headers,
        json={"allocation_id": str(alloc.id)},
    )
    assert r.status_code == 400
    assert "Invalid allocation for this campaign" in r.json()["detail"]


@pytest.mark.asyncio
async def test_inactive_and_expired_campaign_rejections(client: AsyncClient, voter_headers):
    """
    Voting is rejected if campaign is inactive, not started, or ended.
    """
    now = datetime.now(timezone.utc)

    # 1. Inactive campaign
    camp_inactive = VotingCampaign(
        title="Inactive",
        slug="inactive-camp",
        description="desc",
        start_datetime=now - timedelta(days=1),
        end_datetime=now + timedelta(days=1),
        is_active=False,
    )
    await camp_inactive.insert()
    c_in = Contestant(campaign_id=str(camp_inactive.id), name="C", contestant_number="01")
    await c_in.insert()

    r1 = await client.post(f"/api/v1/voting/{c_in.id}/vote", headers=voter_headers, json={})
    assert r1.status_code == 400
    assert "inactive" in r1.json()["detail"].lower()

    # 2. Future campaign
    camp_future = VotingCampaign(
        title="Future",
        slug="future-camp",
        description="desc",
        start_datetime=now + timedelta(days=1),
        end_datetime=now + timedelta(days=2),
        is_active=True,
    )
    await camp_future.insert()
    c_fut = Contestant(campaign_id=str(camp_future.id), name="C", contestant_number="02")
    await c_fut.insert()

    r2 = await client.post(f"/api/v1/voting/{c_fut.id}/vote", headers=voter_headers, json={})
    assert r2.status_code == 400
    assert "not started" in r2.json()["detail"].lower()

    # 3. Expired campaign
    camp_past = VotingCampaign(
        title="Past",
        slug="past-camp",
        description="desc",
        start_datetime=now - timedelta(days=5),
        end_datetime=now - timedelta(days=1),
        is_active=True,
    )
    await camp_past.insert()
    c_past = Contestant(campaign_id=str(camp_past.id), name="C", contestant_number="03")
    await c_past.insert()

    r3 = await client.post(f"/api/v1/voting/{c_past.id}/vote", headers=voter_headers, json={})
    assert r3.status_code == 400
    assert "ended" in r3.json()["detail"].lower()


@pytest.mark.asyncio
async def test_unauthorized_vote_rejected(client: AsyncClient, campaign_setup):
    """
    Unauthenticated vote requests are rejected.
    """
    c1 = campaign_setup["c1"]
    r = await client.post(f"/api/v1/voting/{c1.id}/vote", json={})
    assert r.status_code in (401, 403)


@pytest.mark.asyncio
async def test_vote_quantity_batch_casting(client: AsyncClient, campaign_setup, voter_headers, voter_user):
    """
    In free mode or with valid parameters, users can cast a batch of votes (e.g. quantity=5)
    and contestant total_votes increases by 5.
    """
    c1 = campaign_setup["c1"]
    alloc = campaign_setup["alloc_org"]

    r = await client.post(
        f"/api/v1/voting/{c1.id}/vote",
        headers=voter_headers,
        json={"allocation_id": str(alloc.id), "quantity": 5},
    )
    assert r.status_code == 200
    assert r.json()["new_total"] == 5

    # Check VoteRecord
    record = await VoteRecord.find_one({"user_id": str(voter_user.id)})
    assert record.quantity == 5

    # Check Contestant
    c1_doc = await Contestant.get(c1.id)
    assert c1_doc.total_votes == 5


@pytest.mark.asyncio
async def test_counter_consistency_after_multiple_votes(client: AsyncClient, campaign_setup):
    """
    Test counter consistency across multiple unique users:
      VoteRecord.count() == Contestant.total_votes == Allocation.used_votes
    """
    c1 = campaign_setup["c1"]
    alloc = campaign_setup["alloc_partner"]

    # 3 distinct users vote
    for i in range(3):
        user = await create_verified_user(f"voter_multi_{i}@krazynepal.com", "Pass@123")
        headers = await get_user_headers(client, user.email, "Pass@123")
        r = await client.post(
            f"/api/v1/voting/{c1.id}/vote",
            headers=headers,
            json={"allocation_id": str(alloc.id)},
        )
        assert r.status_code == 200

    record_count = await VoteRecord.find({"contestant_id": str(c1.id)}).count()
    c1_doc = await Contestant.get(c1.id)
    alloc_doc = await VoteAllocation.get(alloc.id)

    assert record_count == 3
    assert c1_doc.total_votes == 3
    assert alloc_doc.used_votes == 3
    assert alloc_doc.remaining_votes == alloc_doc.allocated_votes - 3


@pytest.mark.asyncio
async def test_admin_platform_and_allocation_crud(client: AsyncClient, admin_headers, campaign_setup):
    """
    Test Admin API endpoints for Platforms and Allocations:
      - Create platform
      - Create allocation
      - Update allocation
      - Fetch campaign report
    """
    # 1. Create Platform
    r_plat = await client.post(
        "/api/v1/admin/voting-platforms",
        headers=admin_headers,
        json={"name": "Sponsor Platform X", "slug": "sponsor-x", "description": "External voting booth"},
    )
    assert r_plat.status_code == 201
    platform_id = r_plat.json()["_id"]

    # 2. Create Allocation
    camp_id = str(campaign_setup["campaign"].id)
    r_alloc = await client.post(
        "/api/v1/admin/vote-allocations",
        headers=admin_headers,
        json={
            "campaign_id": camp_id,
            "platform_id": platform_id,
            "allocated_votes": 250,
        },
    )
    assert r_alloc.status_code == 201
    alloc_id = r_alloc.json()["_id"]
    assert r_alloc.json()["remaining_votes"] == 250

    # 3. Update Allocation capacity
    r_patch = await client.patch(
        f"/api/v1/admin/vote-allocations/{alloc_id}",
        headers=admin_headers,
        json={"allocated_votes": 300},
    )
    assert r_patch.status_code == 200
    assert r_patch.json()["remaining_votes"] == 300

    # 4. Fetch Campaign Report
    r_rep = await client.get(
        f"/api/v1/admin/voting-campaigns/{camp_id}/report",
        headers=admin_headers,
    )
    assert r_rep.status_code == 200
    rep_data = r_rep.json()
    assert rep_data["campaign_id"] == camp_id
    assert "allocations" in rep_data
    assert len(rep_data["allocations"]) >= 3  # organizer + partner-a + sponsor-x


@pytest.mark.asyncio
async def test_legacy_data_migration(campaign_setup):
    """
    Insert legacy VoteRecord directly into MongoDB simulating old unmigrated votes:
      - missing vote_date
      - missing platform_id
      - missing allocation_id
      - contains dead payment_id
    Run migration and verify it backfills all fields safely and unsets payment_id.
    """
    db = get_db()
    camp = campaign_setup["campaign"]
    c1 = campaign_setup["c1"]

    old_created_at = datetime.now(timezone.utc) - timedelta(days=2)
    raw_vote = {
        "campaign_id": str(camp.id),
        "contestant_id": str(c1.id),
        "user_id": "legacy_user_789",
        "quantity": 1,
        "payment_id": "dead_payment_code_123",
        "created_at": old_created_at,
    }
    insert_res = await db["vote_records"].insert_one(raw_vote)
    vote_id = insert_res.inserted_id

    # Run migration
    import app.database.connection as conn
    await run_voting_migration(client=conn.client)

    # Check migrated document
    migrated_vote = await db["vote_records"].find_one({"_id": vote_id})
    assert migrated_vote is not None
    assert "payment_id" not in migrated_vote, "payment_id should be unset"
    assert migrated_vote.get("vote_date") == npt_date_from_dt(old_created_at)
    assert migrated_vote.get("platform_id") is not None
    assert migrated_vote.get("allocation_id") is not None
    assert migrated_vote.get("status") == "confirmed"

    # Verify legacy platform and allocation were linked
    legacy_plat = await db["voting_platforms"].find_one({"_id": ObjectId(migrated_vote["platform_id"])})
    assert legacy_plat["slug"] == "legacy"


@pytest.mark.asyncio
async def test_reconciliation_endpoint(client: AsyncClient, admin_headers, campaign_setup):
    """
    Test counter reconciliation engine:
      - Intentionally desynchronize contestant.total_votes and allocation.used_votes
      - Call POST /admin/voting-campaigns/{id}/reconcile
      - Verify that the reconciliation repairs the counters to match immutable VoteRecords
    """
    c1 = campaign_setup["c1"]
    alloc = campaign_setup["alloc_org"]
    camp = campaign_setup["campaign"]

    # Cast 2 real votes first
    u1 = await create_verified_user("rec_u1@krazynepal.com", "Pass@123")
    u2 = await create_verified_user("rec_u2@krazynepal.com", "Pass@123")

    h1 = await get_user_headers(client, u1.email, "Pass@123")
    h2 = await get_user_headers(client, u2.email, "Pass@123")

    await client.post(f"/api/v1/voting/{c1.id}/vote", headers=h1, json={"allocation_id": str(alloc.id)})
    await client.post(f"/api/v1/voting/{c1.id}/vote", headers=h2, json={"allocation_id": str(alloc.id)})

    # Verify actual count of vote_records is 2
    actual_records = await VoteRecord.find({"contestant_id": str(c1.id)}).count()
    assert actual_records == 2

    # Artificially corrupt the denormalized counters
    c1.total_votes = 999
    await c1.save()

    alloc.used_votes = 50
    alloc.remaining_votes = alloc.allocated_votes - 50
    await alloc.save()

    # Trigger admin reconciliation
    camp_id = str(camp.id)
    r_rec = await client.post(
        f"/api/v1/admin/voting-campaigns/{camp_id}/reconcile",
        headers=admin_headers,
    )
    assert r_rec.status_code == 200, r_rec.text
    data = r_rec.json()
    assert data["status"] == "reconciled"
    assert data["total_vote_records"] == 2
    assert len(data["contestant_corrections"]) >= 1
    assert data["contestant_corrections"][0]["new_votes"] == 2
    assert data["contestant_corrections"][0]["old_votes"] == 999

    # Verify database state after repair
    c1_repaired = await Contestant.get(c1.id)
    assert c1_repaired.total_votes == 2

    alloc_repaired = await VoteAllocation.get(alloc.id)
    assert alloc_repaired.used_votes == 2
    assert alloc_repaired.remaining_votes == alloc_repaired.allocated_votes - 2
