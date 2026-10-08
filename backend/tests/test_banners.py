import pytest
import pytest_asyncio
from httpx import AsyncClient, ASGITransport

from app.main import app
from app.database.connection import connect_db, disconnect_db
from app.auth.jwt import hash_password
from app.models.user import User, UserRole


@pytest_asyncio.fixture(autouse=True)
async def db():
    from app.config.settings import settings
    import app.database.connection as conn

    settings.MONGODB_URL = "mongodb://localhost:27017"
    settings.DB_NAME = "krazynepal_test_banners"
    settings.JWT_SECRET = "test-secret-key-32-chars-minimum!"
    settings.SECRET_KEY = "test-app-secret"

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
async def admin_headers(client: AsyncClient):
    email = "admin_banner@krazynepal.com"
    existing = await User.find_one(User.email == email)
    if not existing:
        user = User(
            email=email,
            hashed_password=hash_password("Admin@1234"),
            first_name="Admin",
            last_name="Banner",
            role=UserRole.admin,
            is_active=True,
            is_verified=True,
        )
        await user.insert()
    r = await client.post("/api/v1/auth/login", json={"email": email, "password": "Admin@1234"})
    token = r.json().get("access_token", "")
    return {"Authorization": f"Bearer {token}"}


@pytest.mark.asyncio
async def test_hero_banners_lifecycle(client: AsyncClient, admin_headers: dict):
    # 1. Public endpoint starts empty with default interval = 5
    r = await client.get("/api/v1/banners")
    assert r.status_code == 200
    data = r.json()
    assert data["banners"] == []
    assert data["interval"] == 5

    # 2. Admin creates Banner A (Priority 1)
    res_a = await client.post(
        "/api/v1/banners/admin",
        json={
            "title": "Welcome to Krazy Nepal",
            "subtitle": "Discover events and celebration venues",
            "eyebrow": "Grand Festival",
            "image_url": "https://example.com/banner1.jpg",
            "cta_text": "Explore Events",
            "cta_link": "/events",
            "priority": 1,
            "is_active": True,
        },
        headers=admin_headers,
    )
    assert res_a.status_code == 201
    banner_a = res_a.json()["banner"]
    assert banner_a["title"] == "Welcome to Krazy Nepal"
    b_a_id = banner_a["id"]

    # 3. Admin creates Banner B (Priority 10 - higher)
    res_b = await client.post(
        "/api/v1/banners/admin",
        json={
            "title": "Mega Party Palaces",
            "image_url": "https://example.com/banner2.jpg",
            "priority": 10,
            "is_active": True,
        },
        headers=admin_headers,
    )
    assert res_b.status_code == 201
    banner_b = res_b.json()["banner"]
    b_b_id = banner_b["id"]

    # 4. Public endpoint lists active banners sorted by priority descending (B then A)
    r_pub = await client.get("/api/v1/banners")
    assert r_pub.status_code == 200
    pub_list = r_pub.json()["banners"]
    assert len(pub_list) == 2
    assert pub_list[0]["id"] == b_b_id
    assert pub_list[1]["id"] == b_a_id

    # 5. Admin updates interval to 8 seconds
    res_int = await client.patch(
        "/api/v1/banners/admin/interval",
        json={"interval": 8},
        headers=admin_headers,
    )
    assert res_int.status_code == 200
    assert res_int.json()["interval"] == 8

    # 6. Verify public endpoint returns updated interval
    r_pub_updated = await client.get("/api/v1/banners")
    assert r_pub_updated.json()["interval"] == 8

    # 7. Admin pauses Banner B
    res_pause = await client.patch(
        f"/api/v1/banners/admin/{b_b_id}",
        json={"is_active": False},
        headers=admin_headers,
    )
    assert res_pause.status_code == 200
    assert res_pause.json()["banner"]["is_active"] is False

    # 8. Public endpoint now only returns Banner A
    r_pub_paused = await client.get("/api/v1/banners")
    assert len(r_pub_paused.json()["banners"]) == 1
    assert r_pub_paused.json()["banners"][0]["id"] == b_a_id

    # 9. Admin deletes Banner A
    res_del = await client.delete(
        f"/api/v1/banners/admin/{b_a_id}",
        headers=admin_headers,
    )
    assert res_del.status_code == 200

    # 10. Admin list now contains only Banner B (paused)
    res_admin_list = await client.get("/api/v1/banners/admin", headers=admin_headers)
    assert res_admin_list.status_code == 200
    admin_list = res_admin_list.json()["banners"]
    assert len(admin_list) == 1
    assert admin_list[0]["id"] == b_b_id
