from motor.motor_asyncio import AsyncIOMotorClient
from beanie import init_beanie
import logging

from app.config.settings import settings
from app.models.user import User
from app.models.hotel import Hotel, Room
from app.models.booking import Booking
from app.models.event import Event, Ticket
from app.models.ecommerce import Product, Order, Coupon
from app.models.review import Review
from app.models.payment import Payment
from app.models.voting import VotingCampaign, Contestant, VoteRecord
from app.models.core import AuditLog, AppConfig

logger = logging.getLogger(__name__)

client: AsyncIOMotorClient = None


async def connect_db():
    global client
    client = AsyncIOMotorClient(settings.MONGODB_URL)
    db = client[settings.DB_NAME]
    await init_beanie(
        database=db,
        document_models=[
            User, Hotel, Room, Booking,
            Event, Ticket, Product, Order, Coupon,
            Review, Payment, VotingCampaign, Contestant, VoteRecord,
            AuditLog, AppConfig,
        ],
    )
    logger.info(f"✓ Connected to MongoDB: {settings.DB_NAME}")


async def disconnect_db():
    global client
    if client:
        client.close()
        logger.info("✓ Disconnected from MongoDB")


def get_db():
    return client[settings.DB_NAME]
