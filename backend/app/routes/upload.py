from fastapi import APIRouter, UploadFile, File, HTTPException, Depends, Query
from fastapi import Request
from typing import Optional, List
import cloudinary
import cloudinary.uploader
import io
import asyncio
import logging

from app.config.settings import settings
from app.auth.dependencies import get_current_user, get_admin_user
from app.utils.helpers import log_action
from app.models.user import UserRole

PALACE_OWNER_CONTEXTS = {"palace", "hall", "hotel", "room"}
HOTEL_OWNER_CONTEXTS = PALACE_OWNER_CONTEXTS

router = APIRouter()

# ── Cloudinary configuration ──────────────────────────────────────────────────
def configure_cloudinary():
    import os
    if settings.CLOUDINARY_URL:
        os.environ["CLOUDINARY_URL"] = settings.CLOUDINARY_URL
        cloudinary.reset_config()
    elif settings.CLOUDINARY_CLOUD_NAME and settings.CLOUDINARY_API_KEY:
        cloudinary.config(
            cloud_name  = settings.CLOUDINARY_CLOUD_NAME,
            api_key     = settings.CLOUDINARY_API_KEY,
            api_secret  = settings.CLOUDINARY_API_SECRET,
            secure      = True,
        )

configure_cloudinary()


ALLOWED_TYPES      = {"image/jpeg", "image/png", "image/webp", "image/gif"}
ALLOWED_EXTENSIONS = {".jpg", ".jpeg", ".png", ".webp", ".gif"}
MAX_SIZE_BYTES     = 10 * 1024 * 1024   # 10 MB (supports animated GIF banners)
FOLDER_MAP         = {
    "palace":  "krazynepal/palaces",
    "hall":    "krazynepal/halls",
    "hotel":   "krazynepal/palaces",
    "room":    "krazynepal/halls",
    "event":   "krazynepal/events",
    "product": "krazynepal/products",
    "avatar":  "krazynepal/avatars",
    "ad":      "krazynepal/ads",
    "vendor":    "krazynepal/vendors",
    "organizer": "krazynepal/organizers",
    "banner":    "krazynepal/banners",
}


# ── Helpers ───────────────────────────────────────────────────────────────────

def _is_valid_image_magic(contents: bytes) -> bool:
    """Verify raw binary signature for genuine JPEG, PNG, or WEBP."""
    if len(contents) < 12:
        return False
    # JPEG: starts with \xff\xd8\xff
    if contents.startswith(b"\xff\xd8\xff"):
        return True
    # PNG: starts with \x89PNG\r\n\x1a\n
    if contents.startswith(b"\x89PNG\r\n\x1a\n"):
        return True
    # GIF: starts with GIF87a or GIF89a
    if contents.startswith(b"GIF87a") or contents.startswith(b"GIF89a"):
        return True
    # WEBP: RIFF + .... + WEBP
    if contents.startswith(b"RIFF") and contents[8:12] == b"WEBP":
        return True
    return False


def _validate_file(file: UploadFile):
    if file.content_type not in ALLOWED_TYPES:
        raise HTTPException(
            415,
            f"Unsupported MIME type '{file.content_type}'. "
            f"Allowed: {', '.join(ALLOWED_TYPES)}"
        )
    if file.filename:
        import os
        _, ext = os.path.splitext(file.filename.lower())
        if ext not in ALLOWED_EXTENSIONS:
            raise HTTPException(
                415,
                f"Unsupported file extension '{ext}'. Allowed: {', '.join(ALLOWED_EXTENSIONS)}"
            )


async def _upload_to_cloudinary(file: UploadFile, folder: str, public_id: Optional[str] = None) -> dict:
    contents = await file.read()
    if len(contents) > MAX_SIZE_BYTES:
        raise HTTPException(413, f"File too large. Max size is {MAX_SIZE_BYTES // 1024 // 1024} MB")

    if not _is_valid_image_magic(contents):
        raise HTTPException(415, "Invalid image format or corrupted file content")

    configure_cloudinary()
    c = cloudinary.config()
    has_cloudinary = bool(c.cloud_name and c.api_key and c.api_secret)
    if not has_cloudinary:
        logging.getLogger(__name__).error("Cloudinary credentials are not configured in settings/env")
        raise HTTPException(
            500,
            "Cloudinary credentials (CLOUDINARY_URL or CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET) are missing or incomplete in the server environment."
        )

    kwargs = {
        "folder":          folder,
        "resource_type":   "image",
        "overwrite":       True,
        "transformation":  [{"quality": "auto:good", "fetch_format": "auto"}],
    }
    if public_id:
        kwargs["public_id"] = public_id

    try:
        result = await asyncio.get_event_loop().run_in_executor(
            None, lambda: cloudinary.uploader.upload(io.BytesIO(contents), **kwargs)
        )
    except Exception as e:
        logging.getLogger(__name__).error("Cloudinary upload failed: %s", e)
        raise HTTPException(502, f"Cloudinary upload failed: {str(e)}")

    return {
        "url":       result["secure_url"],
        "public_id": result["public_id"],
        "width":     result.get("width"),
        "height":    result.get("height"),
        "format":    result.get("format"),
        "bytes":     result.get("bytes"),
    }


# ── Endpoints ─────────────────────────────────────────────────────────────────

@router.post("/image", summary="Upload a single image")
async def upload_image(
    file:       UploadFile         = File(...),
    context:    str                = Query("palace", description="palace|hall|event|product|avatar|hotel|room"),
    public_id:  Optional[str]      = Query(None),
    request:    Request            = None,
    user                           = Depends(get_current_user),
):
    _validate_file(file)
    # Admins can upload any context; palace/hotel owners can upload palace/hall images; everyone can upload avatars
    is_owner = user.role in (UserRole.palace_owner, UserRole.hotel_owner)
    if context not in ("avatar",) and user.role != UserRole.admin and not is_owner:
        raise HTTPException(403, "Only admins or palace owners can upload images in this context")
    if context in PALACE_OWNER_CONTEXTS and is_owner:
        pass  # palace_owner is authorised for palace/hall contexts
    elif context not in ("avatar",) and is_owner:
        raise HTTPException(403, "Palace owners can only upload images for party palaces or banquet halls")
    folder = FOLDER_MAP.get(context, "krazynepal/misc")
    result = await _upload_to_cloudinary(file, folder, public_id)
    await log_action(str(user.id), "upload_image", context, result["public_id"], request)
    return {"message": "Upload successful", **result}


@router.post("/images", summary="Upload multiple images (max 10)")
async def upload_multiple(
    files:   List[UploadFile] = File(...),
    context: str              = Query("palace"),
    request: Request          = None,
    user                      = Depends(get_current_user),
):
    if len(files) > 10:
        raise HTTPException(400, "Maximum 10 images per request")

    is_owner = user.role in (UserRole.palace_owner, UserRole.hotel_owner)
    if context not in ("avatar",) and user.role != UserRole.admin and not is_owner:
        raise HTTPException(403, "Only admins or palace owners can upload images in this context")
    if context in PALACE_OWNER_CONTEXTS and is_owner:
        pass  # palace_owner is authorised for palace/hall contexts
    elif context not in ("avatar",) and is_owner:
        raise HTTPException(403, "Palace owners can only upload images for party palaces or banquet halls")
    folder  = FOLDER_MAP.get(context, "krazynepal/misc")
    for f in files:
        _validate_file(f)

    # Concurrently upload to prevent hitting cPanel 30-60s gateway timeouts
    results = await asyncio.gather(*[_upload_to_cloudinary(f, folder) for f in files])

    await log_action(str(user.id), "upload_images", context, f"{len(results)} files", request)
    return {"message": f"{len(results)} images uploaded", "images": results}


@router.post("/avatar", summary="Upload user avatar")
async def upload_avatar(
    file:    UploadFile = File(...),
    request: Request    = None,
    user                = Depends(get_current_user),
):
    _validate_file(file)
    result = await _upload_to_cloudinary(
        file,
        folder    = "krazynepal/avatars",
        public_id = f"user_{user.id}",
    )

    # Persist to user record
    from app.models.user import User
    u = await User.get(str(user.id))
    if u:
        u.avatar = result["url"]
        await u.save()

    await log_action(str(user.id), "upload_avatar", "user", str(user.id), request)
    return {"message": "Avatar updated", "url": result["url"]}


@router.delete("/image", summary="Delete image from Cloudinary (admin)")
async def delete_image(
    public_id: str  = Query(...),
    request:   Request = None,
    admin              = Depends(get_admin_user),
):
    try:
        result = cloudinary.uploader.destroy(public_id)
    except Exception as e:
        logging.getLogger(__name__).error("Cloudinary delete failed: %s", e)
        raise HTTPException(500, "Failed to delete image")

    await log_action(str(admin.id), "delete_image", "upload", public_id, request)
    return {"message": "Image deleted", "result": result}


from collections import defaultdict
import time

_public_upload_limits: dict[str, list[float]] = defaultdict(list)
PUBLIC_UPLOAD_MAX = 10
PUBLIC_UPLOAD_WINDOW = 600  # 10 minutes


@router.post("/public", summary="Public upload for registration documents")
async def upload_public_document(
    request: Request,
    file: UploadFile = File(...),
):
    """Intentionally unauthenticated — used during hotel-owner registration
    before the user has an account. Size, type, and IP rate limits are strictly enforced."""
    client_ip = request.client.host if request.client else "unknown"
    if settings.TRUST_PROXY_HEADERS:
        cf_ip = request.headers.get("CF-Connecting-IP")
        if cf_ip:
            client_ip = cf_ip.strip()
        else:
            xff = request.headers.get("X-Forwarded-For")
            if xff:
                client_ip = xff.split(",")[0].strip()

    now = time.time()
    _public_upload_limits[client_ip] = [t for t in _public_upload_limits[client_ip] if now - t < PUBLIC_UPLOAD_WINDOW]
    if len(_public_upload_limits[client_ip]) >= PUBLIC_UPLOAD_MAX:
        raise HTTPException(
            status_code=429,
            detail="Too many document upload requests. Please wait a few minutes before trying again."
        )
    _public_upload_limits[client_ip].append(now)

    import secrets
    _validate_file(file)
    pub_id = f"reg_doc_{secrets.token_hex(16)}"
    result = await _upload_to_cloudinary(file, "krazynepal/registrations", public_id=pub_id)
    return {"url": result["url"], "public_id": result["public_id"]}
