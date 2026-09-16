from fastapi import APIRouter, HTTPException, Depends, Query
from fastapi import Request
from pydantic import BaseModel, Field
from typing import Optional, List
from datetime import datetime, timedelta, timezone
import secrets
from beanie import PydanticObjectId

from app.models.ecommerce import Order, OrderStatus, Product, Coupon
from app.models.core import AppConfig
from app.models.user import UserRole
from app.auth.dependencies import get_current_user
from app.utils.helpers import log_action

router = APIRouter()



# Pending (unpaid) orders hold inventory; expire them after this long
PENDING_ORDER_TTL_MINUTES = 30


# ── Schemas ───────────────────────────────────────────────────────────────────

class OrderItemIn(BaseModel):
    product_id: str
    quantity: int = Field(..., ge=1, le=100, description="Quantity must be between 1 and 100")

class ShippingAddress(BaseModel):
    full_name: str
    street: str
    city: str
    state: str
    country: str
    zip_code: str
    phone: str

class OrderCreate(BaseModel):
    items: List[OrderItemIn]
    shipping_address: ShippingAddress
    coupon_code: Optional[str] = None
    notes: Optional[str] = None


# ── Customer Endpoints ────────────────────────────────────────────────────────

async def expire_stale_pending_orders() -> int:
    """Cancel pending orders older than the TTL and return stock to inventory."""
    cutoff = datetime.now(timezone.utc) - timedelta(minutes=PENDING_ORDER_TTL_MINUTES)
    stale = await Order.find(
        Order.status == OrderStatus.pending,
        Order.created_at < cutoff,
    ).to_list()
    for order in stale:
        order.status = OrderStatus.cancelled
        order.updated_at = datetime.now(timezone.utc)
        await order.save()
        for item in order.items:
            await Product.get_motor_collection().update_one(
                {"_id": PydanticObjectId(item["product_id"])},
                {"$inc": {"stock": item["quantity"]}},
            )
    return len(stale)


@router.post("", status_code=201, summary="Place a new order")
async def create_order(body: OrderCreate, request: Request, user=Depends(get_current_user)):
    if not body.items:
        raise HTTPException(400, "Order must contain at least one item")

    line_items = []
    subtotal   = 0.0
    deducted: List[tuple] = []  # (product_id, quantity) for rollback on failure

    for item in body.items:
        product = await Product.get(item.product_id)
        if not product or not product.is_active:
            raise HTTPException(404, f"Product {item.product_id} not found or inactive")
        if item.quantity < 1 or item.quantity > 100:
            raise HTTPException(400, "Quantity must be between 1 and 100")

        # Atomic decrement — only succeeds while enough stock remains
        result = await Product.get_motor_collection().find_one_and_update(
            {"_id": product.id, "stock": {"$gte": item.quantity}},
            {"$inc": {"stock": -item.quantity}},
        )
        if not result:
            # Roll back any stock already deducted for this order
            for pid, qty in deducted:
                await Product.get_motor_collection().update_one({"_id": pid}, {"$inc": {"stock": qty}})
            raise HTTPException(400, f"'{product.name}' only has {product.stock} in stock")
        deducted.append((product.id, item.quantity))

        line_total = round(product.price * item.quantity, 2)
        subtotal  += line_total
        line_items.append({
            "product_id": str(product.id),
            "name":       product.name,
            "price":      product.price,
            "quantity":   item.quantity,
            "image":      product.images[0] if product.images else None,
        })

    # ── Coupon ────────────────────────────────────────────────────────────────
    discount = 0.0
    if body.coupon_code:
        coupon = await Coupon.find_one({"code": body.coupon_code.upper(), "is_active": True})
        if not coupon:
            raise HTTPException(400, f"Coupon '{body.coupon_code}' is invalid or expired")
        discount = round(subtotal * coupon.discount_rate, 2)

    # ── Config (Shipping) ─────────────────────────────────────────────────────
    config = await AppConfig.find_one()
    shipping_fee = config.shipping_fee if config else 150.0
    free_shipping_threshold = config.free_shipping_threshold if config else 2000.0

    shipping = 0.0 if subtotal >= free_shipping_threshold else shipping_fee
    total    = round(subtotal - discount + shipping, 2)

    order = Order(
        user_id          = str(user.id),
        order_number     = f"ORD-{secrets.token_hex(4).upper()}",
        items            = line_items,
        subtotal         = round(subtotal, 2),
        discount         = discount,
        coupon_code      = body.coupon_code.upper() if body.coupon_code else None,
        shipping         = shipping,
        total            = total,
        shipping_address = body.shipping_address.model_dump(),
        notes            = body.notes,
    )
    await order.insert()
    await log_action(str(user.id), "create_order", "order", str(order.id), request)

    return order.model_dump(by_alias=True)


@router.get("/my", summary="Current user's order history")
async def my_orders(
    user    = Depends(get_current_user),
    status: Optional[str] = None,
    page:   int = Query(1, ge=1),
    limit:  int = Query(10, le=100),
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
    return {"data": [o.model_dump(by_alias=True) for o in orders], "total": total, "page": page}



@router.get("/{order_id}", summary="Get a single order")
async def get_order(order_id: str, user=Depends(get_current_user)):
    order = await Order.get(order_id)
    if not order:
        raise HTTPException(404, "Order not found")
    if str(order.user_id) != str(user.id) and user.role != UserRole.admin:
        raise HTTPException(403, "Access denied")
    return order.model_dump(by_alias=True)


@router.patch("/{order_id}/cancel", summary="Cancel an order (customer)")
async def cancel_order(order_id: str, request: Request, user=Depends(get_current_user)):
    order = await Order.get(order_id)
    if not order:
        raise HTTPException(404, "Order not found")
    if str(order.user_id) != str(user.id):
        raise HTTPException(403, "Access denied")
    if order.status not in (OrderStatus.pending,):
        raise HTTPException(400, f"Cannot cancel an order with status '{order.status}'")

    order.status     = OrderStatus.cancelled
    order.updated_at = datetime.now(timezone.utc)
    await order.save()

    # Restock items atomically
    for item in order.items:
        await Product.get_motor_collection().update_one(
            {"_id": PydanticObjectId(item["product_id"])},
            {"$inc": {"stock": item["quantity"]}},
        )

    await log_action(str(user.id), "cancel_order", "order", order_id, request)
    return {"message": "Order cancelled", "order_id": order_id}


@router.get("/coupon/validate", summary="Validate a coupon code before checkout")
async def validate_coupon(code: str, subtotal: float, user=Depends(get_current_user)):
    coupon = await Coupon.find_one({"code": code.upper(), "is_active": True})
    if not coupon:
        raise HTTPException(400, "Invalid or expired coupon")
    
    rate = coupon.discount_rate
    discount = round(subtotal * rate, 2)
    return {
        "valid":         True,
        "code":          code.upper(),
        "discount_rate": rate,
        "discount_amt":  discount,
        "new_subtotal":  round(subtotal - discount, 2),
    }



