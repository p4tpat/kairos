import os
import hmac
import hashlib
import json
import base64
import time
import secrets
from typing import Dict, Any, Optional, Tuple

SECRET_KEY = os.environ.get(
    "KAIROS_SECRET_KEY",
    "kairos-secret-key-super-secure-production-ready-change-me",
)

PBKDF2_ITERATIONS = 600_000
LEGACY_PBKDF2_ITERATIONS = 100_000


def hash_password(password: str, iterations: int = PBKDF2_ITERATIONS) -> str:
    """
    Securely hash a plain text password using PBKDF2-HMAC-SHA256 with a random salt.
    Format: pbkdf2_sha256$<iterations>$<salt_hex>$<hash_hex>
    """
    salt = secrets.token_hex(16)
    key = hashlib.pbkdf2_hmac(
        "sha256", password.encode("utf-8"), salt.encode("utf-8"), iterations
    )
    return f"pbkdf2_sha256${iterations}${salt}${key.hex()}"


def make_unusable_password_hash() -> str:
    """Generate an O(1) non-loginable marker hash for pending unactivated accounts."""
    return f"!unusable${secrets.token_hex(32)}"


def _parse_pbkdf2_hash(password_hash: str) -> Optional[Tuple[int, str, str]]:
    if not password_hash or password_hash.startswith("!"):
        return None
    if not password_hash.startswith("pbkdf2_sha256$"):
        return None
    parts = password_hash.split("$")
    if len(parts) == 3:
        _, salt, expected_hash = parts
        return LEGACY_PBKDF2_ITERATIONS, salt, expected_hash
    if len(parts) == 4:
        _, iter_str, salt, expected_hash = parts
        try:
            iterations = int(iter_str)
        except ValueError:
            return None
        if iterations <= 0:
            return None
        return iterations, salt, expected_hash
    return None


def verify_password(password: str, password_hash: str) -> bool:
    """
    Verify a plain text password against a stored PBKDF2 SHA-256 hash.
    Supports both legacy (100k, 3-part) and parameterized (600k, 4-part) formats.
    """
    try:
        parsed = _parse_pbkdf2_hash(password_hash)
        if parsed is None:
            return False
        iterations, salt, expected_hash = parsed
        computed_key = hashlib.pbkdf2_hmac(
            "sha256", password.encode("utf-8"), salt.encode("utf-8"), iterations
        )
        return hmac.compare_digest(computed_key.hex(), expected_hash)
    except Exception:
        return False


def needs_rehash(password_hash: str) -> bool:
    """Return True if an existing password hash uses legacy lower iterations."""
    parsed = _parse_pbkdf2_hash(password_hash)
    if parsed is None:
        return False
    return parsed[0] < PBKDF2_ITERATIONS


def hash_action_token(raw_token: str) -> str:
    """Compute canonical SHA-256 hex digest for storing single-use URL tokens."""
    return hashlib.sha256(raw_token.strip().encode("utf-8")).hexdigest()


def generate_action_token() -> Tuple[str, str]:
    """Generate a (raw_urlsafe_token, sha256_hex_digest) pair."""
    raw = secrets.token_urlsafe(32)
    return raw, hash_action_token(raw)


def validate_password_strength(
    password: str, email: Optional[str] = None
) -> Optional[str]:
    """Return an error message if password violates baseline strength rules."""
    if not password or not password.strip():
        return "Password cannot be blank or whitespace only."
    if len(password) < 8:
        return "Password must be at least 8 characters long."
    if len(password) > 128:
        return "Password must be at most 128 characters long."
    if email and password.strip().lower() == email.strip().lower():
        return "Password cannot be identical to your email address."
    return None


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
