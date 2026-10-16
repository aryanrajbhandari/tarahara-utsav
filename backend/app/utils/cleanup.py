"""
backend/app/utils/cleanup.py

Cron-friendly maintenance script to expire stale pending orders, bookings,
and tickets and return inventory/slots back to available pools.
Can be run via cPanel Cron Jobs:
    python -m app.utils.cleanup
"""

import asyncio
import logging
from app.database.connection import connect_db, disconnect_db
from app.routes.orders import expire_stale_pending_orders
from app.routes.bookings import expire_stale_pending_bookings
from app.routes.tickets import expire_stale_pending_tickets

logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(message)s")
logger = logging.getLogger("cleanup")


async def run_cleanup():
    logger.info("Starting stale reservation and order cleanup...")
    await connect_db()
    try:
        order_count = await expire_stale_pending_orders()
        booking_count = await expire_stale_pending_bookings()
        ticket_count = await expire_stale_pending_tickets()
        total = order_count + booking_count + ticket_count
        if total > 0:
            logger.info(
                f"Cleanup complete. Released: {order_count} order(s), "
                f"{booking_count} booking(s), {ticket_count} ticket(s)."
            )
        else:
            logger.info("Cleanup complete. No stale records found.")
    finally:
        await disconnect_db()


if __name__ == "__main__":
    asyncio.run(run_cleanup())
