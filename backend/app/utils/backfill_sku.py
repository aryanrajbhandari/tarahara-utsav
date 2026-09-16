import asyncio
import sys
import io
from app.database.connection import connect_db, disconnect_db
from app.models.ecommerce import Product
from app.models.hotel import Hotel
from app.models.event import Event
from app.utils.sku import generate_unique_sku

# Force UTF-8 output on Windows
if sys.stdout.encoding != 'utf-8':
    sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8', errors='replace')

async def backfill():
    print("Connecting to database...")
    await connect_db()
    
    print("\n--- Backfilling Products ---")
    products = await Product.find_all().to_list()
    product_count = 0
    for p in products:
        if not getattr(p, 'sku', None):
            sku = await generate_unique_sku("PRD", Product)
            p.sku = sku
            await p.save()
            print(f"Generated SKU {sku} for Product: {p.name}")
            product_count += 1
    print(f"Products backfilled: {product_count}")

    print("\n--- Backfilling Hotels ---")
    hotels = await Hotel.find_all().to_list()
    hotel_count = 0
    for h in hotels:
        if not getattr(h, 'sku', None):
            sku = await generate_unique_sku("HTL", Hotel)
            h.sku = sku
            await h.save()
            print(f"Generated SKU {sku} for Hotel: {h.name}")
            hotel_count += 1
    print(f"Hotels backfilled: {hotel_count}")

    print("\n--- Backfilling Events ---")
    events = await Event.find_all().to_list()
    event_count = 0
    for e in events:
        if not getattr(e, 'sku', None):
            sku = await generate_unique_sku("EVT", Event)
            e.sku = sku
            await e.save()
            print(f"Generated SKU {sku} for Event: {e.title}")
            event_count += 1
    print(f"Events backfilled: {event_count}")

    print("\nDisconnecting...")
    await disconnect_db()
    print("Backfill completed successfully!")

if __name__ == "__main__":
    asyncio.run(backfill())
