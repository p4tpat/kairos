from datetime import date
from sqlalchemy import String, Date, CheckConstraint
from sqlalchemy.orm import Mapped, mapped_column
from .base import Base, UUIDv7Mixin


class Term(Base, UUIDv7Mixin):
    """
    Academic terms / semesters (e.g., "2026-Fall", "2027-Spring").
    """

    __tablename__ = "terms"

    # Human-readable term code/name
    name: Mapped[str] = mapped_column(String(32), unique=True, nullable=False)

    # Start and end date of the term
    start_date: Mapped[date] = mapped_column(Date, nullable=False)
    end_date: Mapped[date] = mapped_column(Date, nullable=False)

    __table_args__ = (CheckConstraint("end_date > start_date", name="chk_term_dates"),)

    def __repr__(self) -> str:
        return f"Term(id={self.id}, name='{self.name}', range={self.start_date} to {self.end_date})"
