#!/usr/bin/env python3
"""
backup_db.py — Automated Zero-Cost MongoDB Atlas Backup & Restore Tool

Designed for KrazyNepal / Tarahara Utsav on MongoDB Atlas Free Tier (M0).
Features:
  - Full BSON-accurate export (preserves ObjectIds, dates, types via bson.json_util)
  - Compressed .tar.gz archive output
  - Automated retention pruning (deletes archives older than N days)
  - Restore functionality for disaster recovery
  - Compatible with Windows, Linux, and cPanel Cron jobs
"""

import os
import sys
import time
import tarfile
import argparse
import logging
from datetime import datetime, timezone, timedelta
from pathlib import Path

# Add backend directory to sys.path
SCRIPT_DIR = Path(__file__).resolve().parent
BACKEND_DIR = SCRIPT_DIR.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

# Load .env
try:
    from dotenv import load_dotenv
    load_dotenv(BACKEND_DIR / ".env")
except ImportError:
    pass

import pymongo
from bson import json_util

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(message)s",
    datefmt="%Y-%m-%d %H:%M:%S",
)
logger = logging.getLogger("backup_db")

DEFAULT_COLLECTIONS = [
    "users",
    "party_palaces",
    "banquet_halls",
    "bookings",
    "events",
    "tickets",
    "ticket_allocations",
    "platforms",
    "products",
    "orders",
    "coupons",
    "payments",
    "reviews",
    "voting_campaigns",
    "contestants",
    "vote_records",
    "vote_allocations",
    "voting_platforms",
    "app_config",
    "hero_banners",
    "ad_campaigns",
    "gate_staff",
]


def get_mongo_client(mongo_url: str) -> pymongo.MongoClient:
    client_kwargs = {
        "serverSelectionTimeoutMS": 10000,
        "connectTimeoutMS": 10000,
    }
    if "mongodb+srv" in mongo_url or "tls=true" in mongo_url.lower() or "ssl=true" in mongo_url.lower():
        try:
            import certifi
            client_kwargs["tlsCAFile"] = certifi.where()
        except ImportError:
            pass

    return pymongo.MongoClient(mongo_url, **client_kwargs)


def prune_old_backups(output_dir: Path, retention_days: int):
    """Delete backup archives older than retention_days."""
    if retention_days <= 0:
        return

    cutoff = datetime.now(timezone.utc) - timedelta(days=retention_days)
    count = 0
    for archive in output_dir.glob("krazynepal_backup_*.tar.gz"):
        try:
            mtime = datetime.fromtimestamp(archive.stat().st_mtime, tz=timezone.utc)
            if mtime < cutoff:
                archive.unlink()
                count += 1
                logger.info(f"Pruned stale backup: {archive.name} (age > {retention_days} days)")
        except Exception as e:
            logger.warning(f"Failed to check/prune {archive.name}: {e}")

    if count:
        logger.info(f"Cleaned up {count} expired backup archive(s).")


def run_backup(mongo_url: str, db_name: str, output_dir: Path, collections: list, retention_days: int) -> Path:
    """Execute full database backup and package as .tar.gz."""
    output_dir.mkdir(parents=True, exist_ok=True)
    timestamp = datetime.now(timezone.utc).strftime("%Y%m%d_%H%M%S")
    archive_name = f"krazynepal_backup_{timestamp}.tar.gz"
    archive_path = output_dir / archive_name

    logger.info(f"Connecting to MongoDB at {mongo_url.split('@')[-1]}...")
    client = get_mongo_client(mongo_url)
    db = client[db_name]

    # Verify connection
    client.admin.command("ping")
    logger.info(f"Connected to database '{db_name}'. Beginning export of {len(collections)} collections...")

    total_docs = 0
    start_time = time.time()

    with tarfile.open(archive_path, "w:gz") as tar:
        for col_name in collections:
            try:
                col = db[col_name]
                cursor = col.find({})
                doc_count = 0

                # Stream BSON documents to JSON lines
                lines = []
                for doc in cursor:
                    lines.append(json_util.dumps(doc))
                    doc_count += 1

                content = ("\n".join(lines) + ("\n" if lines else "")).encode("utf-8")
                tar_info = tarfile.TarInfo(name=f"{col_name}.json")
                tar_info.size = len(content)
                tar_info.mtime = int(time.time())
                tar.addfile(tar_info, fileobj=io.BytesIO(content))

                total_docs += doc_count
                logger.info(f"  ✓ {col_name:22} : {doc_count:6} documents ({round(len(content) / 1024, 1)} KB)")
            except Exception as e:
                logger.error(f"  ✗ Failed to export collection '{col_name}': {e}")

    elapsed = round(time.time() - start_time, 2)
    file_size_mb = round(archive_path.stat().st_size / (1024 * 1024), 2)
    logger.info(
        f"Backup completed successfully in {elapsed}s: {archive_path.name} "
        f"({file_size_mb} MB, {total_docs} total documents)"
    )

    # Prune old backups
    prune_old_backups(output_dir, retention_days)
    return archive_path


def run_restore(mongo_url: str, db_name: str, archive_path: Path, drop: bool = False):
    """Restore database from a .tar.gz backup archive."""
    if not archive_path.is_file():
        raise FileNotFoundError(f"Backup archive not found: {archive_path}")

    logger.info(f"Restoring database '{db_name}' from archive {archive_path.name}...")
    client = get_mongo_client(mongo_url)
    db = client[db_name]

    client.admin.command("ping")
    restored_total = 0

    with tarfile.open(archive_path, "r:gz") as tar:
        for member in tar.getmembers():
            if not member.name.endswith(".json"):
                continue

            col_name = member.name.replace(".json", "")
            f = tar.extractfile(member)
            if not f:
                continue

            col = db[col_name]
            if drop:
                col.drop()
                logger.info(f"  [DROP] Cleared collection '{col_name}' before restore.")

            docs = []
            for line in f:
                line_str = line.decode("utf-8").strip()
                if line_str:
                    docs.append(json_util.loads(line_str))

            if docs:
                try:
                    # Insert in chunks of 500
                    chunk_size = 500
                    for i in range(0, len(docs), chunk_size):
                        chunk = docs[i : i + chunk_size]
                        col.insert_many(chunk, ordered=False)
                    restored_total += len(docs)
                    logger.info(f"  ✓ Restored {len(docs)} documents into '{col_name}'")
                except pymongo.errors.BulkWriteError as bwe:
                    inserted = bwe.details.get("nInserted", 0)
                    restored_total += inserted
                    logger.warning(f"  ⚠ Partially inserted {inserted}/{len(docs)} in '{col_name}' (duplicates skipped)")
            else:
                logger.info(f"  - '{col_name}' was empty in backup, skipped.")

    logger.info(f"Restore finished. Total restored documents: {restored_total}")


def main():
    parser = argparse.ArgumentParser(description="MongoDB Atlas Backup & Restore Tool for KrazyNepal")
    parser.add_argument("--url", default=os.getenv("MONGODB_URL", "mongodb://localhost:27017"), help="MongoDB URL")
    parser.add_argument("--db", default=os.getenv("DB_NAME", "krazynepal"), help="Database name")
    parser.add_argument(
        "--output-dir",
        default=str(BACKEND_DIR / "backups"),
        help="Directory to store compressed backup archives",
    )
    parser.add_argument("--retention-days", type=int, default=14, help="Days to retain backup archives (default: 14)")
    parser.add_argument("--collections", help="Comma-separated list of collections to back up")
    parser.add_argument("--restore", help="Path to .tar.gz archive to restore from")
    parser.add_argument("--drop", action="store_true", help="Drop existing collections before restoring")

    args = parser.parse_args()
    output_dir = Path(args.output_dir)

    if args.restore:
        run_restore(args.url, args.db, Path(args.restore), drop=args.drop)
    else:
        cols = args.collections.split(",") if args.collections else DEFAULT_COLLECTIONS
        run_backup(args.url, args.db, output_dir, cols, args.retention_days)


if __name__ == "__main__":
    import io
    main()
