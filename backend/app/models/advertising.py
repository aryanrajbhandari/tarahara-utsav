from beanie import Document
from pydantic import BaseModel, Field
from typing import Optional, List
from datetime import datetime, timezone
import pymongo

class AdPlacement:
    PALACE_VENDOR       = "palace_vendor"       # Recommended vendor on Party Palace detail page
    PALACE_BOOST        = "palace_boost"        # Promoted party palace in directory grid
    VOTING_SPONSOR      = "voting_sponsor"      # Title sponsor banner on voting campaigns
    HOMEPAGE_BILLBOARD  = "homepage_billboard"  # High-impact top animated/photo billboard banner on homepage (PAID ADVT.)
    EVENT_HERO          = "event_hero"          # Billboard on events page
    TICKET_VOUCHER      = "ticket_voucher"      # Voucher on post-booking confirmation
    GLOBAL_TOPBAR       = "global_topbar"       # Slim top announcement banner
    POPUP_MODAL         = "popup_modal"         # Pop-up advertisement modal / promotional popup

class AdType:
    IMAGE     = "image"     # Standard photo ad (JPG/PNG/WebP)
    ANIMATED  = "animated"  # Animated GIF banner
    VIDEO     = "video"     # Short MP4/WebM video loop
    RICH_TEXT = "rich_text" # Text + CTA banner

class VendorCategory:
    PHOTOGRAPHY     = "photography"
    BRIDAL_MAKEUP   = "bridal_makeup"
    DECORATION      = "decoration"
    MUSIC_DJ        = "music_dj"
    CATERING_LIQUOR = "catering_liquor"
    JEWELRY_ATTIRE  = "jewelry_attire"
    CAKE_BAKERY     = "cake_bakery"
    OTHER           = "other"

class AdCampaign(Document):
    title: str
    advertiser_name: str
    advertiser_email: Optional[str] = None
    advertiser_phone: Optional[str] = None
    placement: str
    ad_type: str = AdType.IMAGE
    vendor_category: Optional[str] = None
    description: Optional[str] = None
    
    # Media (Cloudinary)
    image_url: str
    mobile_image_url: Optional[str] = None
    video_url: Optional[str] = None
    badge_label: str = "Featured Partner"
    
    # Action / Lead generation
    target_url: Optional[str] = None
    cta_text: Optional[str] = "Learn More →"
    whatsapp_number: Optional[str] = None
    phone_number: Optional[str] = None
    discount_code: Optional[str] = None
    price_starting_from: Optional[float] = None
    
    # Scheduling & Status
    start_date: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    end_date: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    is_active: bool = True
    priority: int = 1
    
    # Telemetry
    impressions_count: int = 0
    clicks_count: int = 0
    leads_count: int = 0
    
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    updated_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

    class Settings:
        name = "ad_campaigns"
        indexes = [
            pymongo.IndexModel([("placement", pymongo.ASCENDING)]),
            pymongo.IndexModel([("is_active", pymongo.ASCENDING)]),
            pymongo.IndexModel([("priority", pymongo.DESCENDING)]),
            pymongo.IndexModel([("start_date", pymongo.ASCENDING)]),
            pymongo.IndexModel([("end_date", pymongo.ASCENDING)]),
        ]


class AdInquiry(Document):
    business_name: str
    contact_person: str
    email: str
    phone: str
    requested_placement: str = AdPlacement.HOMEPAGE_BILLBOARD
    budget_range: Optional[str] = None
    preferred_duration_days: Optional[int] = 30
    message: Optional[str] = None
    status: str = "pending"  # "pending", "contacted", "onboarded", "rejected"
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    updated_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

    class Settings:
        name = "ad_inquiries"
        indexes = [
            pymongo.IndexModel([("status", pymongo.ASCENDING)]),
            pymongo.IndexModel([("created_at", pymongo.DESCENDING)]),
        ]
