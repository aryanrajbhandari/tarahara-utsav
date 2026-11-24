from motor.motor_asyncio import AsyncIOMotorClient
from beanie import init_beanie
import logging
from app.config.settings import settings

from app.models.user import User
from app.models.palace import PartyPalace, BanquetHall, Hotel, Room
from app.models.booking import Booking
from app.models.event import Event, Ticket, GateStaff
from app.models.ecommerce import Product, Order, Coupon
from app.models.review import Review
from app.models.payment import Payment
from app.models.voting import VotingCampaign, Contestant, VoteRecord, VotingPlatform, VoteAllocation, VoteAuditLog
from app.models.core import AuditLog, AppConfig
from app.models.advertising import AdCampaign, AdInquiry
from app.models.ticket_allocation import Platform, TicketAllocation
from app.models.banner import HeroBanner
from app.models.inquiry import PartnerInquiry

logger = logging.getLogger(__name__)

client: AsyncIOMotorClient = None


async def connect_db():
    global client
    if client is not None:
        return client

    client_kwargs = {
        "maxPoolSize": settings.MONGODB_MAX_POOL_SIZE,
        "minPoolSize": settings.MONGODB_MIN_POOL_SIZE,
        "maxIdleTimeMS": settings.MONGODB_MAX_IDLE_TIME_MS,
        "serverSelectionTimeoutMS": 5000,
        "connectTimeoutMS": 5000,
        "socketTimeoutMS": 15000,
    }

    mongo_url = str(settings.MONGODB_URL).strip().strip("'\"")
    db_name = str(settings.DB_NAME).strip().strip("'\"")

    # Use certifi CA certificates for MongoDB Atlas SSL/TLS on shared hosting
    if "mongodb+srv" in mongo_url or "tls=true" in mongo_url.lower() or "ssl=true" in mongo_url.lower():
        try:
            import certifi
            client_kwargs["tlsCAFile"] = certifi.where()
        except ImportError:
            pass

    temp_client = AsyncIOMotorClient(mongo_url, **client_kwargs)
    try:
        db = temp_client[db_name]
        await init_beanie(
            database=db,
            document_models=[
                User, PartyPalace, BanquetHall, Booking,
                Event, Ticket, GateStaff, Product, Order, Coupon,
                Review, Payment, VotingCampaign, Contestant, VoteRecord,
                VotingPlatform, VoteAllocation, VoteAuditLog,
                Platform, TicketAllocation,
                AuditLog, AppConfig, AdCampaign, AdInquiry, HeroBanner,
                PartnerInquiry,
            ],
        )
        # Drop legacy unique voting constraint if it exists so multiple votes can be placed
        try:
            await db["vote_records"].drop_index("uq_user_campaign_date")
        except Exception:
            pass

        client = temp_client
        logger.info(f"✓ Connected to MongoDB: {settings.DB_NAME} (pool max={settings.MONGODB_MAX_POOL_SIZE})")
        return client
    except Exception:
        temp_client.close()
        client = None
        raise


async def disconnect_db():
    global client
    if client:
        client.close()
        client = None
        logger.info("✓ Disconnected from MongoDB")


def get_db():
    if client is None:
        raise RuntimeError("Database client is not connected.")
    return client[settings.DB_NAME]
