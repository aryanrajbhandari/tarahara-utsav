"""
TaraHarAutsav — Authentication, User Registration & Verification Test Suite
Tests: Customer/Owner Registration, Email Verification, Resend Verification,
Login, Token Refresh, Password Reset & Security Protections.
"""

import pytest
import pytest_asyncio
from httpx import AsyncClient, ASGITransport
from datetime import datetime, timedelta, timezone

from app.main import app
from app.database.connection import connect_db, disconnect_db
from app.models.user import User, UserRole
from app.auth.jwt import hash_password, create_verification_token, create_reset_token


@pytest_asyncio.fixture(autouse=True)
async def db():
    """Isolated test DB per test run."""
    from app.config.settings import settings
    import app.database.connection as conn

    settings.MONGODB_URL = "mongodb://localhost:27017"
    settings.DB_NAME     = "taraharautsav_test_auth"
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


@pytest.mark.asyncio
async def test_customer_registration_and_email_verification_flow(client: AsyncClient):
    # 1. Register customer
    reg_payload = {
        "first_name": "Sita",
        "last_name": "Sharma",
        "email": "sita@example.com",
        "password": "SecurePassword@123",
        "role": "customer",
    }
    r_reg = await client.post("/api/v1/auth/register", json=reg_payload)
    assert r_reg.status_code == 201
    assert "verify your email" in r_reg.json()["message"].lower()

    # User in DB should have is_verified = False and a valid token
    user = await User.find_one(User.email == reg_payload["email"])
    assert user is not None
    assert user.is_verified is False
    assert user.is_approved is True
    assert user.verify_token is not None

    # 2. Login BEFORE verification should be rejected
    r_login_unverified = await client.post("/api/v1/auth/login", json={
        "email": reg_payload["email"],
        "password": reg_payload["password"],
    })
    assert r_login_unverified.status_code == 400
    assert "not verified" in r_login_unverified.json()["detail"].lower()

    # 3. Verify Email via GET /auth/verify-email or POST /auth/verify-email
    r_verify = await client.post("/api/v1/auth/verify-email", json={"token": user.verify_token})
    assert r_verify.status_code == 200
    assert "verified" in r_verify.json()["message"].lower()

    # User in DB should now be verified and token cleared
    user_verified = await User.get(user.id)
    assert user_verified.is_verified is True
    assert user_verified.verify_token is None

    # Re-using the token returns 400 with clear explanation
    r_verify_again = await client.post("/api/v1/auth/verify-email", json={"token": user.verify_token or "consumed-token"})
    assert r_verify_again.status_code == 400

    # 4. Login AFTER verification should succeed
    r_login_success = await client.post("/api/v1/auth/login", json={
        "email": reg_payload["email"],
        "password": reg_payload["password"],
    })
    assert r_login_success.status_code == 200
    data = r_login_success.json()
    assert "access_token" in data
    assert "refresh_token" in data
    assert data["user"]["email"] == reg_payload["email"]


@pytest.mark.asyncio
async def test_resend_verification_email(client: AsyncClient):
    # Register user
    reg_payload = {
        "first_name": "Hari",
        "last_name": "Thapa",
        "email": "hari@example.com",
        "password": "Password@123",
    }
    await client.post("/api/v1/auth/register", json=reg_payload)
    user_initial = await User.find_one(User.email == reg_payload["email"])
    old_token = user_initial.verify_token

    # Resend verification
    r_resend = await client.post("/api/v1/auth/resend-verification", json={"email": reg_payload["email"]})
    assert r_resend.status_code == 200

    user_updated = await User.get(user_initial.id)
    new_token = user_updated.verify_token
    assert new_token != old_token

    # Verify with new token
    r_verify = await client.get(f"/api/v1/auth/verify-email?token={new_token}")
    assert r_verify.status_code == 200


@pytest.mark.asyncio
async def test_hotel_owner_registration_and_approval_gate(client: AsyncClient):
    # 1. Registration without PAN / Nagarikta docs should fail
    fail_payload = {
        "first_name": "Ramesh",
        "last_name": "Shrestha",
        "email": "ramesh@example.com",
        "password": "Password@123",
        "role": "hotel_owner",
    }
    r_fail = await client.post("/api/v1/auth/register", json=fail_payload)
    assert r_fail.status_code == 400

    # 2. Registration WITH documents succeeds, but is_approved = False
    success_payload = {
        **fail_payload,
        "pan_doc_url": "https://example.com/pan.jpg",
        "nagarikta_doc_url": "https://example.com/nagarikta.jpg",
    }
    r_success = await client.post("/api/v1/auth/register", json=success_payload)
    assert r_success.status_code == 201

    user = await User.find_one(User.email == success_payload["email"])
    assert user.role == UserRole.hotel_owner
    assert user.is_approved is False

    # 3. Verify email
    await client.get(f"/api/v1/auth/verify-email?token={user.verify_token}")

    # 4. Login before admin approval is blocked (403)
    r_login_pending = await client.post("/api/v1/auth/login", json={
        "email": success_payload["email"],
        "password": success_payload["password"],
    })
    assert r_login_pending.status_code == 403
    assert "pending approval" in r_login_pending.json()["detail"].lower()

    # 5. Super admin approves hotel owner
    user_db = await User.get(user.id)
    user_db.is_approved = True
    await user_db.save()

    # 6. Login now succeeds
    r_login_approved = await client.post("/api/v1/auth/login", json={
        "email": success_payload["email"],
        "password": success_payload["password"],
    })
    assert r_login_approved.status_code == 200


@pytest.mark.asyncio
async def test_password_reset_flow(client: AsyncClient):
    # 1. Create verified user
    user = User(
        first_name="Gita",
        last_name="Karki",
        email="gita@example.com",
        hashed_password=hash_password("OldPassword@123"),
        role=UserRole.customer,
        is_active=True,
        is_verified=True,
    )
    await user.insert()

    # 2. Request forgot password
    r_forgot = await client.post("/api/v1/auth/forgot-password", json={"email": "gita@example.com"})
    assert r_forgot.status_code == 200

    user_with_token = await User.get(user.id)
    assert user_with_token.reset_token is not None

    # 3. Reset password with valid token
    r_reset = await client.post("/api/v1/auth/reset-password", json={
        "token": user_with_token.reset_token,
        "new_password": "NewSecurePassword@456",
    })
    assert r_reset.status_code == 200

    # 4. Old password fails, new password succeeds
    r_old_login = await client.post("/api/v1/auth/login", json={
        "email": "gita@example.com",
        "password": "OldPassword@123",
    })
    assert r_old_login.status_code == 401

    r_new_login = await client.post("/api/v1/auth/login", json={
        "email": "gita@example.com",
        "password": "NewSecurePassword@456",
    })
    assert r_new_login.status_code == 200


@pytest.mark.asyncio
async def test_token_refresh_and_rotation(client: AsyncClient):
    user = User(
        first_name="Anil",
        last_name="Gurung",
        email="anil@example.com",
        hashed_password=hash_password("Password@123"),
        role=UserRole.customer,
        is_active=True,
        is_verified=True,
    )
    await user.insert()

    # Login
    r_login = await client.post("/api/v1/auth/login", json={"email": user.email, "password": "Password@123"})
    initial_refresh = r_login.json()["refresh_token"]

    # Refresh
    r_refresh = await client.post("/api/v1/auth/refresh", json={"refresh_token": initial_refresh})
    assert r_refresh.status_code == 200
    new_refresh = r_refresh.json()["refresh_token"]
    assert new_refresh != initial_refresh

    # Old refresh token is revoked
    r_old_refresh = await client.post("/api/v1/auth/refresh", json={"refresh_token": initial_refresh})
    assert r_old_refresh.status_code == 401
