import asyncio
import sys
import io
import logging
from app.database.connection import connect_db, disconnect_db, get_db
from app.models.user import User, UserRole
from app.models.hotel import Hotel, Room
from app.models.event import Event, Ticket
from app.models.ecommerce import Product, Order, Coupon
from app.models.review import Review
from app.models.payment import Payment
from app.models.voting import VotingCampaign, Contestant, VoteRecord
from app.models.core import AuditLog, AppConfig
from app.utils.sku import generate_unique_sku
from app.utils.migrate_voting import run_voting_migration

# Force UTF-8 output on Windows
if sys.stdout.encoding != 'utf-8':
    sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8', errors='replace')

logger = logging.getLogger(__name__)

async def run_migration():
    print("=" * 60)
    print("Starting KrazyNepal Database Migration & Health Check")
    print("=" * 60)

    print("\n[*] Connecting to MongoDB...")
    await connect_db()
    db = get_db()
    print("✓ Connected successfully and initialized Beanie schema/indexes.")

    changes = {
        "users_updated": 0,
        "hotels_updated": 0,
        "rooms_updated": 0,
        "products_updated": 0,
        "events_updated": 0,
        "app_config_created": 0,
        "orphaned_rooms_fixed": 0,
    }

    # 1. AppConfig Singleton Check
    print("\n--- 1. Checking AppConfig ---")
    config = await AppConfig.find_one()
    if not config:
        config = AppConfig(
            is_hotel_section_enabled=True,
            shipping_fee=9.99,
            free_shipping_threshold=100.0,
        )
        await config.insert()
        changes["app_config_created"] += 1
        print("  ✓ Created default AppConfig singleton.")
    else:
        print(f"  ✓ AppConfig exists (hotel_section={config.is_hotel_section_enabled}, shipping_fee={config.shipping_fee}, threshold={config.free_shipping_threshold})")

    # 2. Users Migration
    print("\n--- 2. Checking Users ---")
    users = await User.find_all().to_list()
    print(f"  Total users found: {len(users)}")
    for user in users:
        updated = False
        if not hasattr(user, 'is_approved') or user.is_approved is None:
            user.is_approved = True
            updated = True
        if not hasattr(user, 'is_verified') or user.is_verified is None:
            user.is_verified = False
            updated = True
        if not hasattr(user, 'is_active') or user.is_active is None:
            user.is_active = True
            updated = True
        if updated:
            await user.save()
            changes["users_updated"] += 1
            print(f"  ✓ Migrated missing fields for user: {user.email}")
    print(f"  User migration complete: {changes['users_updated']} records updated.")

    # 3. Hotels Migration (SKUs, owner_id, rating defaults)
    print("\n--- 3. Checking Hotels ---")
    hotels = await Hotel.find_all().to_list()
    print(f"  Total hotels found: {len(hotels)}")
    hotel_ids = {str(h.id) for h in hotels}
    for hotel in hotels:
        updated = False
        if not getattr(hotel, 'sku', None):
            hotel.sku = await generate_unique_sku("HTL", Hotel)
            updated = True
            print(f"  ✓ Generated SKU {hotel.sku} for hotel: {hotel.name}")
        if not hasattr(hotel, 'avg_rating') or hotel.avg_rating is None:
            hotel.avg_rating = 0.0
            updated = True
        if not hasattr(hotel, 'review_count') or hotel.review_count is None:
            hotel.review_count = 0
            updated = True
        if not hasattr(hotel, 'images') or hotel.images is None:
            hotel.images = []
            updated = True
        if not hasattr(hotel, 'amenities') or hotel.amenities is None:
            hotel.amenities = []
            updated = True
        if updated:
            await hotel.save()
            changes["hotels_updated"] += 1
    print(f"  Hotel migration complete: {changes['hotels_updated']} records updated.")

    # 4. Rooms Migration (booked_nights array, check orphaned rooms)
    print("\n--- 4. Checking Rooms ---")
    rooms = await Room.find_all().to_list()
    print(f"  Total rooms found: {len(rooms)}")
    for room in rooms:
        updated = False
        if not hasattr(room, 'booked_nights') or room.booked_nights is None:
            room.booked_nights = []
            updated = True
        if not hasattr(room, 'images') or room.images is None:
            room.images = []
            updated = True
        if not hasattr(room, 'amenities') or room.amenities is None:
            room.amenities = []
            updated = True
        if room.hotel_id not in hotel_ids:
            print(f"  ⚠️ Warning: Room {room.name} ({room.id}) references unknown hotel_id {room.hotel_id}")
        if updated:
            await room.save()
            changes["rooms_updated"] += 1
    print(f"  Room migration complete: {changes['rooms_updated']} records updated.")

    # 5. Products Migration (SKUs, ratings, tags)
    print("\n--- 5. Checking Products ---")
    products = await Product.find_all().to_list()
    print(f"  Total products found: {len(products)}")
    for product in products:
        updated = False
        if not getattr(product, 'sku', None):
            product.sku = await generate_unique_sku("PRD", Product)
            updated = True
            print(f"  ✓ Generated SKU {product.sku} for product: {product.name}")
        if not hasattr(product, 'avg_rating') or product.avg_rating is None:
            product.avg_rating = 0.0
            updated = True
        if not hasattr(product, 'review_count') or product.review_count is None:
            product.review_count = 0
            updated = True
        if not hasattr(product, 'images') or product.images is None:
            product.images = []
            updated = True
        if not hasattr(product, 'tags') or product.tags is None:
            product.tags = []
            updated = True
        if updated:
            await product.save()
            changes["products_updated"] += 1
    print(f"  Product migration complete: {changes['products_updated']} records updated.")

    # 6. Events Migration (SKUs, tags, ticket categories)
    print("\n--- 6. Checking Events ---")
    events = await Event.find_all().to_list()
    print(f"  Total events found: {len(events)}")
    for event in events:
        updated = False
        if not getattr(event, 'sku', None):
            event.sku = await generate_unique_sku("EVT", Event)
            updated = True
            print(f"  ✓ Generated SKU {event.sku} for event: {event.title}")
        if not hasattr(event, 'images') or event.images is None:
            event.images = []
            updated = True
        if not hasattr(event, 'tags') or event.tags is None:
            event.tags = []
            updated = True
        if not hasattr(event, 'ticket_categories') or event.ticket_categories is None:
            event.ticket_categories = []
            updated = True
        if updated:
            await event.save()
            changes["events_updated"] += 1
    print(f"  Event migration complete: {changes['events_updated']} records updated.")

    # 7. Voting System Migration & Backfill
    print("\n--- 7. Checking Voting System & Legacy Vote Records ---")
    import app.database.connection as conn
    await run_voting_migration(client=conn.client)

    # 8. Index Sync & Collection Stats
    print("\n--- 8. Database Summary & Stats ---")
    collections = await db.list_collection_names()
    for col_name in collections:
        count = await db[col_name].count_documents({})
        indexes = await db[col_name].index_information()
        print(f"  Collection: {col_name:<20} | Documents: {count:<5} | Indexes: {len(indexes)}")

    print("\n" + "=" * 60)
    print("Migration Summary:")
    for k, v in changes.items():
        print(f"  - {k}: {v}")
    print("=" * 60)
    print("✓ All migrations and health checks completed successfully!\n")

    await disconnect_db()

if __name__ == "__main__":
    asyncio.run(run_migration())
