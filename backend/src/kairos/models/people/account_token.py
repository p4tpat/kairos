import uuid
from datetime import datetime
from enum import StrEnum
from sqlalchemy import String, DateTime, Enum, ForeignKey
from sqlalchemy.orm import Mapped, mapped_column
from ..base import Base, UUIDv7Mixin, TimestampMixin


class TokenPurpose(StrEnum):
    ACTIVATE = "activate"
    RESET_PASSWORD = "reset_password"


class AccountActionToken(Base, UUIDv7Mixin, TimestampMixin):
    """
    Single-use, time-limited cryptographic action tokens for account onboarding
    activation and password resets. Stores only the SHA-256 hash of the token.
    """

    __tablename__ = "account_action_tokens"

    user_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )
    token_hash: Mapped[str] = mapped_column(
        String(64), unique=True, index=True, nullable=False
    )
    purpose: Mapped[TokenPurpose] = mapped_column(
        Enum(TokenPurpose, native_enum=False),
        nullable=False,
    )
    expires_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False
    )
    used_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), default=None, nullable=True
    )

    def __repr__(self) -> str:
        return (
            f"AccountActionToken(id='{self.id}', user_id='{self.user_id}', "
            f"purpose='{self.purpose}', used_at={self.used_at})"
        )
