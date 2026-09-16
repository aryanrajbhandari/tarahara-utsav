from beanie import Document
from pydantic import BaseModel, Field
from typing import Optional, List
from datetime import datetime, timezone
from enum import Enum
import pymongo

class Product(Document):
    name: str
    slug: str
    description: str
    category: str
    images: List[str] = []
    price: float
    compare_price: Optional[float] = None  # strike-through price
    sku: Optional[str] = None
    stock: int = 0
    weight: Optional[float] = None
    tags: List[str] = []
    is_active: bool = True
    is_featured: bool = False
    avg_rating: float = 0.0
    review_count: int = 0
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    updated_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

    class Settings:
        name = "products"
        indexes = [
            pymongo.IndexModel([("slug", pymongo.ASCENDING)], unique=True),
            pymongo.IndexModel([("category", pymongo.ASCENDING)]),
            pymongo.IndexModel([("is_featured", pymongo.DESCENDING)]),
            pymongo.IndexModel([("price", pymongo.ASCENDING)]),
        ]

class OrderStatus(str, Enum):
    pending = "pending"
    confirmed = "confirmed"
    shipped = "shipped"
    delivered = "delivered"
    cancelled = "cancelled"

class OrderItem(BaseModel):
    product_id: str
    name: str
    price: float
    quantity: int
    image: Optional[str] = None

class Order(Document):
    user_id: str
    order_number: str
    items: List[dict]  # OrderItem embedded
    subtotal: float
    discount: float = 0.0
    coupon_code: Optional[str] = None
    shipping: float = 0.0
    total: float
    status: OrderStatus = OrderStatus.pending
    payment_id: Optional[str] = None
    shipping_address: dict
    tracking_number: Optional[str] = None
    notes: Optional[str] = None
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    updated_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

    class Settings:
        name = "orders"
        indexes = [
            pymongo.IndexModel([("user_id", pymongo.ASCENDING)]),
            pymongo.IndexModel([("order_number", pymongo.ASCENDING)], unique=True),
            pymongo.IndexModel([("status", pymongo.ASCENDING)]),
        ]

class Coupon(Document):
    code: str
    discount_rate: float
    is_active: bool = True
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

    class Settings:
        name = "coupons"
        indexes = [
            pymongo.IndexModel([("code", pymongo.ASCENDING)], unique=True),
        ]
