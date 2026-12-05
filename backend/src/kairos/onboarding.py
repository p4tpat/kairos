from __future__ import annotations

from datetime import datetime, timedelta, timezone
from typing import Optional, Tuple
from sqlalchemy.orm import Session

from .auth import (
    generate_action_token,
    hash_action_token,
    make_unusable_password_hash,
)
from .email_service import (
    EmailDeliveryResult,
    send_onboarding_activation_email,
)
from .models.base import normalize_and_validate_email
from .models.people.account_token import AccountActionToken, TokenPurpose
from .models.people.user import User, UserRole


class TokenValidationError(Exception):
    """Raised when an activation or password-reset token is invalid or expired."""

    pass


def ensure_utc(dt: datetime) -> datetime:
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(timezone.utc)


def get_account_status_label(user: Optional[User]) -> str:
    if user is None:
        return "none"
    if not user.is_active:
        return "inactive"
    if not user.is_verified or user.must_change_password:
        return "pending"
    return "active"


def revoke_open_tokens(
    db: Session,
    user_id,
    purpose: Optional[TokenPurpose] = None,
) -> None:
    now = datetime.now(timezone.utc)
    query = db.query(AccountActionToken).filter(
        AccountActionToken.user_id == user_id,
        AccountActionToken.used_at.is_(None),
    )
    if purpose is not None:
        query = query.filter(AccountActionToken.purpose == purpose)
    for row in query.all():
        row.used_at = now


def issue_action_token(
    db: Session,
    user: User,
    purpose: TokenPurpose,
    *,
    ttl_hours: Optional[int] = None,
    ttl_minutes: Optional[int] = None,
) -> str:
    """Revoke prior unused tokens for (user, purpose) and store a new hashed token."""
    revoke_open_tokens(db, user.id, purpose=purpose)
    raw_token, token_hash = generate_action_token()
    now = datetime.now(timezone.utc)
    if ttl_minutes is not None:
        delta = timedelta(minutes=ttl_minutes)
    else:
        delta = timedelta(hours=ttl_hours if ttl_hours is not None else 48)

    db.add(
        AccountActionToken(
            user_id=user.id,
            token_hash=token_hash,
            purpose=purpose,
            expires_at=now + delta,
        )
    )
    db.flush()
    return raw_token


def provision_roster_user(
    db: Session,
    *,
    email: Optional[str],
    full_name: str,
    role: UserRole,
    force_new_invite: bool = False,
) -> Tuple[Optional[User], Optional[str]]:
    """
    Create or validate a pending User account synchronized with an Instructor/Student row.
    Returns (user, raw_activation_token_if_issued).
    """
    normalized_email = normalize_and_validate_email(email, allow_none=True)
    if not normalized_email:
        return None, None

    existing_user = db.query(User).filter(User.email == normalized_email).first()
    if existing_user is not None:
        if existing_user.role != role:
            raise ValueError(
                f"Email '{normalized_email}' is already registered to a {existing_user.role.value} account."
            )
        if full_name.strip():
            existing_user.full_name = full_name.strip()
        existing_user.is_active = True
        if (
            force_new_invite
            or not existing_user.is_verified
            or existing_user.must_change_password
        ):
            raw_token = issue_action_token(
                db, existing_user, TokenPurpose.ACTIVATE, ttl_hours=48
            )
            return existing_user, raw_token
        return existing_user, None

    user = User(
        email=normalized_email,
        password_hash=make_unusable_password_hash(),
        full_name=full_name.strip() or normalized_email.split("@")[0],
        role=role,
        is_active=True,
        is_verified=False,
        must_change_password=True,
    )
    db.add(user)
    db.flush()

    raw_token = issue_action_token(db, user, TokenPurpose.ACTIVATE, ttl_hours=48)
    return user, raw_token


def sync_roster_user_update(
    db: Session,
    *,
    old_email: Optional[str],
    new_email: Optional[str],
    full_name: str,
    role: UserRole,
) -> Tuple[Optional[User], Optional[str]]:
    """
    Keep linked User synchronized when an Instructor or Student email/name is updated.
    """
    old_clean = normalize_and_validate_email(old_email, allow_none=True)
    new_clean = normalize_and_validate_email(new_email, allow_none=True)

    user: Optional[User] = None
    if old_clean:
        user = (
            db.query(User)
            .filter(User.email == old_clean, User.role == role)
            .first()
        )

    if new_clean and new_clean != old_clean:
        conflicting = db.query(User).filter(User.email == new_clean).first()
        if conflicting is not None and (user is None or conflicting.id != user.id):
            raise ValueError(
                f"Email '{new_clean}' is already registered to another user account."
            )

    if user is None:
        if new_clean:
            return provision_roster_user(
                db, email=new_clean, full_name=full_name, role=role
            )
        return None, None

    if full_name.strip():
        user.full_name = full_name.strip()

    if new_clean and new_clean != old_clean:
        # Changing an email requires verifying ownership of the new address
        user.email = new_clean
        user.password_hash = make_unusable_password_hash()
        user.is_verified = False
        user.must_change_password = True
        user.is_active = True
        raw_token = issue_action_token(db, user, TokenPurpose.ACTIVATE, ttl_hours=48)
        return user, raw_token

    return user, None


def deactivate_roster_user(
    db: Session, *, email: Optional[str], role: UserRole
) -> None:
    """Remove unactivated user or deactivate an existing user when a roster record is deleted."""
    clean_email = normalize_and_validate_email(email, allow_none=True)
    if not clean_email:
        return
    user = (
        db.query(User).filter(User.email == clean_email, User.role == role).first()
    )
    if user is None:
        return
    revoke_open_tokens(db, user.id)
    if not user.is_verified:
        db.delete(user)
    else:
        user.is_active = False


def dispatch_onboarding_invite(
    *,
    user: User,
    raw_token: str,
) -> EmailDeliveryResult:
    role_label = "Instructor" if user.role == UserRole.INSTRUCTOR else "Student"
    return send_onboarding_activation_email(
        to_email=user.email,
        full_name=user.full_name,
        role_label=role_label,
        raw_token=raw_token,
        expires_hours=48,
    )


def validate_action_token(
    db: Session,
    raw_token: str,
    *,
    expected_purposes: tuple[TokenPurpose, ...] = (
        TokenPurpose.ACTIVATE,
        TokenPurpose.RESET_PASSWORD,
    ),
) -> Tuple[AccountActionToken, User]:
    if not raw_token or not raw_token.strip():
        raise TokenValidationError("Activation token is required.")

    token_hash = hash_action_token(raw_token)
    token_row = (
        db.query(AccountActionToken)
        .filter(AccountActionToken.token_hash == token_hash)
        .first()
    )
    if token_row is None or token_row.purpose not in expected_purposes:
        raise TokenValidationError("Invalid or unrecognized activation link.")
    if token_row.used_at is not None:
        raise TokenValidationError("This link has already been used.")
    if ensure_utc(token_row.expires_at) <= datetime.now(timezone.utc):
        raise TokenValidationError("This link has expired. Request a new invite or reset.")

    user = db.get(User, token_row.user_id)
    if user is None or not user.is_active:
        raise TokenValidationError("Associated account is missing or deactivated.")

    return token_row, user
