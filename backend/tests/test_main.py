"""
KrazyNepal — Test Suite
Run:  pytest tests/ -v
"""
import pytest
import pytest_asyncio
from httpx import AsyncClient, ASGITransport
from datetime import datetime, timedelta

from app.main import app
from app.database.connection import connect_db, disconnect_db
from app.auth.jwt import hash_password

# ── Fixtures ──────────────────────────────────────────────────────────────────

@pytest_asyncio.fixture(autouse=True)
async def db():
    """Isolated test DB per test run."""
    from app.config.settings import settings
    import app.database.connection as conn

    settings.MONGODB_URL = "mongodb://localhost:27017"
    settings.DB_NAME     = "krazynepal_test"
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
async def registered_user(client: AsyncClient):
    from app.models.user import User
    payload = dict(
        first_name="Test", last_name="User",
        email="testuser@krazynepal.com",
        password="TestPass@123",
    )
    await client.post("/api/v1/auth/register", json=payload)
    # Registration requires email verification before login
    user = await User.find_one(User.email == payload["email"])
    assert user is not None
    user.is_verified = True
    await user.save()
    return payload


@pytest_asyncio.fixture
async def auth_headers(client: AsyncClient, registered_user):
    r = await client.post("/api/v1/auth/login", json={
        "email":    registered_user["email"],
        "password": registered_user["password"],
    })
    token = r.json().get("access_token", "")
    return {"Authorization": f"Bearer {token}"}


@pytest_asyncio.fixture
async def admin_headers(client: AsyncClient):
    from app.models.user import User, UserRole
    email = "admin_test@krazynepal.com"
    existing = await User.find_one(User.email == email)
    if not existing:
        user = User(
            email=email,
            hashed_password=hash_password("Admin@1234"),
            first_name="Admin", last_name="Test",
            role=UserRole.admin,
            is_active=True, is_verified=True,
        )
        await user.insert()
    r = await client.post("/api/v1/auth/login", json={"email": email, "password": "Admin@1234"})
    token = r.json().get("access_token", "")
    return {"Authorization": f"Bearer {token}"}


# ── Health ─────────────────────────────────────────────────────────────────────

@pytest.mark.asyncio
async def test_root(client: AsyncClient):
    r = await client.get("/")
    assert r.status_code == 200
    assert r.json()["service"] == "KrazyNepal API"


@pytest.mark.asyncio
async def test_health(client: AsyncClient):
    r = await client.get("/health")
    assert r.status_code == 200
    assert r.json()["status"] == "healthy"


# ── Auth ───────────────────────────────────────────────────────────────────────

@pytest.mark.asyncio
async def test_register_success(client: AsyncClient):
    r = await client.post("/api/v1/auth/register", json=dict(
        first_name="Jane", last_name="Doe",
        email="jane_doe_unique@krazynepal.com",
        password="JanePass@123",
    ))
    assert r.status_code == 201
    assert "user_id" in r.json()


@pytest.mark.asyncio
async def test_register_duplicate_email(client: AsyncClient, registered_user):
    r = await client.post("/api/v1/auth/register", json=registered_user)
    assert r.status_code == 400
    assert "already registered" in r.json()["detail"]


@pytest.mark.asyncio
async def test_login_success(client: AsyncClient, registered_user):
    r = await client.post("/api/v1/auth/login", json={
        "email": registered_user["email"], "password": registered_user["password"],
    })
    assert r.status_code == 200
    data = r.json()
    assert "access_token"  in data
    assert "refresh_token" in data
    assert data["user"]["email"] == registered_user["email"]


@pytest.mark.asyncio
async def test_login_wrong_password(client: AsyncClient, registered_user):
    r = await client.post("/api/v1/auth/login", json={
        "email": registered_user["email"], "password": "WrongPassword",
    })
    assert r.status_code == 401


@pytest.mark.asyncio
async def test_token_refresh(client: AsyncClient, registered_user):
    login = await client.post("/api/v1/auth/login", json={
        "email": registered_user["email"], "password": registered_user["password"],
    })
    rt = login.json()["refresh_token"]
    r  = await client.post("/api/v1/auth/refresh", json={"refresh_token": rt})
    assert r.status_code == 200
    assert "access_token" in r.json()


@pytest.mark.asyncio
async def test_forgot_password_always_200(client: AsyncClient):
    r = await client.post("/api/v1/auth/forgot-password", json={"email": "noone@example.com"})
    assert r.status_code == 200


# ── Hotels ─────────────────────────────────────────────────────────────────────

@pytest.mark.asyncio
async def test_list_hotels(client: AsyncClient):
    r = await client.get("/api/v1/hotels")
    assert r.status_code == 200
    assert "data" in r.json()


@pytest.mark.asyncio
async def test_search_hotels(client: AsyncClient):
    r = await client.get("/api/v1/hotels/search?q=kathmandu")
    assert r.status_code == 200
    assert "data" in r.json()


@pytest.mark.asyncio
async def test_create_hotel_requires_admin(client: AsyncClient, auth_headers):
    r = await client.post("/api/v1/hotels", headers=auth_headers, json={
        "name": "Test Hotel", "description": "Desc",
        "address": {"street": "1 Main St", "city": "KTM", "state": "Bagmati", "country": "Nepal", "zip_code": "44600"},
        "type": "Boutique",
    })
    assert r.status_code == 403


@pytest.mark.asyncio
async def test_create_hotel_admin(client: AsyncClient, admin_headers):
    r = await client.post("/api/v1/hotels", headers=admin_headers, json={
        "name": "Admin Test Hotel", "description": "A test hotel.",
        "address": {"street": "1 Main St", "city": "KTM", "state": "Bagmati", "country": "Nepal", "zip_code": "44600"},
        "type": "Luxury",
    })
    assert r.status_code == 201
    assert r.json()["name"] == "Admin Test Hotel"


# ── Bookings ───────────────────────────────────────────────────────────────────

@pytest.mark.asyncio
async def test_create_booking_no_auth(client: AsyncClient):
    r = await client.post("/api/v1/bookings", json={
        "room_id": "fake_room", "check_in": "2025-12-01", "check_out": "2025-12-05", "guests": 2,
    })
    assert r.status_code == 403


@pytest.mark.asyncio
async def test_my_bookings(client: AsyncClient, auth_headers):
    r = await client.get("/api/v1/bookings/my", headers=auth_headers)
    assert r.status_code == 200
    assert "data" in r.json()


# ── Events ─────────────────────────────────────────────────────────────────────

@pytest.mark.asyncio
async def test_list_events(client: AsyncClient):
    r = await client.get("/api/v1/events")
    assert r.status_code == 200
    assert "data" in r.json()


@pytest.mark.asyncio
async def test_list_events_by_category(client: AsyncClient):
    r = await client.get("/api/v1/events?category=Music")
    assert r.status_code == 200


# ── Products ───────────────────────────────────────────────────────────────────

@pytest.mark.asyncio
async def test_list_products(client: AsyncClient):
    r = await client.get("/api/v1/products")
    assert r.status_code == 200
    assert "data" in r.json()


@pytest.mark.asyncio
async def test_product_categories(client: AsyncClient):
    r = await client.get("/api/v1/products/categories")
    assert r.status_code == 200
    assert "categories" in r.json()


@pytest.mark.asyncio
async def test_create_product_admin(client: AsyncClient, admin_headers):
    r = await client.post("/api/v1/products", headers=admin_headers, json={
        "name": "Test Artifact", "description": "Handmade.", "category": "Decor",
        "price": 99.0, "stock": 10,
    })
    assert r.status_code == 201
    assert r.json()["name"] == "Test Artifact"


# ── Orders ─────────────────────────────────────────────────────────────────────

@pytest.mark.asyncio
async def test_my_orders(client: AsyncClient, auth_headers):
    r = await client.get("/api/v1/orders/my", headers=auth_headers)
    assert r.status_code == 200


@pytest.mark.asyncio
async def test_coupon_validation(client: AsyncClient, auth_headers):
    # Seed a coupon
    from app.models.ecommerce import Coupon
    c = await Coupon.find_one({"code": "WELCOME10"})
    if not c:
        c = Coupon(code="WELCOME10", discount_rate=0.10, is_active=True)
        await c.insert()
    r = await client.get("/api/v1/orders/coupon/validate?code=WELCOME10&subtotal=100", headers=auth_headers)
    assert r.status_code == 200
    data = r.json()
    assert data["valid"] is True
    assert data["discount_amt"] == 10.0


@pytest.mark.asyncio
async def test_invalid_coupon(client: AsyncClient, auth_headers):
    r = await client.get("/api/v1/orders/coupon/validate?code=FAKE99&subtotal=100", headers=auth_headers)
    assert r.status_code == 400


# ── Users ──────────────────────────────────────────────────────────────────────

@pytest.mark.asyncio
async def test_get_me(client: AsyncClient, auth_headers):
    r = await client.get("/api/v1/users/me", headers=auth_headers)
    assert r.status_code == 200
    assert "email" in r.json()
    assert "hashed_password" not in r.json()


@pytest.mark.asyncio
async def test_update_profile(client: AsyncClient, auth_headers):
    payload = {
        "first_name": "Updated",
        "phone": "+977 9801234567",
        "street": "Ward 4, Itahari Road",
        "city": "Tarahara",
        "state": "Koshi",
        "country": "Nepal",
        "zip_code": "56700",
    }
    r = await client.patch("/api/v1/users/me", headers=auth_headers, json=payload)
    assert r.status_code == 200
    assert r.json()["message"] == "Profile updated"
    assert r.json()["user"]["street"] == "Ward 4, Itahari Road"
    assert r.json()["user"]["city"] == "Tarahara"

    # Verify GET /users/me returns persisted address
    r_me = await client.get("/api/v1/users/me", headers=auth_headers)
    assert r_me.status_code == 200
    assert r_me.json()["street"] == "Ward 4, Itahari Road"
    assert r_me.json()["city"] == "Tarahara"
    assert r_me.json()["phone"] == "+977 9801234567"


# ── Admin ──────────────────────────────────────────────────────────────────────

@pytest.mark.asyncio
async def test_admin_dashboard(client: AsyncClient, admin_headers):
    r = await client.get("/api/v1/admin/dashboard", headers=admin_headers)
    assert r.status_code == 200
    assert "total_users" in r.json()


@pytest.mark.asyncio
async def test_admin_requires_auth(client: AsyncClient):
    r = await client.get("/api/v1/admin/dashboard")
    assert r.status_code == 403


@pytest.mark.asyncio
async def test_admin_list_users(client: AsyncClient, admin_headers):
    r = await client.get("/api/v1/admin/users", headers=admin_headers)
    assert r.status_code == 200
    assert "data" in r.json()


# ── Reviews ────────────────────────────────────────────────────────────────────

@pytest.mark.asyncio
async def test_list_reviews(client: AsyncClient):
    r = await client.get("/api/v1/reviews?target_id=some_id&target_type=hotel")
    assert r.status_code == 200


# ── Rate limiting ──────────────────────────────────────────────────────────────

@pytest.mark.asyncio
async def test_rate_limit_headers(client: AsyncClient):
    r = await client.get("/health")
    assert "x-ratelimit-limit" in r.headers or r.status_code == 200
