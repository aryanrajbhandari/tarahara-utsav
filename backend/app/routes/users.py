from fastapi import APIRouter, HTTPException, Depends, UploadFile, File
from fastapi import Request
from pydantic import BaseModel, EmailStr
from typing import Optional
from datetime import datetime, timezone
import re

from app.models.user import User
from app.models.booking import Booking
from app.models.ecommerce import Order
from app.models.event import Ticket
from app.auth.dependencies import get_current_user, get_admin_user
from app.auth.jwt import hash_password, verify_password
from app.utils.helpers import log_action

router = APIRouter()


# ── Schemas ───────────────────────────────────────────────────────────────────

class ProfileUpdate(BaseModel):
    first_name: Optional[str] = None
    last_name:  Optional[str] = None
    phone:      Optional[str] = None
    street:     Optional[str] = None
    city:       Optional[str] = None
    state:      Optional[str] = None
    country:    Optional[str] = None
    zip_code:   Optional[str] = None

class PasswordChange(BaseModel):
    current_password: str
    new_password:     str

class AvatarUpdate(BaseModel):
    avatar_url: str   # Cloudinary URL after client-side upload


# ── Current User Profile ──────────────────────────────────────────────────────

@router.get("/me", summary="Get current user profile")
async def get_me(user=Depends(get_current_user)):
    d = user.model_dump(by_alias=True)
    d.pop("hashed_password", None)
    d.pop("refresh_token",   None)
    return d


@router.patch("/me", summary="Update profile fields")
async def update_me(body: ProfileUpdate, user=Depends(get_current_user)):
    updates = body.model_dump(exclude_none=True)
    for k, v in updates.items():
        setattr(user, k, v)
    user.updated_at = datetime.now(timezone.utc)
    await user.save()
    d = user.model_dump(by_alias=True)
    d.pop("hashed_password", None)
    d.pop("refresh_token",   None)
    return {"message": "Profile updated", "user": d}


@router.patch("/me/password", summary="Change password")
async def change_password(body: PasswordChange, user=Depends(get_current_user)):
    if not verify_password(body.current_password, user.hashed_password):
        raise HTTPException(400, "Current password is incorrect")
    if len(body.new_password) < 8:
        raise HTTPException(400, "New password must be at least 8 characters")
    user.hashed_password = hash_password(body.new_password)
    user.updated_at      = datetime.now(timezone.utc)
    # Invalidate all sessions
    user.refresh_token   = None
    await user.save()
    return {"message": "Password changed. Please log in again."}


@router.patch("/me/avatar", summary="Set avatar URL (after Cloudinary upload)")
async def set_avatar(body: AvatarUpdate, user=Depends(get_current_user)):
    user.avatar     = body.avatar_url
    user.updated_at = datetime.now(timezone.utc)
    await user.save()
    return {"message": "Avatar updated", "avatar": user.avatar}


@router.delete("/me", summary="Delete (deactivate) own account")
async def delete_me(request: Request, user=Depends(get_current_user)):
    user.is_active     = False
    user.refresh_token = None
    user.updated_at    = datetime.now(timezone.utc)
    await user.save()
    await log_action(str(user.id), "self_delete", "user", str(user.id), request)
    return {"message": "Account deactivated"}


# ── Activity ──────────────────────────────────────────────────────────────────

@router.get("/me/bookings", summary="Current user's hotel bookings")
async def my_bookings(
    status: Optional[str] = None,
    page:   int = 1,
    limit:  int = 10,
    user=Depends(get_current_user),
):
    query: dict = {"user_id": str(user.id)}
    if status:
        query["status"] = status
    bookings = (
        await Booking.find(query)
        .sort([("created_at", -1)])
        .skip((page - 1) * limit)
        .limit(limit)
        .to_list()
    )
    total = await Booking.find(query).count()
    return {"data": [b.model_dump(by_alias=True) for b in bookings], "total": total}


@router.get("/me/orders", summary="Current user's shop orders")
async def my_orders(
    status: Optional[str] = None,
    page:   int = 1,
    limit:  int = 10,
    user=Depends(get_current_user),
):
    query: dict = {"user_id": str(user.id)}
    if status:
        query["status"] = status
    orders = (
        await Order.find(query)
        .sort([("created_at", -1)])
        .skip((page - 1) * limit)
        .limit(limit)
        .to_list()
    )
    total = await Order.find(query).count()
    return {"data": [o.model_dump(by_alias=True) for o in orders], "total": total}


@router.get("/me/tickets", summary="Current user's event tickets")
async def my_tickets(user=Depends(get_current_user)):
    tickets = (
        await Ticket.find(Ticket.user_id == str(user.id))
        .sort([("created_at", -1)])
        .to_list()
    )
    return {"data": [t.model_dump(by_alias=True) for t in tickets]}


@router.get("/me/activity-summary", summary="Quick stats for the user dashboard")
async def activity_summary(user=Depends(get_current_user)):
    uid = str(user.id)
    return {
        "total_bookings": await Booking.find({"user_id": uid}).count(),
        "total_orders":   await Order.find({"user_id": uid}).count(),
        "total_tickets":  await Ticket.find({"user_id": uid}).count(),
    }
