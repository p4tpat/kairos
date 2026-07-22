import re
from enum import StrEnum
from sqlalchemy import String, Boolean, Enum
from sqlalchemy.orm import Mapped, mapped_column, validates
from ..base import Base, UUIDv7Mixin, TimestampMixin


class UserRole(StrEnum):
    ADMIN = "admin"
    INSTRUCTOR = "instructor"
    STUDENT = "student"


class User(Base, UUIDv7Mixin, TimestampMixin):
    """
    User accounts for system authentication and role-based access control.
    """

    __tablename__ = "users"

    # User email address
    email: Mapped[str] = mapped_column(
        String(128), unique=True, index=True, nullable=False
    )

    # Hashed password
    password_hash: Mapped[str] = mapped_column(String(256), nullable=False)

    # Full display name
    full_name: Mapped[str] = mapped_column(String(128), nullable=False)

    # User role: admin, instructor, or student
    role: Mapped[UserRole] = mapped_column(
        Enum(UserRole, native_enum=False),
        default=UserRole.STUDENT,
        nullable=False,
    )

    # Account status
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    is_verified: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)

    @validates("email")
    def validate_email(self, key: str, value: str) -> str:
        if not value:
            raise ValueError("Email address cannot be empty")
        email_regex = r"^[\w\.\-]+@([\w\-]+\.)+[\w\-]{2,4}$"
        if not re.match(email_regex, value):
            raise ValueError(f"Invalid email address format: {value}")
        return value.lower().strip()

    def __repr__(self) -> str:
        return f"User(id='{self.id}', email='{self.email}', role='{self.role}')"
