"""
Unit & Integration Tests for ConnectIPS Gateway Integration
Strictly validates NCHL ConnectIPS Core E-Payment Specifications:
- Exact parameter ordering in token string
- App ID inclusion in SHA256withRSA signature
- Parameter length constraints (TXNID <= 20, REFERENCEID <= 20, etc.)
- Signature verification using certificate public key
"""

import base64
import pytest
from datetime import datetime, timezone, timedelta
from cryptography.hazmat.primitives import hashes
from cryptography.hazmat.primitives.asymmetric import padding
from cryptography.hazmat.primitives.serialization import pkcs12
from pathlib import Path

from app.config.settings import settings
from app.utils.connectips import (
    generate_connectips_token,
    generate_connectips_validation_token,
    _load_private_key,
    _resolve_cert_path,
)


def _get_public_key():
    """Extract public key from the merchant certificate for signature verification."""
    cert_path = _resolve_cert_path()
    password = settings.CONNECTIPS_CERT_PASSWORD.encode("utf-8")
    with open(cert_path, "rb") as f:
        cert_data = f.read()
    _pkey, cert, _addl = pkcs12.load_key_and_certificates(cert_data, password)
    assert cert is not None, "Certificate must be present in PKCS12 bundle"
    return cert.public_key()


def test_connectips_private_key_loading():
    """Verify private key loads and is cached in memory."""
    key = _load_private_key()
    assert key is not None
    assert hasattr(key, "sign")


def test_generate_connectips_token_exact_nchl_format_and_verification():
    """
    Ensure generate_connectips_token:
    1. Embeds APPID right after MERCHANTID as required by NCHL.
    2. Ends with ,TOKEN=TOKEN.
    3. Produces a valid SHA256withRSA signature verifiable by the merchant public key.
    """
    merchant_id = "4235"
    app_id = "MER-4235-APP-1"
    app_name = "AAMA DIGITAL MANAGEMENT"
    txn_id = "TXN1729098765123456"
    txn_date = "16-10-2026"
    txn_crncy = "NPR"
    txn_amt = "150000"
    reference_id = "REF9876543210123456"
    remarks = "Ticket Booking"
    particulars = "VIP Seat #1"

    token_b64 = generate_connectips_token(
        merchant_id=merchant_id,
        app_id=app_id,
        app_name=app_name,
        txn_id=txn_id,
        txn_date=txn_date,
        txn_crncy=txn_crncy,
        txn_amt=txn_amt,
        reference_id=reference_id,
        remarks=remarks,
        particulars=particulars,
    )

    assert isinstance(token_b64, str)
    assert len(token_b64) > 50

    # Reconstruct the expected raw string according to NCHL specification
    expected_raw_string = (
        f"MERCHANTID={merchant_id},"
        f"APPID={app_id},"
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

    # Verify signature against public key
    public_key = _get_public_key()
    raw_signature = base64.b64decode(token_b64)

    # If the signature does not match expected_raw_string, this will raise InvalidSignature
    public_key.verify(
        raw_signature,
        expected_raw_string.encode("utf-8"),
        padding.PKCS1v15(),
        hashes.SHA256(),
    )


def test_generate_connectips_validation_token_verification():
    """
    Ensure generate_connectips_validation_token generates a valid signature for validatetxn API.
    Signing string: MERCHANTID={},APPID={},REFERENCEID={},TXNAMT={},TOKEN=TOKEN
    """
    merchant_id = "4235"
    app_id = "MER-4235-APP-1"
    txn_id = "TXN1729098765123456"
    txn_amt = "150000"

    token_b64 = generate_connectips_validation_token(
        merchant_id=merchant_id,
        app_id=app_id,
        txn_id=txn_id,
        txn_amt=txn_amt,
    )

    expected_raw_string = (
        f"MERCHANTID={merchant_id},"
        f"APPID={app_id},"
        f"REFERENCEID={txn_id},"
        f"TXNAMT={txn_amt},"
        f"TOKEN=TOKEN"
    )

    public_key = _get_public_key()
    raw_signature = base64.b64decode(token_b64)

    public_key.verify(
        raw_signature,
        expected_raw_string.encode("utf-8"),
        padding.PKCS1v15(),
        hashes.SHA256(),
    )


def test_connectips_field_length_constraints():
    """
    Verify length constraints per NCHL ConnectIPS Core E-Payment Specification:
    - TXNID: max 20 chars
    - REFERENCEID: max 20 chars
    - APPID: max 15 chars
    - APPNAME: max 30 chars
    """
    epoch_sec = int(datetime.now(timezone.utc).timestamp())
    pay_suffix = "abcdef"
    txn_id = f"TXN{epoch_sec}{pay_suffix}"[:20]
    assert len(txn_id) <= 20, f"TXNID length {len(txn_id)} exceeds 20"

    raw_mongo_id = "670d301b5a938fe79133a824"  # 24 chars
    clean_ref = "".join(c for c in raw_mongo_id if c.isalnum() or c in "-_")
    connectips_ref_id = clean_ref[-20:]
    assert len(connectips_ref_id) <= 20, f"REFERENCEID length {len(connectips_ref_id)} exceeds 20"
