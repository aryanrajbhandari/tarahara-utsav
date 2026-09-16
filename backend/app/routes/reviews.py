from fastapi import APIRouter, HTTPException, Depends, Query
from fastapi import Request
from pydantic import BaseModel, Field
from typing import Optional, List
from datetime import datetime
import html

from app.models.review import Review
from app.models.hotel import Hotel
from app.models.event import Event, Ticket
from app.models.ecommerce import Product, Order
from app.models.booking import Booking
from app.models.user import UserRole
from app.auth.dependencies import get_current_user, get_admin_user
from app.utils.helpers import log_action

router = APIRouter()

TARGET_MODELS = {
    "hotel":   Hotel,
    "event":   Event,
    "product": Product,
}


# ── Schemas ───────────────────────────────────────────────────────────────────

class ReviewCreate(BaseModel):
    target_id:   str
    target_type: str          # "hotel" | "event" | "product"
    rating:      int          # 1–5
    title:       Optional[str] = Field(None, max_length=150)
    body:        str = Field(..., min_length=1, max_length=2000)
    images:      List[str]    = Field(default=[], max_length=10)


class ReviewUpdate(BaseModel):
    rating: Optional[int]  = None
    title:  Optional[str]  = Field(None, max_length=150)
    body:   Optional[str]  = Field(None, min_length=1, max_length=2000)


# ── Helpers ───────────────────────────────────────────────────────────────────

async def _recalc_rating(target_id: str, target_type: str):
    """Recompute avg_rating and review_count on the parent document."""
    model = TARGET_MODELS.get(target_type)
    if not model:
        return
    reviews  = await Review.find({"target_id": target_id, "target_type": target_type, "is_approved": True}).to_list()
    count    = len(reviews)
    avg      = round(sum(r.rating for r in reviews) / count, 2) if count else 0.0
    doc      = await model.get(target_id)
    if doc:
        doc.avg_rating   = avg
        doc.review_count = count
        await doc.save()


async def _has_purchased(user_id: str, target_id: str, target_type: str) -> bool:
    """Verify the user actually used the product/stayed/attended before reviewing."""
    if target_type == "hotel":
        return bool(await Booking.find_one({
            "user_id":  user_id,
            "hotel_id": target_id,
            "status":   {"$in": ["confirmed", "completed"]},
        }))
    if target_type == "product":
        return bool(await Order.find_one({
            "user_id":          user_id,
            "items.product_id": target_id,
            "status":           {"$in": ["confirmed", "shipped", "delivered"]},
        }))
    if target_type == "event":
        return bool(await Ticket.find_one({
            "user_id":  user_id,
            "event_id": target_id,
            "status":   {"$in": ["active", "used"]},
        }))
    return False


# ── Public Endpoints ──────────────────────────────────────────────────────────

@router.get("", summary="List reviews for a target")
async def list_reviews(
    target_id:   str,
    target_type: str,
    rating:      Optional[int]  = None,
    sort:        str = "created_at",
    page:        int = Query(1, ge=1),
    limit:       int = Query(10, le=100),
):
    if target_type not in TARGET_MODELS:
        raise HTTPException(400, f"target_type must be one of: {list(TARGET_MODELS)}")

    query: dict = {
        "target_id":   target_id,
        "target_type": target_type,
        "is_approved": True,
    }
    if rating:
        query["rating"] = rating

    reviews = (
        await Review.find(query)
        .sort([(sort, -1)])
        .skip((page - 1) * limit)
        .limit(limit)
        .to_list()
    )
    total = await Review.find(query).count()

    # Attach reviewer name (no email)
    from app.models.user import User
    result = []
    for r in reviews:
        d    = r.model_dump(by_alias=True)
        user = await User.get(r.user_id)
        d["reviewer"] = {
            "name":   f"{user.first_name} {user.last_name[0]}." if user else "Anonymous",
            "avatar": user.avatar if user else None,
        }
        result.append(d)

    return {"data": result, "total": total, "page": page}


@router.get("/summary/{target_type}/{target_id}", summary="Rating summary (star breakdown)")
async def review_summary(target_id: str, target_type: str):
    reviews = await Review.find({
        "target_id":   target_id,
        "target_type": target_type,
        "is_approved": True,
    }).to_list()

    total = len(reviews)
    if total == 0:
        return {"total": 0, "average": 0.0, "breakdown": {}}

    breakdown = {str(i): 0 for i in range(1, 6)}
    for r in reviews:
        breakdown[str(r.rating)] += 1

    return {
        "total":     total,
        "average":   round(sum(r.rating for r in reviews) / total, 2),
        "breakdown": breakdown,
    }


# ── Authenticated Endpoints ───────────────────────────────────────────────────

@router.post("", status_code=201, summary="Submit a review")
async def create_review(body: ReviewCreate, request: Request, user=Depends(get_current_user)):
    if body.target_type not in TARGET_MODELS:
        raise HTTPException(400, f"Invalid target_type")

    if not (1 <= body.rating <= 5):
        raise HTTPException(400, "Rating must be between 1 and 5")

    # Prevent duplicate reviews
    existing = await Review.find_one({
        "user_id":     str(user.id),
        "target_id":   body.target_id,
        "target_type": body.target_type,
    })
    if existing:
        raise HTTPException(409, "You have already reviewed this item")

    # Verify purchase
    purchased = await _has_purchased(str(user.id), body.target_id, body.target_type)
    if not purchased:
        raise HTTPException(403, "You must have booked/bought/attended this to leave a review")

    clean_title = html.escape(body.title.strip()) if body.title else None
    clean_body  = html.escape(body.body.strip())

    review = Review(
        user_id     = str(user.id),
        target_id   = body.target_id,
        target_type = body.target_type,
        rating      = body.rating,
        title       = clean_title,
        body        = clean_body,
        images      = body.images,
        is_approved = True,   # auto-approve; set False for moderation queue
    )
    await review.insert()
    await _recalc_rating(body.target_id, body.target_type)
    await log_action(str(user.id), "create_review", "review", str(review.id), request)

    return review.model_dump(by_alias=True)


@router.patch("/{review_id}", summary="Edit your review")
async def update_review(review_id: str, body: ReviewUpdate, user=Depends(get_current_user)):
    review = await Review.get(review_id)
    if not review:
        raise HTTPException(404, "Review not found")
    if str(review.user_id) != str(user.id):
        raise HTTPException(403, "You can only edit your own reviews")

    updates = body.model_dump(exclude_none=True)
    if "rating" in updates and not (1 <= updates["rating"] <= 5):
        raise HTTPException(400, "Rating must be between 1 and 5")

    if "title" in updates and updates["title"]:
        updates["title"] = html.escape(updates["title"].strip())
    if "body" in updates and updates["body"]:
        updates["body"] = html.escape(updates["body"].strip())

    for k, v in updates.items():
        setattr(review, k, v)
    await review.save()
    await _recalc_rating(review.target_id, review.target_type)
    return review.model_dump(by_alias=True)


@router.delete("/{review_id}", summary="Delete your review")
async def delete_review(review_id: str, request: Request, user=Depends(get_current_user)):
    review = await Review.get(review_id)
    if not review:
        raise HTTPException(404, "Review not found")
    if str(review.user_id) != str(user.id) and user.role != UserRole.admin:
        raise HTTPException(403, "Access denied")

    target_id   = review.target_id
    target_type = review.target_type
    await review.delete()
    await _recalc_rating(target_id, target_type)
    await log_action(str(user.id), "delete_review", "review", review_id, request)
    return {"message": "Review deleted"}


# ── Admin Endpoints ───────────────────────────────────────────────────────────

@router.get("/admin/all", summary="All reviews (admin)", dependencies=[Depends(get_admin_user)])
async def admin_all_reviews(
    target_type: Optional[str]  = None,
    is_approved: Optional[bool] = None,
    rating:      Optional[int]  = None,
    page:  int = Query(1, ge=1),
    limit: int = Query(20, le=100),
):
    query: dict = {}
    if target_type:             query["target_type"] = target_type
    if is_approved is not None: query["is_approved"] = is_approved
    if rating:                  query["rating"]      = rating

    reviews = (
        await Review.find(query)
        .sort([("created_at", -1)])
        .skip((page - 1) * limit)
        .limit(limit)
        .to_list()
    )
    total = await Review.find(query).count()
    return {"data": [r.model_dump(by_alias=True) for r in reviews], "total": total, "page": page}


@router.patch(
    "/admin/{review_id}/approve",
    summary="Approve a pending review",
    dependencies=[Depends(get_admin_user)],
)
async def admin_approve_review(review_id: str, request: Request, admin=Depends(get_admin_user)):
    review = await Review.get(review_id)
    if not review:
        raise HTTPException(404, "Review not found")
    review.is_approved = True
    await review.save()
    await _recalc_rating(review.target_id, review.target_type)
    await log_action(str(admin.id), "approve_review", "review", review_id, request)
    return {"message": "Review approved"}
