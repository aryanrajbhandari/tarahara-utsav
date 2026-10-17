from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse
from bson.errors import InvalidId
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.trustedhost import TrustedHostMiddleware
from contextlib import asynccontextmanager
import asyncio
import logging
from typing import Optional

from app.database.connection import connect_db, disconnect_db
from app.middleware.rate_limit import RateLimitMiddleware
from app.middleware.logging import LoggingMiddleware
from app.middleware.security import SecurityHeadersMiddleware
from app.config.settings import settings

from app.routes.auth          import router as auth_router
from app.routes.palaces       import router as palaces_router
from app.routes.banquet_halls import router as banquet_halls_router
hotels_router = palaces_router
rooms_router = banquet_halls_router
from app.routes.bookings import router as bookings_router
from app.routes.events   import router as events_router
from app.routes.tickets  import router as tickets_router
from app.routes.products import router as products_router
from app.routes.orders   import router as orders_router
from app.routes.users    import router as users_router
from app.routes.admin    import router as admin_router
from app.routes.payments import router as payments_router
from app.routes.reviews  import router as reviews_router
from app.routes.upload   import router as upload_router
from app.routes.voting   import router as voting_router
from app.routes.ads      import router as ads_router
from app.routes.platforms import router as platforms_router
from app.routes.banners  import router as banners_router
from app.routes.inquiries import router as inquiries_router

from pathlib import Path
from logging.handlers import RotatingFileHandler

logger = logging.getLogger(__name__)

# Configure file-based logging for cPanel / Phusion Passenger debugging
BASE_DIR = Path(__file__).resolve().parent.parent
LOG_FILE = BASE_DIR / "passenger_error.log"

try:
    file_handler = RotatingFileHandler(
        str(LOG_FILE),
        maxBytes=10 * 1024 * 1024,  # 10 MB limit
        backupCount=3,
        encoding="utf-8",
    )
    file_handler.setLevel(logging.INFO)
    file_handler.setFormatter(
        logging.Formatter("%(asctime)s [%(levelname)s] [pid:%(process)d] %(name)s: %(message)s")
    )
    root_logger = logging.getLogger()
    if not any(isinstance(h, RotatingFileHandler) for h in root_logger.handlers):
        root_logger.addHandler(file_handler)
except Exception as log_err:
    logger.warning("Could not initialize file-based log handler: %s", log_err)


async def _inventory_expiry_loop():
    """Periodically reconcile pending ConnectIPS payments and release inventory
    held by stale pending orders, bookings, and tickets.
    Note: On cPanel shared hosting, Passenger worker processes may be terminated when idle.
    It is recommended to run periodic cleanups via cPanel Cron Jobs instead.
    """
    from app.routes.orders import expire_stale_pending_orders
    from app.routes.bookings import expire_stale_pending_bookings
    from app.routes.tickets import expire_stale_pending_tickets
    from app.routes.payments import reconcile_stale_pending_payments
    while True:
        try:
            # 1. First reconcile pending ConnectIPS payments so paid users get their tickets/orders
            reconciled = await reconcile_stale_pending_payments(max_age_minutes=5)
            if reconciled:
                logger.info("Background reconciled %s pending ConnectIPS payment(s)", reconciled)

            # 2. Then release genuine unpaid reservations
            order_count = await expire_stale_pending_orders()
            booking_count = await expire_stale_pending_bookings()
            ticket_count = await expire_stale_pending_tickets()
            if order_count or booking_count or ticket_count:
                logger.info(
                    f"Expired stale pending reservations: "
                    f"{order_count} order(s), {booking_count} booking(s), {ticket_count} ticket(s)"
                )
        except Exception:
            logger.exception("Inventory expiry & payment reconciliation loop failed")
        await asyncio.sleep(300)


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Lifespan context manager for standard ASGI servers (Uvicorn / pytest)."""
    await connect_db()
    expiry_task = None
    if settings.ENABLE_INVENTORY_EXPIRY_LOOP:
        expiry_task = asyncio.create_task(_inventory_expiry_loop())
    yield
    if expiry_task and not expiry_task.done():
        expiry_task.cancel()
    await disconnect_db()


app = FastAPI(
    title       = "KrazyNepal API",
    description = "Premium Hotel Booking, Events & Ecommerce Platform",
    version     = "1.0.0",
    docs_url    = "/api/docs",
    redoc_url   = "/api/redoc",
    lifespan    = lifespan,
)

@app.exception_handler(InvalidId)
async def invalid_object_id_handler(request: Request, exc: InvalidId):
    return JSONResponse(
        status_code=400,
        content={"detail": "Invalid Object ID format provided in the URL or payload"},
    )

# ── Lazy DB Connection Middleware (For WSGI / a2wsgi environments) ───────────
@app.middleware("http")
async def ensure_db_connected(request: Request, call_next):
    """Ensure MongoDB connection is open even when running under WSGI servers
    (Phusion Passenger) where ASGI lifespan events are not executed."""
    # Skip DB initialization for CORS preflights and public probe/docs endpoints
    if request.method == "OPTIONS" or request.url.path in (
        "/",
        "/health",
        "/api/docs",
        "/api/redoc",
        "/openapi.json",
        "/api/v1/events/promo-modal",
    ):
        return await call_next(request)

    import app.database.connection as conn
    if conn.client is None:
        try:
            await connect_db()
        except Exception as db_err:
            logger.error("Database connection initialization failed: %s", db_err)
            return JSONResponse(
                status_code=503,
                content={
                    "detail": "Database connection unavailable. Please verify MONGODB_URL and Atlas IP whitelist.",
                },
            )
    return await call_next(request)

# ── Middleware ──────────────────────────────────────────────────────────────
app.add_middleware(
    CORSMiddleware,
    allow_origins     = settings.ALLOWED_ORIGINS,
    allow_origin_regex= settings.ALLOWED_ORIGIN_REGEX,
    allow_credentials = True,
    allow_methods     = ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allow_headers     = ["*"],
    expose_headers    = ["*"],
)
if "*" not in settings.ALLOWED_HOSTS:
    app.add_middleware(TrustedHostMiddleware, allowed_hosts=settings.ALLOWED_HOSTS)
app.add_middleware(RateLimitMiddleware)
app.add_middleware(LoggingMiddleware)
app.add_middleware(SecurityHeadersMiddleware)

# ── Routes ──────────────────────────────────────────────────────────────────
V1 = "/api/v1"

app.include_router(auth_router,          prefix=f"{V1}/auth",          tags=["Auth"])
app.include_router(palaces_router,        prefix=f"{V1}/palaces",       tags=["Party Palaces"])
app.include_router(palaces_router,        prefix=f"{V1}/hotels",        tags=["Party Palaces"])
app.include_router(banquet_halls_router,  prefix=f"{V1}/banquet-halls", tags=["Banquet Halls"])
app.include_router(banquet_halls_router,  prefix=f"{V1}/rooms",         tags=["Banquet Halls"])
app.include_router(bookings_router, prefix=f"{V1}/bookings", tags=["Bookings"])
app.include_router(events_router,   prefix=f"{V1}/events",   tags=["Events"])
app.include_router(tickets_router,  prefix=f"{V1}/tickets",  tags=["Tickets"])
app.include_router(products_router, prefix=f"{V1}/products", tags=["Products"])
app.include_router(orders_router,   prefix=f"{V1}/orders",   tags=["Orders"])
app.include_router(users_router,    prefix=f"{V1}/users",    tags=["Users"])
app.include_router(admin_router,    prefix=f"{V1}/admin",    tags=["Admin"])
app.include_router(payments_router, prefix=f"{V1}/payments", tags=["Payments"])
app.include_router(reviews_router,  prefix=f"{V1}/reviews",  tags=["Reviews"])
app.include_router(upload_router,   prefix=f"{V1}/upload",   tags=["Upload"])
app.include_router(voting_router,   prefix=f"{V1}/voting",   tags=["Voting"])
app.include_router(ads_router,      prefix=f"{V1}/ads",      tags=["Advertising"])
app.include_router(platforms_router, prefix=V1, tags=["Platforms & Allocations"])
app.include_router(banners_router,   prefix=f"{V1}/banners",  tags=["Hero Banners"])
app.include_router(inquiries_router, prefix=f"{V1}/inquiries", tags=["Partner Inquiries"])


@app.get("/", tags=["Health"])
async def root():
    return {"service": "KrazyNepal API", "status": "operational", "version": "1.0.0"}


@app.get("/health", tags=["Health"])
async def health():
    import app.database.connection as conn
    db_status = "healthy"
    try:
        if conn.client is None:
            await connect_db()
        if conn.client:
            await conn.client.admin.command("ping")
        else:
            db_status = "disconnected"
    except Exception as e:
        logger.error("Health check database ping failed: %s", e)
        db_status = "unreachable"

    if db_status != "healthy":
        return JSONResponse(
            status_code=503,
            content={"status": "degraded", "database": db_status},
        )

    return {"status": "healthy", "database": "connected"}


@app.api_route(f"{V1}/system/cleanup", methods=["GET", "POST"], tags=["System Maintenance"])
async def trigger_cleanup(key: Optional[str] = None):
    """Trigger cleanup of stale pending bookings, orders, and tickets via cron or webhook."""
    if settings.SECRET_KEY and key != settings.SECRET_KEY:
        return JSONResponse(status_code=403, content={"error": "Invalid or missing cron key"})

    from app.routes.orders import expire_stale_pending_orders
    from app.routes.bookings import expire_stale_pending_bookings
    from app.routes.tickets import expire_stale_pending_tickets

    orders = await expire_stale_pending_orders()
    bookings = await expire_stale_pending_bookings()
    tickets = await expire_stale_pending_tickets()

    return {
        "status": "success",
        "released": {
            "orders": orders,
            "bookings": bookings,
            "tickets": tickets,
        },
    }
