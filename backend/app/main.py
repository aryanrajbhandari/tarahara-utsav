from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse
from bson.errors import InvalidId
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.trustedhost import TrustedHostMiddleware
from contextlib import asynccontextmanager
import asyncio
import logging

from app.database.connection import connect_db, disconnect_db
from app.middleware.rate_limit import RateLimitMiddleware
from app.middleware.logging import LoggingMiddleware
from app.middleware.security import SecurityHeadersMiddleware
from app.config.settings import settings

from app.routes.auth     import router as auth_router
from app.routes.hotels   import router as hotels_router
from app.routes.rooms    import router as rooms_router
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

logger = logging.getLogger(__name__)


async def _inventory_expiry_loop():
    """Periodically release inventory held by stale pending orders, bookings, and tickets."""
    from app.routes.orders import expire_stale_pending_orders
    from app.routes.bookings import expire_stale_pending_bookings
    from app.routes.tickets import expire_stale_pending_tickets
    while True:
        try:
            order_count = await expire_stale_pending_orders()
            booking_count = await expire_stale_pending_bookings()
            ticket_count = await expire_stale_pending_tickets()
            if order_count or booking_count or ticket_count:
                logger.info(
                    f"Expired stale pending reservations: "
                    f"{order_count} order(s), {booking_count} booking(s), {ticket_count} ticket(s)"
                )
        except Exception:
            logger.exception("Inventory expiry loop failed")
        await asyncio.sleep(300)


@asynccontextmanager
async def lifespan(app: FastAPI):
    await connect_db()
    expiry_task = asyncio.create_task(_inventory_expiry_loop())
    yield
    expiry_task.cancel()
    await disconnect_db()


app = FastAPI(
    title       = "TaraHarAutsav API",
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

# ── Middleware ──────────────────────────────────────────────────────────────
app.add_middleware(
    CORSMiddleware,
    allow_origins     = settings.ALLOWED_ORIGINS,
    allow_credentials = True,
    allow_methods     = ["*"],
    allow_headers     = ["*"],
)
app.add_middleware(TrustedHostMiddleware, allowed_hosts=settings.ALLOWED_HOSTS)
app.add_middleware(RateLimitMiddleware)
app.add_middleware(LoggingMiddleware)
app.add_middleware(SecurityHeadersMiddleware)

# ── Routes ──────────────────────────────────────────────────────────────────
V1 = "/api/v1"

app.include_router(auth_router,     prefix=f"{V1}/auth",     tags=["Auth"])
app.include_router(hotels_router,   prefix=f"{V1}/hotels",   tags=["Hotels"])
app.include_router(rooms_router,    prefix=f"{V1}/rooms",    tags=["Rooms"])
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


@app.get("/", tags=["Health"])
async def root():
    return {"service": "TaraHarAutsav API", "status": "operational", "version": "1.0.0"}


@app.get("/health", tags=["Health"])
async def health():
    import app.database.connection as conn
    db_status = "healthy"
    try:
        if conn.client is None:
            db_status = "disconnected"
        else:
            await conn.client.admin.command("ping")
    except Exception as e:
        logger.error("Health check database ping failed: %s", e)
        db_status = "unreachable"

    if db_status != "healthy":
        return JSONResponse(
            status_code=503,
            content={"status": "degraded", "database": db_status},
        )

    return {"status": "healthy", "database": "connected"}
