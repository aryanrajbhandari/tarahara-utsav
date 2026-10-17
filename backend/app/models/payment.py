from beanie import Document
from pydantic import Field
from typing import Optional
from datetime import datetime, timezone
from enum import Enum
import pymongo

class PaymentStatus(str, Enum):
    pending = "pending"
    verifying = "verifying"
    completed = "completed"
    failed = "failed"
    refunded = "refunded"

class PaymentGateway(str, Enum):
    connectips = "connectips"
    cod = "cod"
    demo = "demo"

class Payment(Document):
    user_id: Optional[str] = None
    amount: float
    currency: str = "NPR"
    gateway: Optional[PaymentGateway] = None  # set when a gateway settles the payment
    gateway_payment_id: Optional[str] = None
    gateway_response: Optional[dict] = None
    status: PaymentStatus = PaymentStatus.pending
    reference_id: str  # booking_id, order_id, ticket_id, or vote_id
    reference_type: str  # "booking", "order", "ticket", "vote"
    platform_id: Optional[str] = None         # References Platform._id
    commission_amount: Optional[float] = None   # Platform commission retained
    organizer_payout: Optional[float] = None    # Net payable to event organizer
    is_settled: bool = False                    # Whether payout has been disbursed/settled
    settled_at: Optional[datetime] = None
    settlement_reference: Optional[str] = None
    verified_at: Optional[datetime] = None
    reconciled_by: Optional[str] = None       # "callback", "background_worker", "admin_manual"
    error_detail: Optional[str] = None
    refund_id: Optional[str] = None
    refund_reason: Optional[str] = None
    refunded_at: Optional[datetime] = None
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    updated_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

    class Settings:
        name = "payments"
        indexes = [
            pymongo.IndexModel([("user_id", pymongo.ASCENDING)]),
            pymongo.IndexModel([("reference_id", pymongo.ASCENDING)]),
            pymongo.IndexModel([("status", pymongo.ASCENDING)]),
            pymongo.IndexModel([("platform_id", pymongo.ASCENDING)]),
            pymongo.IndexModel([("gateway_payment_id", pymongo.ASCENDING)], sparse=True),
            pymongo.IndexModel([("gateway", pymongo.ASCENDING), ("status", pymongo.ASCENDING), ("created_at", pymongo.ASCENDING)]),
        ]
