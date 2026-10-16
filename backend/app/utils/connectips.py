"""
ConnectIPS RSA-SHA256 Token Generator

Loads the merchant's PKCS12 (.pfx/.p12) certificate once and caches the
private key in memory to avoid re-parsing on every payment request.
"""

import base64
import logging
from functools import lru_cache
from pathlib import Path
from typing import Optional

from cryptography.hazmat.primitives import hashes
from cryptography.hazmat.primitives.asymmetric import padding
from cryptography.hazmat.primitives.serialization import pkcs12

from app.config.settings import settings

logger = logging.getLogger(__name__)


def _resolve_cert_path() -> Path:
    """Resolve the certificate file path relative to backend directory, Render secrets, or absolute."""
    path = Path(settings.CONNECTIPS_CERT_PATH)
    if path.is_absolute() and path.exists():
        return path

    # Check Render Secret Files directory (/etc/secrets/...)
    render_secret = Path("/etc/secrets") / path.name
    if render_secret.exists():
        return render_secret

    # Check relative to backend dir (parent of app/utils/)
    base_dir = Path(__file__).resolve().parent.parent.parent
    candidate = base_dir / settings.CONNECTIPS_CERT_PATH
    if candidate.exists():
        return candidate

    # Check relative to CWD
    if path.exists():
        return path.resolve()

    raise FileNotFoundError(
        f"ConnectIPS certificate file not found at '{settings.CONNECTIPS_CERT_PATH}', "
        f"'{candidate}', or '{render_secret}'. "
        f"For cloud deployments like Render, provide the base64-encoded certificate via the "
        f"CONNECTIPS_CERT_BASE64 environment variable or upload to Render Secret Files."
    )


@lru_cache(maxsize=1)
def _load_private_key():
    """Load and cache private key from base64 env or .pfx/.p12 certificate file.

    The key is parsed once on first call and kept in memory for subsequent
    signing operations, avoiding repeated disk I/O and PKCS12 parsing.
    """
    password = settings.CONNECTIPS_CERT_PASSWORD.encode("utf-8")

    # 1. First priority: Load directly from CONNECTIPS_CERT_BASE64 environment variable
    if settings.CONNECTIPS_CERT_BASE64 and settings.CONNECTIPS_CERT_BASE64.strip():
        try:
            cert_data = base64.b64decode(settings.CONNECTIPS_CERT_BASE64.strip())
            private_key, _cert, _additional_certs = pkcs12.load_key_and_certificates(
                cert_data, password
            )
            if not private_key:
                raise ValueError("Could not extract private key from CONNECTIPS_CERT_BASE64")
            logger.info("ConnectIPS private key successfully loaded from CONNECTIPS_CERT_BASE64 environment variable")
            return private_key
        except Exception as e:
            logger.error("Failed to load ConnectIPS certificate from CONNECTIPS_CERT_BASE64: %s", e, exc_info=True)
            raise

    # 2. Second priority: Load from certificate file on disk
    cert_path = _resolve_cert_path()
    with open(cert_path, "rb") as f:
        cert_data = f.read()

    private_key, _cert, _additional_certs = pkcs12.load_key_and_certificates(
        cert_data, password
    )
    if not private_key:
        raise ValueError(f"Could not extract private key from {cert_path}")

    logger.info("ConnectIPS private key loaded from %s", cert_path)
    return private_key



def generate_connectips_token(
    merchant_id: str,
    app_id: Optional[str] = None,
    app_name: str = "",
    txn_id: str = "",
    txn_date: str = "",
    txn_crncy: str = "NPR",
    txn_amt: str = "",
    reference_id: str = "",
    remarks: str = "Payment",
    particulars: str = "Payment",
) -> str:
    """
    Generate SHA256withRSA signature token for ConnectIPS payment request.

    The signing string format (per official NCHL documentation):
    MERCHANTID={},APPID={},APPNAME={},TXNID={},TXNDATE={},TXNCRNCY={},TXNAMT={},
    REFERENCEID={},REMARKS={},PARTICULARS={},TOKEN=TOKEN
    """
    resolved_app_id = app_id or settings.CONNECTIPS_USER_ID

    raw_string = (
        f"MERCHANTID={merchant_id},"
        f"APPID={resolved_app_id},"
        f"APPNAME={app_name},"
        f"TXNID={txn_id},"
        f"TXNDATE={txn_date},"
        f"TXNCRNCY={txn_crncy},"
        f"TXNAMT={txn_amt},"
        f"REFERENCEID={reference_id},"
        f"REMARKS={remarks},"
        f"PARTICULARS={particulars},"
        f"TOKEN=TOKEN"
    )

    private_key = _load_private_key()
    signature = private_key.sign(
        raw_string.encode("utf-8"),
        padding.PKCS1v15(),
        hashes.SHA256(),
    )
    return base64.b64encode(signature).decode("utf-8")


def generate_connectips_validation_token(
    merchant_id: str,
    app_id: str,
    txn_id: str,
    txn_amt: str,
) -> str:
    """
    Generate SHA256withRSA signature token for ConnectIPS validatetxn request.

    The signing string format for validation is:
    MERCHANTID={},APPID={},REFERENCEID={},TXNAMT={},TOKEN=TOKEN
    where REFERENCEID is actually the txn_id used during initiation.
    """
    raw_string = (
        f"MERCHANTID={merchant_id},"
        f"APPID={app_id},"
        f"REFERENCEID={txn_id},"
        f"TXNAMT={txn_amt},"
        f"TOKEN=TOKEN"
    )

    private_key = _load_private_key()
    signature = private_key.sign(
        raw_string.encode("utf-8"),
        padding.PKCS1v15(),
        hashes.SHA256(),
    )
    return base64.b64encode(signature).decode("utf-8")
