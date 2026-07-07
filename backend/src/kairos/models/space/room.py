import uuid
from sqlalchemy import String, ForeignKey
from sqlalchemy.orm import Mapped, mapped_column, relationship
from ..base import Base, UUIDv7Mixin


class Room(Base, UUIDv7Mixin):
    """
    Physical spaces where class events are held (e.g., "R201", "LAB-3").
    """

    __tablename__ = "rooms"

    # Unique room code (institution-provided, e.g., "R201", "LAB-3")
    code: Mapped[str] = mapped_column(String(32), unique=True, nullable=False)

    # Foreign key referencing Modality (UUIDv7)
    modality_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("modalities.id", ondelete="RESTRICT"), nullable=False
    )

    # Relationships
    modality: Mapped["Modality"] = relationship("Modality", backref="rooms")

    def __repr__(self) -> str:
        return f"Room(id={self.id}, code='{self.code}', modality_id={self.modality_id})"
