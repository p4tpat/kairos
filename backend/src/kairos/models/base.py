import uuid
from sqlalchemy import Uuid, String, UniqueConstraint
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column


class Base(DeclarativeBase):
    """Base class for all SQLAlchemy models."""

    pass


class UUIDv7Mixin:
    """Mixin to automatically inject a time-ordered UUIDv7 'id' primary key."""

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid7)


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
