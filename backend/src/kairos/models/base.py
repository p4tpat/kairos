import re
import uuid
from datetime import datetime
from sqlalchemy import Uuid, String, UniqueConstraint, DateTime, func
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column

EMAIL_REGEX = re.compile(r"^[\w\.\-+]+@([\w\-]+\.)+[\w\-]{2,63}$")


def normalize_and_validate_email(
    value: str | None, *, allow_none: bool = True
) -> str | None:
    """Normalize email addresses to lowercase trimmed form and validate format."""
    if value is None:
        if allow_none:
            return None
        raise ValueError("Email address cannot be empty")
    cleaned = value.lower().strip()
    if not cleaned:
        if allow_none:
            return None
        raise ValueError("Email address cannot be empty")
    if not EMAIL_REGEX.match(cleaned):
        raise ValueError(f"Invalid email address format: {value}")
    return cleaned


class Base(DeclarativeBase):
    """Base class for all SQLAlchemy models."""

    pass


class UUIDv7Mixin:
    """Mixin to automatically inject a time-ordered UUIDv7 'id' primary key."""

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid7)


class TimestampMixin:
    """Mixin to inject created_at and updated_at timestamp columns."""

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        onupdate=func.now(),
        nullable=False,
    )


class NameMixin:
    """Mixin to inject fine-grained name columns directly into an entity table."""

    first_name: Mapped[str] = mapped_column(String(64), nullable=False)
    middle_name: Mapped[str | None] = mapped_column(
        String(64), default=None, nullable=True
    )
    last_name: Mapped[str] = mapped_column(String(64), nullable=False)
    suffix: Mapped[str | None] = mapped_column(String(16), default=None, nullable=True)

    @classmethod
    def unique_constraint(cls, name: str) -> UniqueConstraint:
        """Returns a UniqueConstraint for the collective name fields."""
        return UniqueConstraint(
            "first_name", "middle_name", "last_name", "suffix", name=name
        )

    @property
    def full_name(self) -> str:
        middle = f" {self.middle_name}" if self.middle_name else ""
        sfx = f" {self.suffix}" if self.suffix else ""
        return f"{self.first_name}{middle} {self.last_name}{sfx}"
