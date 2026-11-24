"""
KrazyNepal - Database Seeder
Run:  python -m app.utils.seed
Seeds: 1 admin user, 6 hotels, 12 rooms, 5 events, 6 products
"""
import asyncio
import os
import sys
import io
import secrets
from datetime import datetime, timedelta, timezone
from app.database.connection import connect_db
from app.models.user import User, UserRole
from app.models.hotel import Hotel, Room
from app.models.event import Event
from app.models.ecommerce import Product
from app.models.advertising import AdCampaign

from app.auth.jwt import hash_password
from app.utils.helpers import slugify

# Force UTF-8 output on Windows
if sys.stdout.encoding != 'utf-8':
    sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8', errors='replace')


# -- Admin user ----------------------------------------------------------------
_raw_admin_password = os.getenv("ADMIN_SEED_PASSWORD")
_admin_pass_is_generated = False
if not _raw_admin_password:
    _raw_admin_password = secrets.token_urlsafe(16)
    _admin_pass_is_generated = True

ADMIN = {
    "email":            os.getenv("ADMIN_EMAIL", "admin@krazynepal.com"),
    "hashed_password":  hash_password(_raw_admin_password),
    "first_name":       "Platform",
    "last_name":        "Admin",
    "role":             UserRole.admin,
    "is_active":        True,
    "is_verified":      True,
}

# -- Hotels --------------------------------------------------------------------
HOTELS = [
    dict(name="The Meridian",      type="Luxury",   city="Thamel, Kathmandu",  star=5, price=280),
    dict(name="Garden Pavilion",   type="Boutique", city="Pokhara, Nepal",      star=4, price=175),
    dict(name="Summit Lodge",      type="Resort",   city="Nagarkot, Nepal",     star=4, price=220),
    dict(name="Lakeside Villa",    type="Villa",    city="Phewa, Pokhara",       star=5, price=340),
    dict(name="Heritage House",    type="Boutique", city="Patan, Lalitpur",     star=4, price=195),
    dict(name="Cloud Nine Resort", type="Resort",   city="Bandipur, Nepal",     star=4, price=260),
]

ROOM_TYPES = [
    dict(type="Standard", multiplier=1.0,  max_guests=2, bed="Queen"),
    dict(type="Deluxe",   multiplier=1.5,  max_guests=2, bed="King"),
    dict(type="Suite",    multiplier=2.2,  max_guests=4, bed="King"),
]

# -- Events --------------------------------------------------------------------
EVENTS = [
    dict(
        title="Jazz Under the Stars", category="Music",
        venue="Thamel Garden, Kathmandu",
        days_from_now=14, price=45, qty=120,
        description="An enchanting evening of jazz beneath the Himalayan sky.",
    ),
    dict(
        title="Contemporary Art Exhibition", category="Art",
        venue="Siddhartha Art Gallery",
        days_from_now=18, price=25, qty=80,
        description="Showcasing Nepal's finest contemporary artists.",
    ),
    dict(
        title="Himalayan Food Festival", category="Food",
        venue="Durbar Square, Bhaktapur",
        days_from_now=22, price=35, qty=200,
        description="A celebration of Himalayan culinary traditions.",
    ),
    dict(
        title="Sunrise Yoga Retreat", category="Wellness",
        venue="Nagarkot Hilltop",
        days_from_now=30, price=60, qty=30,
        description="Greet the sun with guided yoga atop Nagarkot.",
    ),
    dict(
        title="Nepali Classical Concert", category="Music",
        venue="Nepal Academy, Kamaladi",
        days_from_now=35, price=30, qty=150,
        description="A night of classical Nepali ragas and compositions.",
    ),
]

# -- Products ------------------------------------------------------------------
PRODUCTS = [
    dict(name="Yak Wool Blanket",        category="Lifestyle", price=120, stock=45, compare=160),
    dict(name="Himalayan Cedar Oil",     category="Wellness",  price=48,  stock=80, compare=None),
    dict(name="Handwoven Thangka",       category="Decor",     price=280, stock=12, compare=350),
    dict(name="Trek Leather Satchel",    category="Travel",    price=195, stock=28, compare=240),
    dict(name="Singing Bowl Set",        category="Wellness",  price=85,  stock=60, compare=None),
    dict(name="Indigo Block Cushion",    category="Decor",     price=65,  stock=35, compare=85),
]


# -- Seed functions ------------------------------------------------------------

async def seed_admin():
    existing = await User.find_one(User.email == ADMIN["email"])
    if existing:
        print(f"  [skip] Admin already exists: {ADMIN['email']}")
        return
    await User(**ADMIN).insert()
    print(f"  [ok] Admin created: {ADMIN['email']}")
    if _admin_pass_is_generated:
        print(f"  [NOTICE] Generated admin password: {_raw_admin_password}")
        print("  Please record this password or configure ADMIN_SEED_PASSWORD in your environment.")
    else:
        print("  [ok] Admin configured using ADMIN_SEED_PASSWORD from environment.")


async def seed_hotels():
    for h in HOTELS:
        slug = slugify(h["name"])
        if await Hotel.find_one(Hotel.slug == slug):
            print(f"  [skip] Hotel exists: {h['name']}")
            continue
        hotel = Hotel(
            name=h["name"], slug=slug,
            description=f"A premier {h['type'].lower()} property in {h['city']}.",
            address=dict(street="Main Road", city=h["city"].split(",")[0], state="Bagmati",
                         country="Nepal", zip_code="44600"),
            type=h["type"],
            amenities=["Free WiFi", "Breakfast", "Parking", "24hr Reception"],
            images=[],
            star_rating=h["star"],
            check_in_time="14:00",
            check_out_time="11:00",
            is_active=True,
            is_featured=h["star"] == 5,
        )
        await hotel.insert()
        print(f"  [ok] Hotel: {hotel.name}")

        # Seed rooms for this hotel
        for i, rt in enumerate(ROOM_TYPES, start=1):
            room = Room(
                hotel_id=str(hotel.id),
                name=f"{rt['type']} Room",
                room_number=f"{i}0{i}",
                type=rt["type"],
                description=f"Comfortable {rt['type'].lower()} room with mountain views.",
                amenities=["AC", "Mini-bar", "Safe", "Hairdryer"],
                max_guests=rt["max_guests"],
                base_price=round(h["price"] * rt["multiplier"]),
                bed_type=rt["bed"],
                floor=i,
                is_available=True,
            )
            await room.insert()
        print(f"    [ok] {len(ROOM_TYPES)} rooms seeded")


async def seed_events():
    for e in EVENTS:
        slug = slugify(e["title"])
        start = datetime.now(timezone.utc) + timedelta(days=e["days_from_now"])
        end = start + timedelta(hours=3)
        existing = await Event.find_one(Event.slug == slug)
        if existing:
            # If the event exists but is in the past, refresh its dates into the future
            if existing.start_datetime < datetime.now(timezone.utc):
                existing.start_datetime = start
                existing.end_datetime = end
                existing.is_active = True
                await existing.save()
                print(f"  [updated] Refreshed past dates for event: {existing.title}")
            else:
                print(f"  [skip] Event exists and upcoming: {e['title']}")
            continue
        event = Event(
            title=e["title"], slug=slug,
            description=e["description"],
            category=e["category"],
            venue=e["venue"],
            address=dict(street="Main Road", city="Kathmandu", state="Bagmati", country="Nepal", zip_code="44600"),
            start_datetime=start,
            end_datetime=end,
            ticket_categories=[
                dict(name="General",  price=e["price"],     total_quantity=e["qty"],     available_quantity=e["qty"]),
                dict(name="VIP",      price=e["price"] * 2, total_quantity=e["qty"]//5,  available_quantity=e["qty"]//5),
            ],
            is_active=True,
            is_featured=e["days_from_now"] <= 20,
        )
        await event.insert()
        print(f"  [ok] Event: {event.title}")


async def seed_products():
    for p in PRODUCTS:
        slug = slugify(p["name"])
        if await Product.find_one(Product.slug == slug):
            print(f"  [skip] Product exists: {p['name']}")
            continue
        product = Product(
            name=p["name"], slug=slug,
            description=f"Premium {p['name'].lower()} crafted by Nepali artisans.",
            category=p["category"],
            price=p["price"],
            compare_price=p.get("compare"),
            stock=p["stock"],
            images=[],
            tags=[p["category"].lower(), "nepal", "handmade"],
            is_active=True,
            is_featured=p["price"] > 100,
        )
        await product.insert()
        print(f"  [ok] Product: {product.name}")


async def seed_ads():
    if await AdCampaign.find_all().count() > 0:
        print("  [skip] Ad campaigns already seeded")
        return
    now = datetime.now(timezone.utc)
    future = now + timedelta(days=90)
    sample_ads = [
        AdCampaign(
            title="Shree Krishna Wedding Photography & Cinema",
            advertiser_name="Shree Krishna Digital Studio",
            placement="palace_vendor",
            vendor_category="photography",
            description="Cinematic 4K wedding films, candid photography, drone coverage, and pre-wedding shoots across Nepal.",
            image_url="https://images.unsplash.com/photo-1519741497674-611481863552?auto=format&fit=crop&w=1000&q=80",
            badge_label="Featured Partner",
            whatsapp_number="9841234567",
            phone_number="9841234567",
            price_starting_from=25000,
            discount_code="WEDDING10",
            start_date=now - timedelta(days=1),
            end_date=future,
            is_active=True,
            priority=10,
        ),
        AdCampaign(
            title="Luxe Bridal Makeup & Mehndi Artistry",
            advertiser_name="Luxe Beauty Studio & Academy",
            placement="palace_vendor",
            vendor_category="bridal_makeup",
            description="HD & Airbrush bridal makeup, hair styling, traditional sari draping, and organic Rajasthani mehndi.",
            image_url="https://images.unsplash.com/photo-1595476108010-b4d1f102b1b1?auto=format&fit=crop&w=1000&q=80",
            badge_label="Top Rated",
            whatsapp_number="9801234567",
            price_starting_from=15000,
            start_date=now - timedelta(days=1),
            end_date=future,
            is_active=True,
            priority=8,
        ),
        AdCampaign(
            title="Sitaram Grand Banquet & Celebration Lawn",
            advertiser_name="Sitaram Hospitality Group",
            placement="palace_boost",
            description="Spacious AC banquet hall and open lush green lawn accommodating up to 1,500 guests with ample valet parking.",
            image_url="https://images.unsplash.com/photo-1545232979-8bf68ee9b1af?auto=format&fit=crop&w=1000&q=80",
            badge_label="Promoted Venue",
            target_url="/hotels",
            discount_code="BANQUET15",
            start_date=now - timedelta(days=1),
            end_date=future,
            is_active=True,
            priority=9,
        ),
        AdCampaign(
            title="Celebration Moments Powered by Tuborg",
            advertiser_name="Tuborg Nepal",
            placement="voting_sponsor",
            description="Official Celebration Partner for youth talent and cultural voting competitions across Nepal.",
            image_url="https://images.unsplash.com/photo-1514525253161-7a46d19cd819?auto=format&fit=crop&w=1000&q=80",
            badge_label="Official Title Sponsor",
            target_url="https://krazynepal.vercel.app",
            discount_code="TUBORG2026",
            start_date=now - timedelta(days=1),
            end_date=future,
            is_active=True,
            priority=10,
        ),
        AdCampaign(
            title="Celebrate Live Music & Cultural Festivals in Biratnagar",
            advertiser_name="Krazy Nepal Media",
            placement="homepage_billboard",
            ad_type="animated",
            description="Official event discovery and booking portal for concerts, food carnivals, and cultural galas.",
            image_url="https://images.unsplash.com/photo-1540039155733-5bb30b53aa14?auto=format&fit=crop&w=1920&q=80",
            badge_label="PAID ADVT.",
            target_url="/events",
            cta_text="Book Passes Now →",
            start_date=now - timedelta(days=1),
            end_date=future,
            is_active=True,
            priority=10,
        ),
    ]
    for a in sample_ads:
        await a.insert()
        print(f"  [ok] Ad: {a.title}")


async def main():
    print("\n[SEED] KrazyNepal -- Seeding database...\n")
    await connect_db()

    print("[*] Admin user")
    await seed_admin()

    print("\n[*] Hotels & rooms")
    await seed_hotels()

    print("\n[*] Events")
    await seed_events()

    print("\n[*] Products")
    await seed_products()

    print("\n[*] Ad Campaigns & Sponsors")
    await seed_ads()

    print("\n[DONE] Seeding complete!\n")


if __name__ == "__main__":
    asyncio.run(main())
