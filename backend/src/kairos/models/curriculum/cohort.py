from sqlalchemy import String
from sqlalchemy.orm import Mapped, mapped_column
from ..base import Base, UUIDv7Mixin


class Cohort(Base, UUIDv7Mixin):
    """
    Student groupings that move through the schedule as a unit (e.g., "BSCS-3A").
    These are static program tracks/sections reused across terms.
    """

    __tablename__ = "cohorts"

    # Unique section/cohort code (e.g., "BSCS-3A", "BSIT-2B")
    code: Mapped[str] = mapped_column(String(16), unique=True, nullable=False)

    def __repr__(self) -> str:
        return f"Cohort(id={self.id}, code='{self.code}')"
