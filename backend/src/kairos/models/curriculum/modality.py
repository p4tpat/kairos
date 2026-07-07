from sqlalchemy import String
from sqlalchemy.orm import Mapped, mapped_column
from ..base import Base, UUIDv7Mixin


class Modality(Base, UUIDv7Mixin):
    """
    Shared instructional modality for rooms and subjects (e.g., "Lab", "Lecture").
    """

    __tablename__ = "modalities"

    # Human-readable name of the modality
    label: Mapped[str] = mapped_column(String(64), unique=True, nullable=False)

    def __repr__(self) -> str:
        return f"Modality(id={self.id}, label='{self.label}')"
