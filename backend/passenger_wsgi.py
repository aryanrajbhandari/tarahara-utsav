"""
passenger_wsgi.py — cPanel Phusion Passenger WSGI entry point for FastAPI.

Bridges the asynchronous FastAPI (ASGI) application to Phusion Passenger's
synchronous WSGI interface using a2wsgi's ASGIMiddleware.
"""

import os
import sys
import logging
import traceback
from pathlib import Path

# ── 1. Path Resolution & Environment Configuration ──────────────────────────
# Ensure the backend root directory is at the top of sys.path so 'app' is importable
APP_DIR = Path(__file__).resolve().parent
if str(APP_DIR) not in sys.path:
    sys.path.insert(0, str(APP_DIR))

# Optional virtualenv activation (uncomment and set if required by your cPanel host)
# VENV_PATH = "/home/YOUR_USER/virtualenv/backend/3.12/bin/activate_this.py"
# if os.path.exists(VENV_PATH):
#     with open(VENV_PATH) as f:
#         exec(f.read(), dict(__file__=VENV_PATH))

# ── 2. Startup File-Based Logging ───────────────────────────────────────────
LOG_FILE = APP_DIR / "passenger_error.log"

from logging.handlers import RotatingFileHandler

root_logger = logging.getLogger()
root_logger.setLevel(logging.INFO)
if not any(isinstance(h, RotatingFileHandler) for h in root_logger.handlers):
    file_handler = RotatingFileHandler(
        str(LOG_FILE),
        maxBytes=10 * 1024 * 1024,
        backupCount=3,
        encoding="utf-8",
    )
    file_handler.setFormatter(
        logging.Formatter("%(asctime)s [%(levelname)s] [pid:%(process)d] %(name)s: %(message)s")
    )
    root_logger.addHandler(file_handler)

logger = logging.getLogger("passenger_wsgi")
logger.info("Initializing Phusion Passenger WSGI application...")

# ── 3. Load Environment Variables from Absolute Path ────────────────────────
ENV_FILE = APP_DIR / ".env"
try:
    from dotenv import load_dotenv
    if ENV_FILE.exists():
        load_dotenv(dotenv_path=ENV_FILE, override=True)
        logger.info(f"Loaded environment variables from: {ENV_FILE}")
    else:
        logger.warning(f"No .env file found at {ENV_FILE}. Using system environment.")
except Exception as e:
    logger.error(f"Failed to load .env file: {e}")

# ── 4. Load FastAPI and Wrap with a2wsgi ─────────────────────────────────────
try:
    from a2wsgi import ASGIMiddleware
    from app.main import app

    # Wrap ASGI FastAPI app into WSGI application callable
    application = ASGIMiddleware(app)
    logger.info("✓ FastAPI app successfully wrapped with a2wsgi ASGIMiddleware")

except Exception as exc:
    init_error = str(exc)
    err_tb = traceback.format_exc()
    logger.critical(f"FATAL: Application initialization failed:\n{err_tb}")

    # Fallback WSGI application to display informative errors instead of blank 503
    def application(environ, start_response):
        status = "500 Internal Server Error"
        headers = [("Content-Type", "text/plain; charset=utf-8")]
        start_response(status, headers)
        error_output = (
            "===========================================================\n"
            "APPLICATION STARTUP ERROR (Phusion Passenger / cPanel)\n"
            "===========================================================\n\n"
            f"Details: {init_error}\n\n"
            "Traceback:\n"
            f"{err_tb}\n\n"
            "Tip: Check 'passenger_error.log' in your backend directory.\n"
        )
        return [error_output.encode("utf-8")]

# ── 5. Clean Worker Shutdown Cleanup ─────────────────────────────────────────
import atexit

def _on_worker_exit():
    """Close MongoDB connection pool when Passenger recycles or kills this worker process."""
    try:
        import app.database.connection as conn
        if conn.client:
            conn.client.close()
            logger.info("Closed MongoDB Motor client connection on worker exit.")
    except Exception:
        pass

atexit.register(_on_worker_exit)
