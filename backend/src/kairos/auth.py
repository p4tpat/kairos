import os
import hmac
import hashlib
import json
import base64
import time
import secrets
from typing import Dict, Any, Optional

SECRET_KEY = os.environ.get(
    "KAIROS_SECRET_KEY",
    "kairos-secret-key-super-secure-production-ready-change-me",
)


def hash_password(password: str) -> str:
    """
    Securely hash a plain text password using PBKDF2 with SHA-256 and a random salt.
    Format: pbkdf2_sha256$<salt_hex>$<hash_hex>
    """
    salt = secrets.token_hex(16)
    key = hashlib.pbkdf2_hmac(
        "sha256", password.encode("utf-8"), salt.encode("utf-8"), 100000
    )
    return f"pbkdf2_sha256${salt}${key.hex()}"


def verify_password(password: str, password_hash: str) -> bool:
    """
    Verify a plain text password against a stored PBKDF2 SHA-256 hash.
    """
    try:
        if not password_hash.startswith("pbkdf2_sha256$"):
            return False
        parts = password_hash.split("$")
        if len(parts) != 3:
            return False
        _, salt, expected_hash = parts
        computed_key = hashlib.pbkdf2_hmac(
            "sha256", password.encode("utf-8"), salt.encode("utf-8"), 100000
        )
        return hmac.compare_digest(computed_key.hex(), expected_hash)
    except Exception:
        return False


def create_token(user_id: str, email: str, role: str, expires_in: int = 86400) -> str:
    """
    Create a signed JWT-like bearer token (HMAC-SHA256).
    """
    header = {"alg": "HS256", "typ": "JWT"}
    payload = {
        "sub": user_id,
        "email": email,
        "role": role,
        "exp": int(time.time()) + expires_in,
        "iat": int(time.time()),
    }

    header_b64 = (
        base64.urlsafe_b64encode(json.dumps(header).encode()).decode().rstrip("=")
    )
    payload_b64 = (
        base64.urlsafe_b64encode(json.dumps(payload).encode()).decode().rstrip("=")
    )

    signature_input = f"{header_b64}.{payload_b64}"
    signature = hmac.new(
        SECRET_KEY.encode(), signature_input.encode(), hashlib.sha256
    ).digest()
    signature_b64 = base64.urlsafe_b64encode(signature).decode().rstrip("=")

    return f"{signature_input}.{signature_b64}"


def verify_token(token: str) -> Optional[Dict[str, Any]]:
    """
    Verify and decode a signed bearer token.
    """
    try:
        parts = token.split(".")
        if len(parts) != 3:
            return None

        header_b64, payload_b64, signature_b64 = parts
        signature_input = f"{header_b64}.{payload_b64}"

        expected_sig = hmac.new(
            SECRET_KEY.encode(), signature_input.encode(), hashlib.sha256
        ).digest()
        expected_sig_b64 = base64.urlsafe_b64encode(expected_sig).decode().rstrip("=")

        if not hmac.compare_digest(signature_b64, expected_sig_b64):
            return None

        padding = "=" * (4 - len(payload_b64) % 4)
        payload_bytes = base64.urlsafe_b64decode(payload_b64 + padding)
        payload = json.loads(payload_bytes.decode())

        if payload.get("exp", 0) < int(time.time()):
            return None

        return payload
    except Exception:
        return None
