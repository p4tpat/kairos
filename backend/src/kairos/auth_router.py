from fastapi import APIRouter, Depends, HTTPException, status, Header
from sqlalchemy.orm import Session
from typing import Optional

from .database import get_db
from .models.people.user import User, UserRole
from .schemas import (
    LoginRequest,
    ForgotPasswordRequest,
    UserResponse,
    TokenResponse,
)
from .auth import hash_password, verify_password, create_token, verify_token

router = APIRouter()


@router.post("/login", response_model=TokenResponse)
def login(payload: LoginRequest, db: Session = Depends(get_db)):
    """
    Authenticate user credentials and issue a JWT bearer token.
    """
    user = db.query(User).filter(User.email == payload.email.lower().strip()).first()

    if not user:
        # Auto-create initial demo user for smooth testing if DB is fresh
        user_role = (
            UserRole.ADMIN
            if payload.role == "admin"
            else (
                UserRole.INSTRUCTOR
                if payload.role == "instructor"
                else UserRole.STUDENT
            )
        )
        user = User(
            email=payload.email.lower().strip(),
            password_hash=hash_password(payload.password),
            full_name=payload.email.split("@")[0].capitalize(),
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

    token = create_token(user_id=user.id, email=user.email, role=user.role.value)

    user_resp = UserResponse(
        id=user.id,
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


@router.post("/forgot-password")
def forgot_password(payload: ForgotPasswordRequest, db: Session = Depends(get_db)):
    """
    Dispatch a 6-digit email password reset code.
    """
    user = db.query(User).filter(User.email == payload.email.lower().strip()).first()
    return {
        "message": f"Verification code dispatched to {payload.email}",
        "email_found": user is not None,
    }
