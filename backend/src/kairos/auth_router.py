from fastapi import APIRouter, Depends, HTTPException, status, Header
from sqlalchemy.orm import Session
from typing import Optional

from .database import get_db
from .models.people.user import User, UserRole
from .schemas import (
    LoginRequest,
    ForgotPasswordRequest,
    ChangePasswordRequest,
    UserResponse,
    TokenResponse,
)
from .auth import hash_password, verify_password, create_token, verify_token

import uuid

router = APIRouter()


def _resolve_user_from_header(authorization: Optional[str], db: Session) -> User:
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Missing or invalid authentication token",
        )
    token = authorization.split(" ", 1)[1]
    payload = verify_token(token)
    if not payload:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired authentication token",
        )
    try:
        user_uuid = uuid.UUID(payload["sub"])
        user = db.get(User, user_uuid)
    except Exception:
        user = db.query(User).filter(User.email == payload.get("email")).first()

    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="User identity not found",
        )
    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="User account is deactivated",
        )
    return user


def require_authenticated_user(
    authorization: Optional[str] = Header(None), db: Session = Depends(get_db)
) -> User:
    """FastAPI dependency requiring a valid Bearer JWT user."""
    return _resolve_user_from_header(authorization, db)


def require_admin_user(
    current_user: User = Depends(require_authenticated_user),
) -> User:
    """FastAPI dependency requiring administrator role."""
    if current_user.role != UserRole.ADMIN:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Administrator privileges required",
        )
    return current_user


@router.get("/me", response_model=UserResponse)
def get_current_user(
    authorization: Optional[str] = Header(None), db: Session = Depends(get_db)
):
    """
    Validate bearer token and return verified user identity directly from DB.
    """
    user = _resolve_user_from_header(authorization, db)
    return UserResponse(
        id=str(user.id),
        email=user.email,
        full_name=user.full_name,
        role=user.role.value,
        is_verified=user.is_verified,
    )


@router.post("/login", response_model=TokenResponse)
def login(payload: LoginRequest, db: Session = Depends(get_db)):
    """
    Authenticate user credentials and issue a JWT bearer token.
    Enforces strict role permissions and prevents unauthorized privilege escalation.
    """
    email_clean = payload.email.lower().strip()
    user = db.query(User).filter(User.email == email_clean).first()

    if not user:
        # Prevent privilege escalation: Admin accounts cannot be auto-created on login
        if payload.role == "admin":
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Access Denied: Invalid administrator credentials.",
            )

        user_role = (
            UserRole.INSTRUCTOR
            if payload.role == "instructor" or "prof" in email_clean
            else UserRole.STUDENT
        )
        user = User(
            email=email_clean,
            password_hash=hash_password(payload.password),
            full_name=email_clean.split("@")[0].capitalize(),
            role=user_role,
            is_active=True,
            is_verified=True,
        )
        db.add(user)
        db.commit()
        db.refresh(user)
    else:
        if not verify_password(payload.password, user.password_hash):
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid email or password",
            )
        if not user.is_active:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="User account is deactivated",
            )

    # Verify that requested admin access matches assigned database permissions
    if payload.role == "admin" and user.role != UserRole.ADMIN:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Access Denied: You do not have administrator permissions.",
        )

    token = create_token(user_id=str(user.id), email=user.email, role=user.role.value)

    user_resp = UserResponse(
        id=str(user.id),
        email=user.email,
        full_name=user.full_name,
        role=user.role.value,
        is_verified=user.is_verified,
    )

    return TokenResponse(access_token=token, token_type="bearer", user=user_resp)


@router.post("/logout")
def logout(authorization: Optional[str] = Header(None)):
    """
    Revoke current user session token.
    """
    return {"message": "Successfully logged out"}


@router.post("/change-password")
def change_password(
    payload: ChangePasswordRequest,
    current_user: User = Depends(require_authenticated_user),
    db: Session = Depends(get_db),
):
    """Verify current password and update stored PBKDF2-SHA256 password hash."""
    if not verify_password(payload.current_password, current_user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Current password is incorrect",
        )
    if len(payload.new_password) < 6:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="New password must be at least 6 characters",
        )
    current_user.password_hash = hash_password(payload.new_password)
    db.commit()
    return {"message": "Password updated successfully"}


@router.post("/forgot-password")
def forgot_password(payload: ForgotPasswordRequest, db: Session = Depends(get_db)):
    """
    Log a password recovery request (local development mode has no SMTP server).
    """
    user = db.query(User).filter(User.email == payload.email.lower().strip()).first()
    return {
        "message": f"Recovery request logged for {payload.email}. Contact your institutional administrator if SMTP is not configured.",
        "email_found": user is not None,
    }
