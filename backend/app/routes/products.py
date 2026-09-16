from fastapi import APIRouter, HTTPException, Depends, Query, Request
from pydantic import BaseModel, Field
from typing import Optional, List
from datetime import datetime, timezone
import re

from app.models.ecommerce import Product
from app.auth.dependencies import get_current_user, get_admin_user
from app.utils import slugify
from app.utils.helpers import log_action

router = APIRouter()


# ── Schemas ───────────────────────────────────────────────────────────────────

class ProductCreate(BaseModel):
    name: str
    description: str
    category: str
    price: float = Field(..., ge=0, description="Price must be non-negative")
    compare_price: Optional[float] = Field(None, ge=0, description="Compare price must be non-negative")
    sku: Optional[str] = None
    stock: int = Field(0, ge=0, description="Stock must be non-negative")
    images: List[str] = []
    tags: List[str] = []
    is_featured: bool = False


class ProductUpdate(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None
    category: Optional[str] = None
    price: Optional[float] = Field(None, ge=0, description="Price must be non-negative")
    compare_price: Optional[float] = Field(None, ge=0, description="Compare price must be non-negative")
    sku: Optional[str] = None
    stock: Optional[int] = Field(None, ge=0, description="Stock must be non-negative")
    images: Optional[List[str]] = None
    tags: Optional[List[str]] = None
    is_featured: Optional[bool] = None
    is_active: Optional[bool] = None


# ── Product Endpoints ─────────────────────────────────────────────────────────

@router.get("")
async def list_products(
    category: Optional[str] = None,
    featured: Optional[bool] = None,
    min_price: Optional[float] = None,
    max_price: Optional[float] = None,
    search: Optional[str] = None,
    sort: str = "created_at",
    page: int = Query(1, ge=1),
    limit: int = Query(12, le=100),
):
    query: dict = {"is_active": True}
    if category:
        query["category"] = category
    if featured is not None:
        query["is_featured"] = featured
    if min_price is not None:
        query.setdefault("price", {})["$gte"] = min_price
    if max_price is not None:
        query.setdefault("price", {})["$lte"] = max_price
    if search:
        search_escaped = re.escape(search)
        query["$or"] = [
            {"name": {"$regex": search_escaped, "$options": "i"}},
            {"description": {"$regex": search_escaped, "$options": "i"}},
            {"tags": {"$in": [search]}},
        ]

    products = (
        await Product.find(query)
        .sort([(sort, -1)])
        .skip((page - 1) * limit)
        .limit(limit)
        .to_list()
    )
    total = await Product.find(query).count()
    return {"data": [p.model_dump(by_alias=True) for p in products], "total": total, "page": page}


@router.get("/categories")
async def get_categories():
    pipeline = [
        {"$match": {"is_active": True}},
        {"$group": {"_id": "$category", "count": {"$sum": 1}}},
        {"$sort": {"count": -1}},
    ]
    from app.database.connection import get_db
    db = get_db()
    categories = await db["products"].aggregate(pipeline).to_list(length=None)
    return {"categories": [{"name": c["_id"], "count": c["count"]} for c in categories]}


@router.get("/{slug}")
async def get_product(slug: str):
    product = await Product.find_one(Product.slug == slug, Product.is_active == True)
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")
    return product.model_dump(by_alias=True)


@router.post("", status_code=201, dependencies=[Depends(get_admin_user)])
async def create_product(body: ProductCreate):
    from app.utils.sku import generate_unique_sku
    data = body.model_dump()
    if not data.get("sku"):
        data["sku"] = await generate_unique_sku("PRD", Product)
    product = Product(**data, slug=slugify(body.name))
    await product.insert()
    return product.model_dump(by_alias=True)


@router.patch("/{product_id}", dependencies=[Depends(get_admin_user)])
async def update_product(product_id: str, body: ProductUpdate):
    product = await Product.get(product_id)
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")
    update_data = body.model_dump(exclude_unset=True)
    if "name" in update_data:
        product.slug = slugify(update_data["name"])
    for k, v in update_data.items():
        if hasattr(product, k):
            setattr(product, k, v)
    product.updated_at = datetime.now(timezone.utc)
    await product.save()
    return product.model_dump(by_alias=True)


@router.delete("/{product_id}", dependencies=[Depends(get_admin_user)])
async def delete_product(product_id: str, request: Request, admin=Depends(get_admin_user)):
    product = await Product.get(product_id)
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")
    product.is_active = False
    await product.save()
    await log_action(str(admin.id), "delete_product", "product", product_id, request)
    return {"message": "Product deactivated"}

