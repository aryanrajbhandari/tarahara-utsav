"""Utility module — slug generation, pagination, audit logging, email via Resend."""
import re
import unicodedata
import logging
import html
import httpx
from fastapi import Request
from typing import Optional

logger = logging.getLogger("krazynepal")


# ── Slug ─────────────────────────────────────────────────────────────────────

def slugify(text: str) -> str:
    text = unicodedata.normalize("NFKD", text).encode("ascii", "ignore").decode()
    text = re.sub(r"[^\w\s-]", "", text.lower())
    return re.sub(r"[-\s]+", "-", text).strip("-")


# ── Pagination ────────────────────────────────────────────────────────────────

def paginate(total: int, page: int, limit: int) -> dict:
    return {
        "total": total,
        "page": page,
        "limit": limit,
        "pages": max(1, (total + limit - 1) // limit),
        "has_next": page * limit < total,
        "has_prev": page > 1,
    }


# ── Audit logging ─────────────────────────────────────────────────────────────

async def log_action(
    user_id: str,
    action: str,
    resource: str,
    resource_id: str,
    request: Optional[Request] = None,
    changes: Optional[dict] = None,
):
    try:
        from app.models.core import AuditLog
        log = AuditLog(
            user_id=user_id,
            action=action,
            resource=resource,
            resource_id=resource_id,
            changes=changes,
            ip_address=request.client.host if request and request.client else None,
            user_agent=request.headers.get("user-agent") if request else None,
        )
        await log.insert()
    except Exception as e:
        logger.error(f"Audit log failed: {e}")


# ── Email Sender (Brevo / Resend) ─────────────────────────────────────────────

async def _send_email(to: str, subject: str, html: str, recipient_name: Optional[str] = None) -> bool:
    """Core function — sends an email via Brevo HTTP API (or fallback to Resend)."""
    from app.config.settings import settings

    # 1. Brevo HTTP API (api.brevo.com/v3/smtp/email)
    if settings.BREVO_API_KEY:
        try:
            to_payload = [{"email": to}]
            if recipient_name:
                to_payload[0]["name"] = recipient_name

            payload = {
                "sender": {
                    "name": settings.EMAIL_FROM_NAME,
                    "email": settings.EMAIL_FROM,
                },
                "to": to_payload,
                "subject": subject,
                "htmlContent": html,
            }

            async with httpx.AsyncClient(timeout=10.0) as client:
                resp = await client.post(
                    "https://api.brevo.com/v3/smtp/email",
                    headers={
                        "api-key": settings.BREVO_API_KEY,
                        "Content-Type": "application/json",
                        "Accept": "application/json",
                    },
                    json=payload,
                )
                if resp.status_code in (200, 201, 202):
                    logger.info(f"[BREVO EMAIL] Sent '{subject}' → {to}")
                    return True
                else:
                    logger.error(f"[BREVO EMAIL] Brevo error {resp.status_code}: {resp.text}")
                    return False
        except Exception as e:
            logger.error(f"[BREVO EMAIL] Failed to send email via Brevo: {e}")
            return False

    # 2. Resend HTTP API (fallback if configured)
    if settings.RESEND_API_KEY:
        sender = f"{settings.EMAIL_FROM_NAME} <{settings.EMAIL_FROM}>"
        try:
            async with httpx.AsyncClient(timeout=10.0) as client:
                resp = await client.post(
                    "https://api.resend.com/emails",
                    headers={
                        "Authorization": f"Bearer {settings.RESEND_API_KEY}",
                        "Content-Type": "application/json",
                    },
                    json={
                        "from": sender,
                        "to": [to],
                        "subject": subject,
                        "html": html,
                    },
                )
                if resp.status_code in (200, 201):
                    logger.info(f"[RESEND EMAIL] Sent '{subject}' → {to}")
                    return True
                else:
                    logger.error(f"[RESEND EMAIL] Resend error {resp.status_code}: {resp.text}")
                    return False
        except Exception as e:
            logger.error(f"[RESEND EMAIL] Failed to send email via Resend: {e}")
            return False

    # 3. Development simulator (when no API key is provided)
    logger.warning(
        f"\n"
        f"================================================================================\n"
        f"📧 [DEV EMAIL SIMULATOR] Neither BREVO_API_KEY nor RESEND_API_KEY is set.\n"
        f"   To: {to}\n"
        f"   Subject: {subject}\n"
        f"================================================================================"
    )
    return False


# ── HTML Email Templates ──────────────────────────────────────────────────────

def _base_template(content: str) -> str:
    """Wrap content in a shared branded HTML shell."""
    return f"""
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0"/>
  <title>Krazy Nepal</title>
</head>
<body style="margin:0;padding:0;background:#f5f4f0;font-family:'Segoe UI',Arial,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#f5f4f0;padding:40px 0;">
    <tr>
      <td align="center">
        <table width="580" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:16px;overflow:hidden;box-shadow:0 4px 24px rgba(0,0,0,0.07);">

          <!-- Header -->
          <tr>
            <td style="background:#1c1917;padding:32px 40px;text-align:center;">
              <h1 style="margin:0;color:#fbbf24;font-size:22px;font-weight:700;letter-spacing:1px;">Krazy Nepal</h1>
              <p style="margin:4px 0 0;color:#a8a29e;font-size:12px;letter-spacing:2px;text-transform:uppercase;">Nepal's Premium Event & Stay Platform</p>
            </td>
          </tr>

          <!-- Body -->
          <tr>
            <td style="padding:40px 40px 32px;">
              {content}
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="background:#fafaf9;padding:24px 40px;border-top:1px solid #e7e5e4;text-align:center;">
              <p style="margin:0;color:#a8a29e;font-size:11px;line-height:1.6;">
                You're receiving this email because an action was performed on your Krazy Nepal account.<br/>
                If you did not request this, you can safely ignore this email.
              </p>
              <p style="margin:12px 0 0;color:#d6d3d1;font-size:10px;">
                &copy; 2026 Krazy Nepal. All rights reserved.
              </p>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>
"""


# ── Individual Email Functions ────────────────────────────────────────────────

async def send_verification_email(email: str, name: str, token: str):
    from app.config.settings import settings
    verify_url = f"{settings.APP_URL}/verify-email?token={token}"
    safe_name = html.escape(name)

    content = f"""
      <h2 style="margin:0 0 8px;color:#1c1917;font-size:24px;font-weight:300;">Welcome, {safe_name}! 👋</h2>
      <p style="margin:0 0 24px;color:#78716c;font-size:15px;line-height:1.7;">
        Thank you for joining Krazy Nepal. To activate your account and start
        exploring Nepal's finest events, hotels and experiences, please verify your email address.
      </p>

      <table width="100%" cellpadding="0" cellspacing="0">
        <tr>
          <td align="center" style="padding:8px 0 28px;">
            <a href="{verify_url}"
               style="display:inline-block;background:#fbbf24;color:#1c1917;font-weight:700;font-size:14px;
                      text-decoration:none;padding:14px 36px;border-radius:50px;letter-spacing:0.5px;">
              ✓ Verify My Email Address
            </a>
          </td>
        </tr>
      </table>

      <p style="margin:0 0 8px;color:#a8a29e;font-size:12px;">
        Button not working? Copy and paste this link into your browser:
      </p>
      <p style="margin:0;word-break:break-all;">
        <a href="{verify_url}" style="color:#fbbf24;font-size:12px;">{verify_url}</a>
      </p>

      <div style="margin-top:28px;padding:16px;background:#fafaf9;border-radius:10px;border:1px solid #e7e5e4;">
        <p style="margin:0;color:#78716c;font-size:12px;line-height:1.6;">
          ⏱ This link expires in <strong>24 hours</strong> for your security.
        </p>
      </div>
    """

    if settings.DEBUG or not (settings.BREVO_API_KEY or settings.RESEND_API_KEY):
        logger.info(
            f"\n"
            f"================================================================================\n"
            f"📬 [DEV EMAIL VERIFICATION LINK]\n"
            f"   User: {email}\n"
            f"   Link: {verify_url}\n"
            f"================================================================================"
        )

    await _send_email(
        to=email,
        subject="✓ Verify your Krazy Nepal account",
        html=_base_template(content),
        recipient_name=safe_name,
    )


async def send_password_reset_email(email: str, name: str, token: str):
    from app.config.settings import settings
    reset_url = f"{settings.APP_URL}/reset-password?token={token}"
    safe_name = html.escape(name)

    if settings.DEBUG or not (settings.BREVO_API_KEY or settings.RESEND_API_KEY):
        logger.info(
            f"\n"
            f"================================================================================\n"
            f"🔑 [DEV PASSWORD RESET LINK]\n"
            f"   User: {email}\n"
            f"   Link: {reset_url}\n"
            f"================================================================================"
        )

    content = f"""
      <h2 style="margin:0 0 8px;color:#1c1917;font-size:24px;font-weight:300;">Password Reset Request</h2>
      <p style="margin:0 0 8px;color:#78716c;font-size:15px;">Hi <strong>{safe_name}</strong>,</p>
      <p style="margin:0 0 24px;color:#78716c;font-size:15px;line-height:1.7;">
        We received a request to reset your password. Click the button below to choose a new one.
        If you didn't request this, you can safely ignore this email — your password will remain unchanged.
      </p>

      <table width="100%" cellpadding="0" cellspacing="0">
        <tr>
          <td align="center" style="padding:8px 0 28px;">
            <a href="{reset_url}"
               style="display:inline-block;background:#1c1917;color:#fbbf24;font-weight:700;font-size:14px;
                      text-decoration:none;padding:14px 36px;border-radius:50px;letter-spacing:0.5px;">
              🔑 Reset My Password
            </a>
          </td>
        </tr>
      </table>

      <p style="margin:0 0 8px;color:#a8a29e;font-size:12px;">
        Or copy and paste this link:
      </p>
      <p style="margin:0 0 24px;word-break:break-all;">
        <a href="{reset_url}" style="color:#fbbf24;font-size:12px;">{reset_url}</a>
      </p>

      <div style="margin-top:4px;padding:16px;background:#fff7ed;border-radius:10px;border:1px solid #fed7aa;">
        <p style="margin:0;color:#9a3412;font-size:12px;line-height:1.6;">
          ⚠️ This link expires in <strong>2 hours</strong>. If you requested multiple reset emails, please ensure you click the link from the <strong>most recent email</strong>.
        </p>
      </div>
    """

    await _send_email(
        to=email,
        subject="🔑 Reset your Krazy Nepal password",
        html=_base_template(content),
        recipient_name=safe_name,
    )


async def send_booking_confirmation(email: str, name: str, booking: dict):
    booking_id = html.escape(str(booking.get("id", "—")))
    venue = html.escape(str(booking.get("hotel_name") or booking.get("venue_name") or booking.get("palace_name") or "Celebration Venue"))
    hall = html.escape(str(booking.get("room_name") or booking.get("hall_name") or "Banquet Hall / Space"))
    check_in = html.escape(str(booking.get("check_in", "—")))
    check_out = html.escape(str(booking.get("check_out", "—")))
    nights = html.escape(str(booking.get("nights", "—")))
    guests = html.escape(str(booking.get("guests", "—")))
    total = html.escape(str(booking.get("total_price", "—")))
    safe_name = html.escape(name)

    content = f"""
      <h2 style="margin:0 0 8px;color:#1c1917;font-size:24px;font-weight:300;">Venue Reservation Confirmed! 🏛️</h2>
      <p style="margin:0 0 24px;color:#78716c;font-size:15px;">Hi <strong>{safe_name}</strong>, your celebration booking at <strong>{venue}</strong> has been confirmed.</p>

      <table width="100%" cellpadding="12" cellspacing="0"
             style="background:#fafaf9;border-radius:12px;border:1px solid #e7e5e4;margin-bottom:24px;">
        <tr>
          <td style="color:#a8a29e;font-size:12px;font-weight:600;text-transform:uppercase;border-bottom:1px solid #e7e5e4;">Booking ID</td>
          <td style="color:#1c1917;font-size:13px;font-weight:600;border-bottom:1px solid #e7e5e4;text-align:right;">{booking_id}</td>
        </tr>
        <tr>
          <td style="color:#a8a29e;font-size:12px;font-weight:600;text-transform:uppercase;border-bottom:1px solid #e7e5e4;">Party Palace / Venue</td>
          <td style="color:#1c1917;font-size:13px;border-bottom:1px solid #e7e5e4;text-align:right;">{venue}</td>
        </tr>
        <tr>
          <td style="color:#a8a29e;font-size:12px;font-weight:600;text-transform:uppercase;border-bottom:1px solid #e7e5e4;">Hall / Space</td>
          <td style="color:#1c1917;font-size:13px;border-bottom:1px solid #e7e5e4;text-align:right;">{hall}</td>
        </tr>
        <tr>
          <td style="color:#a8a29e;font-size:12px;font-weight:600;text-transform:uppercase;border-bottom:1px solid #e7e5e4;">Event Date(s)</td>
          <td style="color:#1c1917;font-size:13px;border-bottom:1px solid #e7e5e4;text-align:right;">{check_in} to {check_out}</td>
        </tr>
        <tr>
          <td style="color:#a8a29e;font-size:12px;font-weight:600;text-transform:uppercase;border-bottom:1px solid #e7e5e4;">Duration & Capacity</td>
          <td style="color:#1c1917;font-size:13px;border-bottom:1px solid #e7e5e4;text-align:right;">{nights} day(s) · {guests} guests</td>
        </tr>
        <tr>
          <td style="color:#a8a29e;font-size:12px;font-weight:600;text-transform:uppercase;">Total Amount</td>
          <td style="color:#fbbf24;font-size:15px;font-weight:700;text-align:right;">Rs. {total}</td>
        </tr>
      </table>

      <p style="margin:0;color:#78716c;font-size:13px;line-height:1.7;">
        We look forward to hosting your special celebration. If you need catering coordination, decoration adjustments, or stage management, please contact the venue manager directly.
      </p>
    """

    await _send_email(
        to=email,
        subject=f"🏛️ Booking Confirmed — {venue}",
        html=_base_template(content),
        recipient_name=safe_name,
    )


async def send_ticket_confirmation(email: str, name: str, ticket: dict):
    from app.config.settings import settings
    ticket_number = html.escape(str(ticket.get("ticket_number", "—")))
    raw_num = str(ticket.get("ticket_number", ticket.get("id", "")))
    event = html.escape(str(ticket.get("event_name", "Your Event")))
    category = html.escape(str(ticket.get("category_name", "General")))
    quantity = html.escape(str(ticket.get("quantity", 1)))
    total = html.escape(str(ticket.get("total_price", "—")))
    attendee = html.escape(str(ticket.get("attendee_name", name)))
    phone = html.escape(str(ticket.get("attendee_phone") or "—"))
    event_date = html.escape(str(ticket.get("event_date") or "Scheduled"))
    venue = html.escape(str(ticket.get("venue") or "Main Venue"))
    safe_name = html.escape(name)
    pass_url = f"{settings.APP_URL}/tickets/pass/{raw_num}"

    content = f"""
      <h2 style="margin:0 0 8px;color:#1c1917;font-size:24px;font-weight:300;">Your Event Pass is Ready! 🎟️</h2>
      <p style="margin:0 0 20px;color:#78716c;font-size:15px;">Hi <strong>{safe_name}</strong>, your admission pass for <strong>{event}</strong> is confirmed.</p>

      <table width="100%" cellpadding="12" cellspacing="0"
             style="background:#fafaf9;border-radius:12px;border:1px solid #e7e5e4;margin-bottom:24px;">
        <tr>
          <td style="color:#a8a29e;font-size:12px;font-weight:600;text-transform:uppercase;border-bottom:1px solid #e7e5e4;">Pass Number</td>
          <td style="color:#1c1917;font-size:13px;font-weight:700;font-family:monospace;border-bottom:1px solid #e7e5e4;text-align:right;">{ticket_number}</td>
        </tr>
        <tr>
          <td style="color:#a8a29e;font-size:12px;font-weight:600;text-transform:uppercase;border-bottom:1px solid #e7e5e4;">Event</td>
          <td style="color:#1c1917;font-size:13px;font-weight:600;border-bottom:1px solid #e7e5e4;text-align:right;">{event}</td>
        </tr>
        <tr>
          <td style="color:#a8a29e;font-size:12px;font-weight:600;text-transform:uppercase;border-bottom:1px solid #e7e5e4;">Venue & Date</td>
          <td style="color:#1c1917;font-size:13px;border-bottom:1px solid #e7e5e4;text-align:right;">{venue} · {event_date}</td>
        </tr>
        <tr>
          <td style="color:#a8a29e;font-size:12px;font-weight:600;text-transform:uppercase;border-bottom:1px solid #e7e5e4;">Category & Qty</td>
          <td style="color:#1c1917;font-size:13px;border-bottom:1px solid #e7e5e4;text-align:right;">{category} ({quantity} ticket{'s' if int(str(quantity)) > 1 else ''})</td>
        </tr>
        <tr>
          <td style="color:#a8a29e;font-size:12px;font-weight:600;text-transform:uppercase;border-bottom:1px solid #e7e5e4;">Attendee & Contact</td>
          <td style="color:#1c1917;font-size:13px;border-bottom:1px solid #e7e5e4;text-align:right;">{attendee} {f'· {phone}' if phone != '—' else ''}</td>
        </tr>
        <tr>
          <td style="color:#a8a29e;font-size:12px;font-weight:600;text-transform:uppercase;">Total Settlement</td>
          <td style="color:#d97706;font-size:15px;font-weight:700;text-align:right;">NPR {total}</td>
        </tr>
      </table>

      <table width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:24px;">
        <tr>
          <td align="center">
            <a href="{pass_url}"
               style="display:inline-block;background:#181716;color:#fbbf24;font-weight:700;font-size:14px;
                      text-decoration:none;padding:14px 32px;border-radius:8px;letter-spacing:0.5px;box-shadow:0 4px 12px rgba(0,0,0,0.15);">
              🎟️ View & Download Your Digital Pass
            </a>
          </td>
        </tr>
      </table>

      <div style="padding:16px;background:#f0fdf4;border-radius:10px;border:1px solid #bbf7d0;margin-bottom:16px;">
        <p style="margin:0;color:#166534;font-size:12px;line-height:1.6;">
          📱 <strong>Fast Gate Check-in:</strong> Click the button above to view your scannable QR pass on your phone. You can save or screenshot it for instant scanning at the entrance.
        </p>
      </div>

      <p style="margin:0;color:#78716c;font-size:13px;line-height:1.7;">
        We look forward to hosting you! For support, reach out with your Pass Number {ticket_number}.
      </p>
    """

    await _send_email(
        to=email,
        subject=f"🎟️ Your Digital Ticket Pass — {event}",
        html=_base_template(content),
        recipient_name=safe_name,
    )


# ── Party Palace & Venue module guard ─────────────────────────────────────────

async def is_palace_module_enabled() -> bool:
    """Check whether the party palace & banquet booking section is globally enabled."""
    from app.models.core import AppConfig
    config = await AppConfig.find_one()
    if not config:
        return True
    return getattr(config, 'is_party_palace_section_enabled', getattr(config, 'is_hotel_section_enabled', True))

is_hotel_module_enabled = is_palace_module_enabled  # backward-compatible alias
