import os
import uuid
from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException, Query, status, Header
from sqlalchemy.orm import Session
from typing import Optional

from .database import get_db
from .models.people.user import User, UserRole
from .models.people.account_token import TokenPurpose
from .models.people.instructor import Instructor
from .models.people.student import Student
from .models.curriculum.cohort import Cohort
from .models.timetabling.cohort_assignment import CohortAssignment
from .models.term import Term
from .schemas import (
    LoginRequest,
    ForgotPasswordRequest,
    ChangePasswordRequest,
    ActivateAccountRequest,
    ActionTokenStatusResponse,
    AdminInviteRequest,
    AdminInviteResponse,
    EmailStatusResponse,
    TestEmailRequest,
    TestEmailResponse,
    UserResponse,
    TokenResponse,
    TestAccountItem,
    TestAccountsResponse,
)
from .models.base import normalize_and_validate_email
from .auth import (
    hash_password,
    verify_password,
    needs_rehash,
    create_token,
    verify_token,
    validate_password_strength,
)
from .email_service import (
    get_email_diagnostics,
    get_email_mode,
    send_password_reset_email,
    send_smtp_test_email,
)
from .onboarding import (
    TokenValidationError,
    dispatch_onboarding_invite,
    get_account_status_label,
    issue_action_token,
    provision_roster_user,
    revoke_open_tokens,
    validate_action_token,
)

router = APIRouter()


def _to_user_response(user: User, db: Optional[Session] = None) -> UserResponse:
    return UserResponse(
        id=str(user.id),
        email=user.email,
        full_name=user.full_name,
        role=user.role.value,
        is_verified=user.is_verified,
        must_change_password=user.must_change_password,
        is_irregular=_resolve_student_is_irregular(db, user) if db is not None else False,
    )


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
    if not user.is_verified or user.must_change_password:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Account activation required before accessing Kairos.",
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


def _resolve_student_is_irregular(db: Session, user: User) -> bool:
    if user.role != UserRole.STUDENT:
        return False
    matched_stud = db.query(Student).filter(Student.email == user.email).first()
    return bool(matched_stud and matched_stud.is_irregular)


@router.get("/me", response_model=UserResponse)
def get_current_user(
    authorization: Optional[str] = Header(None), db: Session = Depends(get_db)
):
    """
    Validate bearer token and return verified user identity directly from DB.
    """
    user = _resolve_user_from_header(authorization, db)
    return _to_user_response(user, db)


@router.post("/login", response_model=TokenResponse)
def login(payload: LoginRequest, db: Session = Depends(get_db)):
    """
    Authenticate pre-provisioned user credentials and issue a JWT bearer token.
    Rejects unknown emails (no open self-registration) and unactivated accounts.
    """
    email_clean = payload.email.lower().strip()
    user = db.query(User).filter(User.email == email_clean).first()

    if not user:
        if payload.role == "admin":
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Access Denied: Invalid administrator credentials.",
            )
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password",
        )

    if payload.role == "admin" and user.role != UserRole.ADMIN:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Access Denied: You do not have administrator permissions.",
        )

    if payload.role in ("instructor", "student") and user.role.value != payload.role:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=f"Access Denied: This email belongs to a {user.role.value} account.",
        )

    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="User account is deactivated",
        )

    if not user.is_verified or user.must_change_password:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=(
                "Account not activated yet. Please open the activation link sent "
                "to your email to set your password."
            ),
        )

    if not verify_password(payload.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password",
        )

    if needs_rehash(user.password_hash):
        user.password_hash = hash_password(payload.password)
        db.commit()

    token = create_token(user_id=str(user.id), email=user.email, role=user.role.value)
    return TokenResponse(
        access_token=token,
        token_type="bearer",
        user=_to_user_response(user, db),
    )


@router.get("/action-token/validate", response_model=ActionTokenStatusResponse)
def validate_onboarding_token(
    token: str = Query(..., min_length=1),
    db: Session = Depends(get_db),
):
    """Inspect whether an activation or reset-password token is currently valid."""
    try:
        token_row, user = validate_action_token(db, token)
        return ActionTokenStatusResponse(
            valid=True,
            purpose=token_row.purpose.value,
            email=user.email,
            full_name=user.full_name,
            role=user.role.value,
        )
    except TokenValidationError as exc:
        return ActionTokenStatusResponse(valid=False, detail=str(exc))


@router.post("/activate", response_model=TokenResponse)
def activate_or_reset_account(
    payload: ActivateAccountRequest,
    db: Session = Depends(get_db),
):
    """
    Consume a single-use onboarding activation or password-reset token, set the
    user's personal password, mark the account verified, and issue a session JWT.
    """
    try:
        token_row, user = validate_action_token(db, payload.token)
    except TokenValidationError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(exc),
        )

    pwd_error = validate_password_strength(payload.new_password, email=user.email)
    if pwd_error:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=pwd_error,
        )

    if token_row.purpose == TokenPurpose.RESET_PASSWORD and verify_password(
        payload.new_password, user.password_hash
    ):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="New password must be different from your current password.",
        )

    now = datetime.now(timezone.utc)
    user.password_hash = hash_password(payload.new_password)
    user.is_verified = True
    user.must_change_password = False
    user.is_active = True
    token_row.used_at = now
    revoke_open_tokens(db, user.id)
    db.commit()
    db.refresh(user)

    jwt_token = create_token(
        user_id=str(user.id), email=user.email, role=user.role.value
    )
    return TokenResponse(
        access_token=jwt_token,
        token_type="bearer",
        user=_to_user_response(user, db),
    )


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
    pwd_error = validate_password_strength(
        payload.new_password, email=current_user.email
    )
    if pwd_error:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=pwd_error,
        )
    if verify_password(payload.new_password, current_user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="New password must be different from your current password.",
        )
    current_user.password_hash = hash_password(payload.new_password)
    current_user.must_change_password = False
    current_user.is_verified = True
    revoke_open_tokens(db, current_user.id)
    db.commit()
    return {"message": "Password updated successfully"}


@router.post("/forgot-password")
def forgot_password(payload: ForgotPasswordRequest, db: Session = Depends(get_db)):
    """
    Dispatch a single-use password setup/reset link if an active account exists.
    Always returns an enumeration-safe confirmation message.
    """
    email_clean = payload.email.lower().strip()
    user = db.query(User).filter(User.email == email_clean).first()

    if user and user.is_active:
        if not user.is_verified or user.must_change_password:
            raw_token = issue_action_token(
                db, user, TokenPurpose.ACTIVATE, ttl_hours=48
            )
            db.commit()
            dispatch_onboarding_invite(user=user, raw_token=raw_token)
        else:
            raw_token = issue_action_token(
                db, user, TokenPurpose.RESET_PASSWORD, ttl_minutes=60
            )
            db.commit()
            send_password_reset_email(
                to_email=user.email,
                full_name=user.full_name,
                raw_token=raw_token,
                expires_minutes=60,
            )

    mode = get_email_mode()
    extra = (
        " Check your inbox (and spam folder) for the link."
        if mode == "smtp"
        else " Local console mode active: inspect backend server logs for the one-time link."
    )
    return {
        "message": (
            "If an active Kairos account matches that email, a one-time "
            f"password link has been issued.{extra}"
        )
    }


@router.post("/admin/resend-invite", response_model=AdminInviteResponse)
def admin_resend_invite(
    payload: AdminInviteRequest,
    _admin: User = Depends(require_admin_user),
    db: Session = Depends(get_db),
):
    """
    Admin endpoint to provision an account (if missing) or re-send an onboarding
    activation link for a pending instructor or student.
    """
    role_norm = payload.role.strip().lower()
    if role_norm == "instructor":
        try:
            inst_uuid = uuid.UUID(payload.entity_id)
        except ValueError as exc:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Invalid instructor ID.",
            ) from exc
        record = db.get(Instructor, inst_uuid)
        target_role = UserRole.INSTRUCTOR
    elif role_norm == "student":
        record = db.get(Student, payload.entity_id)
        target_role = UserRole.STUDENT
    else:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Role must be 'instructor' or 'student'.",
        )

    if record is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"{role_norm.capitalize()} record not found.",
        )
    if not record.email:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"{role_norm.capitalize()} does not have an email address configured.",
        )

    existing_user = db.query(User).filter(User.email == record.email.lower().strip()).first()
    if (
        existing_user is not None
        and existing_user.role == target_role
        and existing_user.is_active
        and existing_user.is_verified
        and not existing_user.must_change_password
    ):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="This account is already active. The user can sign in or use Forgot Password.",
        )

    try:
        user, raw_token = provision_roster_user(
            db,
            email=record.email,
            full_name=record.full_name,
            role=target_role,
            force_new_invite=True,
        )
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(exc),
        ) from exc

    db.commit()
    assert user is not None and raw_token is not None
    delivery = dispatch_onboarding_invite(user=user, raw_token=raw_token)
    account_status = get_account_status_label(user)

    msg = (
        f"Activation email sent to {user.email}."
        if delivery.status == "sent"
        else f"Account pending for {user.email} ({delivery.detail})"
    )
    return AdminInviteResponse(
        status="ok",
        account_status=account_status,
        email_status=delivery.status,
        message=msg,
    )


@router.get("/admin/email-status", response_model=EmailStatusResponse)
def admin_email_status(_admin: User = Depends(require_admin_user)):
    """Return non-secret outbound email / Brevo SMTP transport diagnostics."""
    return EmailStatusResponse(**get_email_diagnostics())


@router.post("/admin/test-email", response_model=TestEmailResponse)
def admin_test_email(
    payload: TestEmailRequest,
    admin: User = Depends(require_admin_user),
):
    """Send a diagnostic email through the active SMTP/console transport."""
    try:
        target = normalize_and_validate_email(
            payload.to_email or admin.email, allow_none=False
        )
        assert target is not None
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(exc),
        ) from exc

    delivery = send_smtp_test_email(to_email=target, admin_name=admin.full_name)
    return TestEmailResponse(
        status=delivery.status,
        mode=get_email_mode(),
        to_email=target,
        detail=delivery.detail,
    )


# TEMPORARY TESTING ENDPOINT: Expose instructor & student switcher accounts during local testing.
# Disable by setting KAIROS_ENABLE_TEST_ACCOUNTS=0 before production deployment.
@router.get("/test-accounts", response_model=TestAccountsResponse)
def list_test_accounts(db: Session = Depends(get_db)):
    if os.getenv("KAIROS_ENABLE_TEST_ACCOUNTS", "1") != "1":
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Test account selector is disabled.",
        )

    instructors = (
        db.query(Instructor)
        .order_by(Instructor.last_name.asc(), Instructor.first_name.asc())
        .all()
    )
    inst_items = [
        TestAccountItem(
            id=str(inst.id),
            name=f"{inst.first_name} {inst.last_name}".strip(),
            email=inst.email or "",
        )
        for inst in instructors
        if inst.email
    ]

    latest_term = db.query(Term).order_by(Term.start_date.desc()).first()
    cohort_by_student: dict[str, str] = {}
    if latest_term:
        cohort_rows = (
            db.query(CohortAssignment.student_id, Cohort.code)
            .join(Cohort, CohortAssignment.cohort_id == Cohort.id)
            .filter(CohortAssignment.term_id == latest_term.id)
            .all()
        )
        cohort_by_student = {str(sid): str(code) for sid, code in cohort_rows}

    students = (
        db.query(Student)
        .order_by(Student.last_name.asc(), Student.first_name.asc())
        .all()
    )
    stud_items = [
        TestAccountItem(
            id=str(stud.id),
            name=f"{stud.first_name} {stud.last_name}".strip(),
            email=stud.email or "",
            cohort=(
                "Irregular"
                if stud.is_irregular
                else cohort_by_student.get(str(stud.id), "Unassigned")
            ),
            is_irregular=bool(stud.is_irregular),
        )
        for stud in students
        if stud.email
    ]
    stud_items.sort(
        key=lambda item: (0 if item.is_irregular else 1, item.cohort or "", item.name)
    )

    return TestAccountsResponse(
        enabled=True,
        instructors=inst_items,
        students=stud_items,
    )
