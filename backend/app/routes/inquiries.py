from fastapi import APIRouter, HTTPException, Depends, Query, Request
from pydantic import BaseModel, EmailStr, Field
from typing import Optional, Literal, List
from datetime import datetime, timezone
from beanie import PydanticObjectId

from app.models.inquiry import PartnerInquiry
from app.auth.dependencies import get_admin_user
from app.utils.helpers import _send_email, log_action
from app.config.settings import settings

router = APIRouter()


class PartnerInquiryCreate(BaseModel):
    name: str = Field(..., min_length=2, max_length=100)
    email: EmailStr
    phone: str = Field(..., min_length=7, max_length=20)
    listing_type: Literal["party_palace", "event", "both"] = Field(
        ...,
        description="Type of listing: party_palace, event, or both (products strictly excluded)",
    )
    business_name: str = Field(..., min_length=2, max_length=150)
    city: str = Field(..., min_length=2, max_length=100)
    capacity: Optional[str] = Field(default=None, max_length=50)
    message: Optional[str] = Field(default=None, max_length=2000)


class PartnerInquiryUpdate(BaseModel):
    status: Optional[Literal["pending", "contacted", "approved", "archived"]] = None
    notes: Optional[str] = Field(default=None, max_length=2000)


# ── Public Partner Inquiry Submission ─────────────────────────────────────────

@router.post("/partner", status_code=201, summary="Submit partner listing inquiry (Venues & Events only)")
async def submit_partner_inquiry(body: PartnerInquiryCreate, request: Request):
    """Receives partner listing inquiries for Party Palaces and Events (products strictly excluded)."""
    inquiry = PartnerInquiry(
        name=body.name.strip(),
        email=body.email.strip().lower(),
        phone=body.phone.strip(),
        listing_type=body.listing_type,
        business_name=body.business_name.strip(),
        city=body.city.strip(),
        capacity=body.capacity.strip() if body.capacity else None,
        message=body.message.strip() if body.message else None,
        status="pending",
    )
    await inquiry.insert()

    # Log action
    await log_action(
        user_id="public_guest",
        action="PARTNER_INQUIRY_SUBMITTED",
        resource="partner_inquiry",
        resource_id=str(inquiry.id),
        request=request,
        changes={"business_name": inquiry.business_name, "type": inquiry.listing_type},
    )

    # Human readable label
    type_labels = {
        "party_palace": "Party Palace / Banquet Venue",
        "event": "Event / Festival / Gathering",
        "both": "Party Palace & Event Organizer",
    }
    type_display = type_labels.get(inquiry.listing_type, inquiry.listing_type)

    # 1. Notify Platform Admin/Owner via email (non-blocking)
    try:
        admin_subject = f"🏛️ New Partner Listing Inquiry: {inquiry.business_name} ({type_display})"
        admin_html = f"""
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e7e5e4; border-radius: 4px;">
            <div style="background-color: #0e0f12; padding: 16px; text-align: center; border-radius: 2px;">
                <h2 style="color: #dfbf7a; margin: 0; font-size: 20px; letter-spacing: 1px;">KRAZY NEPAL</h2>
                <p style="color: #ffffff; margin: 4px 0 0 0; font-size: 12px; text-transform: uppercase;">Partner Concierge Desk</p>
            </div>
            <div style="padding: 24px 0;">
                <h3 style="color: #1c1917; margin-top: 0;">New Partner Listing Lead</h3>
                <p style="color: #44403c; font-size: 14px; line-height: 1.5;">A venue or event owner has contacted Krazy Nepal to list their property/celebration:</p>
                <table style="width: 100%; border-collapse: collapse; margin: 16px 0; font-size: 14px;">
                    <tr style="border-bottom: 1px solid #f5f5f4;"><td style="padding: 8px 0; color: #78716c; width: 35%;">Category:</td><td style="padding: 8px 0; font-weight: bold; color: #8a1f2d;">{type_display}</td></tr>
                    <tr style="border-bottom: 1px solid #f5f5f4;"><td style="padding: 8px 0; color: #78716c;">Business / Venue:</td><td style="padding: 8px 0; font-weight: bold; color: #1c1917;">{inquiry.business_name}</td></tr>
                    <tr style="border-bottom: 1px solid #f5f5f4;"><td style="padding: 8px 0; color: #78716c;">Contact Person:</td><td style="padding: 8px 0; color: #1c1917;">{inquiry.name}</td></tr>
                    <tr style="border-bottom: 1px solid #f5f5f4;"><td style="padding: 8px 0; color: #78716c;">Mobile / WhatsApp:</td><td style="padding: 8px 0; color: #1c1917;"><a href="https://wa.me/{inquiry.phone.replace('+', '').replace(' ', '')}" style="color: #047857; text-decoration: none; font-weight: bold;">{inquiry.phone} (Open WhatsApp)</a></td></tr>
                    <tr style="border-bottom: 1px solid #f5f5f4;"><td style="padding: 8px 0; color: #78716c;">Email:</td><td style="padding: 8px 0; color: #1c1917;"><a href="mailto:{inquiry.email}">{inquiry.email}</a></td></tr>
                    <tr style="border-bottom: 1px solid #f5f5f4;"><td style="padding: 8px 0; color: #78716c;">City / Location:</td><td style="padding: 8px 0; color: #1c1917;">{inquiry.city}</td></tr>
                    {f'<tr style="border-bottom: 1px solid #f5f5f4;"><td style="padding: 8px 0; color: #78716c;">Capacity / Guests:</td><td style="padding: 8px 0; color: #1c1917;">{inquiry.capacity}</td></tr>' if inquiry.capacity else ''}
                    {f'<tr><td style="padding: 8px 0; color: #78716c; vertical-align: top;">Message / Notes:</td><td style="padding: 8px 0; color: #1c1917; line-height: 1.4;">{inquiry.message}</td></tr>' if inquiry.message else ''}
                </table>
            </div>
            <div style="background-color: #faf8f5; padding: 12px; border-radius: 2px; text-align: center; font-size: 12px; color: #78716c;">
                Inquiry ID: {inquiry.id} &bull; Manage inside Admin Portal &rarr; Partner Inquiries
            </div>
        </div>
        """
        # Send to admin email
        await _send_email(
            to=settings.EMAIL_FROM,
            subject=admin_subject,
            html=admin_html,
            recipient_name="Krazy Nepal Admin",
        )
    except Exception:
        pass

    # 2. Send acknowledgment to the prospective partner
    try:
        partner_subject = f"Thank you for contacting Krazy Nepal — Listing Inquiry: {inquiry.business_name}"
        partner_html = f"""
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e7e5e4; border-radius: 4px;">
            <div style="background-color: #0e0f12; padding: 16px; text-align: center; border-radius: 2px;">
                <h2 style="color: #dfbf7a; margin: 0; font-size: 20px; letter-spacing: 1px;">KRAZY NEPAL</h2>
                <p style="color: #ffffff; margin: 4px 0 0 0; font-size: 12px; text-transform: uppercase;">Partner Concierge Desk</p>
            </div>
            <div style="padding: 24px 0;">
                <p style="color: #1c1917; font-size: 15px;">Dear <strong>{inquiry.name}</strong>,</p>
                <p style="color: #44403c; font-size: 14px; line-height: 1.6;">
                    Thank you for your interest in partnering with <strong>Krazy Nepal</strong> to list <strong>{inquiry.business_name}</strong> ({type_display}).
                </p>
                <p style="color: #44403c; font-size: 14px; line-height: 1.6;">
                    Our platform concierge desk has received your details. A dedicated partnership executive will connect with you directly via <strong>WhatsApp / phone ({inquiry.phone})</strong> within 24 hours to discuss listing packages, commission rates, and high-resolution media onboarding.
                </p>
                <div style="background-color: #faf8f5; border-left: 3px solid #dfbf7a; padding: 12px 16px; margin: 20px 0;">
                    <p style="margin: 0; font-size: 13px; color: #57534e;">
                        <strong>Inquiry Reference:</strong> #{str(inquiry.id)[-6:].upper()}<br>
                        <strong>Location:</strong> {inquiry.city}
                    </p>
                </div>
                <p style="color: #78716c; font-size: 13px;">If you have any urgent queries, connect with our concierge directly on WhatsApp at <strong>+977 981-7302575</strong>.</p>
            </div>
        </div>
        """
        await _send_email(
            to=inquiry.email,
            subject=partner_subject,
            html=partner_html,
            recipient_name=inquiry.name,
        )
    except Exception:
        pass

    return {
        "success": True,
        "message": "Your partnership inquiry has been received. Our concierge team will reach out via WhatsApp / phone shortly.",
        "inquiry_id": str(inquiry.id),
    }


# ── Admin Management Routes ───────────────────────────────────────────────────

@router.get("/admin/list", summary="List partner inquiries (admin)")
async def admin_list_inquiries(
    status: Optional[str] = None,
    listing_type: Optional[str] = None,
    page: int = Query(1, ge=1),
    limit: int = Query(20, le=100),
    admin=Depends(get_admin_user),
):
    query: dict = {}
    if status and status != "all":
        query["status"] = status
    if listing_type and listing_type != "all":
        query["listing_type"] = listing_type

    inquiries = (
        await PartnerInquiry.find(query)
        .sort([("created_at", -1)])
        .skip((page - 1) * limit)
        .limit(limit)
        .to_list()
    )
    total = await PartnerInquiry.find(query).count()

    pending_count = await PartnerInquiry.find({"status": "pending"}).count()

    return {
        "data": [i.model_dump(by_alias=True) for i in inquiries],
        "total": total,
        "page": page,
        "pages": max(1, (total + limit - 1) // limit),
        "pending_count": pending_count,
    }


@router.patch("/admin/{inquiry_id}", summary="Update partner inquiry status / notes (admin)")
async def admin_update_inquiry(
    inquiry_id: str,
    body: PartnerInquiryUpdate,
    admin=Depends(get_admin_user),
):
    try:
        oid = PydanticObjectId(inquiry_id)
    except Exception:
        raise HTTPException(400, "Invalid inquiry ID format")

    inquiry = await PartnerInquiry.get(oid)
    if not inquiry:
        raise HTTPException(404, "Inquiry not found")

    if body.status is not None:
        inquiry.status = body.status
    if body.notes is not None:
        inquiry.notes = body.notes

    inquiry.updated_at = datetime.now(timezone.utc)
    await inquiry.save()

    return {
        "success": True,
        "message": "Inquiry updated successfully",
        "data": inquiry.model_dump(by_alias=True),
    }


@router.delete("/admin/{inquiry_id}", summary="Delete / archive inquiry (admin)")
async def admin_delete_inquiry(
    inquiry_id: str,
    admin=Depends(get_admin_user),
):
    try:
        oid = PydanticObjectId(inquiry_id)
    except Exception:
        raise HTTPException(400, "Invalid inquiry ID format")

    inquiry = await PartnerInquiry.get(oid)
    if not inquiry:
        raise HTTPException(404, "Inquiry not found")

    await inquiry.delete()
    return {"success": True, "message": "Inquiry removed successfully"}
