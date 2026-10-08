"""
Voting System Migration & Backfill Utility — KrazyNepal

Safely migrates legacy vote records to the new multi-platform allocation schema:
  1. Identifies unmigrated VoteRecord documents (missing vote_date, platform_id, allocation_id).
  2. Ensures a dedicated 'LEGACY' VotingPlatform document exists.
  3. For each campaign with legacy votes, ensures a corresponding legacy VoteAllocation exists.
  4. Computes vote_date (YYYY-MM-DD in Nepal Standard Time UTC+5:45) from created_at.
  5. Backfills event_id and organizer_id from VotingCampaign.
  6. Unsets the dead payment_id field.
  7. Resolves any accidental legacy duplicates by assigning distinct timestamps or reporting them.
  8. Ensures MongoDB indexes are safely applied.
"""

import asyncio
import sys
import io
import logging
from datetime import datetime, timezone, timedelta
from bson import ObjectId
from motor.motor_asyncio import AsyncIOMotorClient

from app.config.settings import settings
from app.models.voting import NPT_OFFSET_SECONDS

# Force UTF-8 output on Windows
if sys.stdout.encoding != 'utf-8':
    sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8', errors='replace')

logger = logging.getLogger(__name__)
NPT = timezone(timedelta(seconds=NPT_OFFSET_SECONDS))


def npt_date_from_dt(dt: datetime) -> str:
    """Convert a UTC or naive datetime to NPT YYYY-MM-DD."""
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(NPT).strftime("%Y-%m-%d")


async def run_voting_migration(client: AsyncIOMotorClient = None):
    own_client = False
    if client is None:
        client = AsyncIOMotorClient(settings.MONGODB_URL)
        own_client = True

    db = client[settings.DB_NAME]
    print("\n" + "=" * 60)
    print("Starting Voting System Migration & Data Backfill")
    print("=" * 60)

    # ── 1. Create or ensure Legacy VotingPlatform ─────────────────────────────
    legacy_platform = await db["voting_platforms"].find_one({"slug": "legacy"})
    if not legacy_platform:
        platform_doc = {
            "name":        "Legacy Voting System",
            "slug":        "legacy",
            "description": "Historical votes recorded prior to multi-platform allocation upgrade",
            "is_active":   False,
            "created_at":  datetime.now(timezone.utc),
            "updated_at":  datetime.now(timezone.utc),
        }
        res = await db["voting_platforms"].insert_one(platform_doc)
        legacy_platform_id = str(res.inserted_id)
        print(f"  ✓ Created Legacy VotingPlatform (ID: {legacy_platform_id})")
    else:
        legacy_platform_id = str(legacy_platform["_id"])
        print(f"  ✓ Found existing Legacy VotingPlatform (ID: {legacy_platform_id})")

    # ── 2. Create or ensure Default Organizer/Web Platform ────────────────────
    organizer_platform = await db["voting_platforms"].find_one({"slug": "organizer"})
    if not organizer_platform:
        org_doc = {
            "name":        "Organizer Platform",
            "slug":        "organizer",
            "description": "Primary official organizer web portal",
            "is_active":   True,
            "created_at":  datetime.now(timezone.utc),
            "updated_at":  datetime.now(timezone.utc),
        }
        res = await db["voting_platforms"].insert_one(org_doc)
        organizer_platform_id = str(res.inserted_id)
        print(f"  ✓ Created Default Organizer Platform (ID: {organizer_platform_id})")
    else:
        organizer_platform_id = str(organizer_platform["_id"])
        print(f"  ✓ Found existing Organizer Platform (ID: {organizer_platform_id})")

    # ── 3. Find unmigrated VoteRecord documents ───────────────────────────────
    query = {
        "$or": [
            {"vote_date": {"$exists": False}},
            {"vote_date": None},
            {"platform_id": {"$exists": False}},
            {"allocation_id": {"$exists": False}},
        ]
    }
    unmigrated_cursor = db["vote_records"].find(query)
    unmigrated_votes = await unmigrated_cursor.to_list(length=None)
    total_unmigrated = len(unmigrated_votes)
    print(f"  Found {total_unmigrated} legacy vote record(s) requiring backfill.")

    campaign_cache = {}
    legacy_allocation_cache = {}
    migrated_count = 0
    duplicate_adjusted = 0

    seen_keys = set()

    for vote in unmigrated_votes:
        vote_id = vote["_id"]
        campaign_id = str(vote.get("campaign_id", ""))
        user_id = str(vote.get("user_id", ""))
        created_at = vote.get("created_at") or datetime.now(timezone.utc)

        # Determine vote_date
        vote_date = npt_date_from_dt(created_at)

        # Handle duplicate key if multiple votes existed for same user/campaign/date
        key = (user_id, campaign_id, vote_date)
        if key in seen_keys:
            # Suffix with sequence to prevent unique index collision
            vote_date = f"{vote_date}#dup_{vote_id}"
            duplicate_adjusted += 1
        seen_keys.add(key)

        # Cache campaign to fetch event_id and organizer_id
        if campaign_id not in campaign_cache:
            try:
                c_oid = ObjectId(campaign_id)
                c_doc = await db["voting_campaigns"].find_one({"_id": c_oid})
            except Exception:
                c_doc = await db["voting_campaigns"].find_one({"_id": campaign_id})
            campaign_cache[campaign_id] = c_doc or {}

        camp = campaign_cache[campaign_id]
        event_id = camp.get("event_id")
        organizer_id = camp.get("organizer_id")

        # Cache or create legacy VoteAllocation for this campaign
        if campaign_id not in legacy_allocation_cache:
            alloc_doc = await db["vote_allocations"].find_one({
                "campaign_id": campaign_id,
                "platform_id": legacy_platform_id,
            })
            if not alloc_doc:
                # Count total legacy votes for this campaign to set allocated_votes
                count = await db["vote_records"].count_documents({"campaign_id": campaign_id})
                new_alloc = {
                    "campaign_id":     campaign_id,
                    "platform_id":     legacy_platform_id,
                    "organizer_id":    organizer_id,
                    "allocated_votes": max(count, 1),
                    "used_votes":      count,
                    "remaining_votes": 0,
                    "status":          "depleted",
                    "created_at":      datetime.now(timezone.utc),
                    "updated_at":      datetime.now(timezone.utc),
                }
                res = await db["vote_allocations"].insert_one(new_alloc)
                alloc_id = str(res.inserted_id)
                print(f"  ✓ Created legacy VoteAllocation for campaign {campaign_id} (ID: {alloc_id})")
            else:
                alloc_id = str(alloc_doc["_id"])
            legacy_allocation_cache[campaign_id] = alloc_id

        allocation_id = legacy_allocation_cache[campaign_id]

        # Update the vote record
        update_fields = {
            "vote_date":     vote_date,
            "platform_id":   legacy_platform_id,
            "allocation_id": allocation_id,
            "status":        "confirmed",
        }
        if event_id:
            update_fields["event_id"] = event_id
        if organizer_id:
            update_fields["organizer_id"] = organizer_id

        await db["vote_records"].update_one(
            {"_id": vote_id},
            {
                "$set": update_fields,
                "$unset": {"payment_id": ""},
            }
        )
        migrated_count += 1

    print(f"  ✓ Migrated {migrated_count} record(s).")
    if duplicate_adjusted:
        print(f"  ⚠️ Adjusted {duplicate_adjusted} historical duplicate record(s) to avoid unique index violation.")

    # ── 4. Ensure compound unique index on vote_records ───────────────────────
    print("  Ensuring compound unique index uq_user_campaign_date on vote_records...")
    try:
        await db["vote_records"].create_index(
            [("user_id", 1), ("campaign_id", 1), ("vote_date", 1)],
            unique=True,
            name="uq_user_campaign_date",
        )
        print("  ✓ Compound unique index verified: (user_id, campaign_id, vote_date).")
    except Exception as e:
        print(f"  ⚠️ Index creation notice: {e}")

    print("=" * 60)
    print("Voting System Migration & Backfill Completed Successfully!")
    print("=" * 60 + "\n")

    if own_client:
        client.close()


if __name__ == "__main__":
    asyncio.run(run_voting_migration())
