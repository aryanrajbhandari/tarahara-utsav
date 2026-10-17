from typing import Optional
from fastapi import APIRouter, HTTPException, status, Request
from pydantic import BaseModel, EmailStr, Field
from datetime import datetime, timedelta, timezone

from app.auth.jwt import (
    hash_password, verify_password,
    create_token_pair, create_refresh_token,
    create_verification_token, create_reset_token, decode_token,
)
from app.models.user import User, UserRole
from app.utils import (
    send_verification_email, send_password_reset_email, log_action,
)

router = APIRouter()


import logging

logger = logging.getLogger("krazynepal")

# ── Schemas ───────────────────────────────────────────────────────────────────

class RegisterRequest(BaseModel):
    first_name: str
    last_name: str
    email: EmailStr
    password: str = Field(..., min_length=8, max_length=72, description="Password must be between 8 and 72 characters")
    role: UserRole = UserRole.customer
    pan_doc_url: Optional[str] = None
    nagarikta_doc_url: Optional[str] = None

class LoginRequest(BaseModel):
    email: EmailStr
    password: str

class RefreshRequest(BaseModel):
    refresh_token: str

class ForgotPasswordRequest(BaseModel):
    email: EmailStr

class ResendVerificationRequest(BaseModel):
    email: EmailStr

class VerifyEmailRequest(BaseModel):
    token: str

class ResetPasswordRequest(BaseModel):
    token: str
    new_password: str = Field(..., min_length=8, max_length=72, description="New password must be between 8 and 72 characters")


# ── Endpoints ─────────────────────────────────────────────────────────────────

@router.post("/register", status_code=status.HTTP_201_CREATED)
async def register(body: RegisterRequest, request: Request):
    clean_email = body.email.lower().strip()
    existing = await User.find_one(User.email == clean_email)
    if existing:
        raise HTTPException(status_code=400, detail="Email already registered")

    # Security guard: prohibit register as admin
    target_role = body.role
    if target_role == UserRole.admin:
        raise HTTPException(status_code=400, detail="Cannot register as admin role")

    is_approved = True
    if target_role in (UserRole.palace_owner, UserRole.hotel_owner):
        if not body.pan_doc_url or not body.nagarikta_doc_url:
            raise HTTPException(
                status_code=400,
                detail="Scanned PAN certificate photo and Nagarikta/NID photo are required for Party Palace & Banquet Owners."
            )
        is_approved = False  # requires main admin approval

    verification_token = create_verification_token()
    user = User(
        email=clean_email,
        hashed_password=hash_password(body.password),
        first_name=body.first_name.strip(),
        last_name=body.last_name.strip(),
        role=target_role,
        is_approved=is_approved,
        pan_doc_url=body.pan_doc_url,
        nagarikta_doc_url=body.nagarikta_doc_url,
        verify_token=verification_token,
        verify_token_expires=datetime.now(timezone.utc) + timedelta(hours=24),
    )
    await user.insert()

    # Dispatch email safely
    try:
        await send_verification_email(clean_email, user.first_name, verification_token)
    except Exception as e:
        logger.error(f"Failed to dispatch verification email to {clean_email}: {e}")

    await log_action(str(user.id), "register", "user", str(user.id), request)

    return {
        "message": "Account created. Please verify your email.",
        "user_id": str(user.id),
    }


@router.post("/login")
async def login(body: LoginRequest, request: Request):
    clean_email = body.email.lower().strip()
    user = await User.find_one(User.email == clean_email)
    if not user or not verify_password(body.password, user.hashed_password):
        raise HTTPException(status_code=401, detail="Invalid credentials")

    if not user.is_active:
        raise HTTPException(status_code=403, detail="Account suspended")

    if not user.is_verified:
        raise HTTPException(status_code=400, detail="Email not verified. Please check your inbox for a verification link.")

    if not user.is_approved:
        raise HTTPException(status_code=403, detail="Your Hotel Owner account is pending approval by the super admin.")

    access_token, refresh_token = create_token_pair(str(user.id), user.role.value)
    user.refresh_token = refresh_token
    user.updated_at = datetime.now(timezone.utc)
    await user.save()

    await log_action(str(user.id), "login", "user", str(user.id), request)

    return {
        "access_token": access_token,
        "refresh_token": refresh_token,
        "token_type": "bearer",
        "user": {
            "id": str(user.id),
            "email": user.email,
            "first_name": user.first_name,
            "last_name": user.last_name,
            "role": user.role.value,
            "avatar": user.avatar,
            "phone": user.phone,
            "street": user.street,
            "city": user.city,
            "state": user.state,
            "country": user.country,
            "zip_code": user.zip_code,
        },
    }


@router.post("/refresh")
async def refresh_token(body: RefreshRequest):
    payload = decode_token(body.refresh_token)
    if not payload or payload.get("type") != "refresh" or not payload.get("sub"):
        raise HTTPException(status_code=401, detail="Invalid refresh token")

    user = await User.get(payload["sub"])
    if not user or user.refresh_token != body.refresh_token:
        raise HTTPException(status_code=401, detail="Refresh token mismatch or reused")

    # Re-validate account state on every refresh (suspended/revoked sessions die here)
    if not user.is_active:
        raise HTTPException(status_code=403, detail="Account suspended")
    if not user.is_verified:
        raise HTTPException(status_code=403, detail="Email not verified")
    if not user.is_approved:
        raise HTTPException(status_code=403, detail="Account pending approval")

    # Token rotation — invalidate old, issue new pair
    access_token, new_refresh = create_token_pair(str(user.id), user.role.value)
    user.refresh_token = new_refresh
    user.updated_at = datetime.now(timezone.utc)
    await user.save()

    return {"access_token": access_token, "refresh_token": new_refresh}


@router.post("/logout")
async def logout(body: RefreshRequest):
    payload = decode_token(body.refresh_token)
    if payload:
        user = await User.get(payload.get("sub"))
        if user:
            user.refresh_token = None
            await user.save()
    return {"message": "Logged out"}


@router.get("/verify-email")
async def verify_email_get(token: Optional[str] = None):
    return await _process_email_verification(token)


@router.post("/verify-email")
async def verify_email_post(body: VerifyEmailRequest):
    return await _process_email_verification(body.token)


async def _process_email_verification(raw_token: Optional[str]):
    clean_token = raw_token.strip() if raw_token else ""
    if not clean_token:
        raise HTTPException(status_code=400, detail="Verification token is required")

    user = await User.find_one(User.verify_token == clean_token)
    if not user:
        raise HTTPException(
            status_code=400,
            detail="This verification link is invalid, has already been used, or a newer link was requested. If your account is already verified, you can sign in directly."
        )
    
    expires_dt = user.verify_token_expires.replace(tzinfo=timezone.utc) if user.verify_token_expires and user.verify_token_expires.tzinfo is None else user.verify_token_expires
    if expires_dt and expires_dt < datetime.now(timezone.utc):
        raise HTTPException(
            status_code=400,
            detail="Verification link has expired. Please use the resend verification option to get a fresh link."
        )

    user.is_verified = True
    user.verify_token = None
    user.verify_token_expires = None
    user.updated_at = datetime.now(timezone.utc)
    await user.save()
    return {"message": "Email verified successfully! You can now log in to your account."}


@router.post("/resend-verification")
async def resend_verification(body: ResendVerificationRequest):
    clean_email = body.email.lower().strip()
    user = await User.find_one(User.email == clean_email)
    if user and not user.is_verified:
        verification_token = create_verification_token()
        user.verify_token = verification_token
        user.verify_token_expires = datetime.now(timezone.utc) + timedelta(hours=24)
        user.updated_at = datetime.now(timezone.utc)
        await user.save()
        try:
            await send_verification_email(clean_email, user.first_name, verification_token)
        except Exception as e:
            logger.error(f"Failed to resend verification email to {clean_email}: {e}")
    # Always return 200 to prevent email enumeration
    return {"message": "If an unverified account with that email exists, a new verification link was sent."}


@router.post("/forgot-password")
async def forgot_password(body: ForgotPasswordRequest):
    clean_email = body.email.lower().strip()
    user = await User.find_one(User.email == clean_email)
    if user:
        token = create_reset_token()
        user.reset_token = token
        # Token valid for 2 hours with explicit UTC
        user.reset_token_expires = datetime.now(timezone.utc) + timedelta(hours=2)
        user.updated_at = datetime.now(timezone.utc)
        await user.save()
        try:
            await send_password_reset_email(clean_email, user.first_name, token)
        except Exception as e:
            logger.error(f"Failed to dispatch password reset email to {clean_email}: {e}")
    # Always return 200 to prevent email enumeration
    return {"message": "If an account with that email exists, a password reset link was sent."}


@router.post("/reset-password")
async def reset_password(body: ResetPasswordRequest):
    clean_token = body.token.strip() if body.token else ""
    if not clean_token:
        raise HTTPException(status_code=400, detail="Reset token is required")

    user = await User.find_one(User.reset_token == clean_token)
    if not user:
        raise HTTPException(
            status_code=400,
            detail="This password reset link is invalid, has already been used, or a newer reset link was requested. If you requested multiple links, please use the latest email."
        )
    
    expires_dt = user.reset_token_expires.replace(tzinfo=timezone.utc) if user.reset_token_expires and user.reset_token_expires.tzinfo is None else user.reset_token_expires
    if expires_dt and expires_dt < datetime.now(timezone.utc):
        raise HTTPException(
            status_code=400,
            detail="Password reset link has expired. Please request a new link from the forgot password page."
        )

    user.hashed_password = hash_password(body.new_password)
    user.reset_token = None
    user.reset_token_expires = None
    user.refresh_token = None  # Invalidate active sessions
    user.updated_at = datetime.now(timezone.utc)
    await user.save()
    return {"message": "Password reset successfully. You can now log in with your new password."}
