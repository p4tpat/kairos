import uuid
from datetime import datetime
from sqlalchemy import (
    String,
    ForeignKey,
    UniqueConstraint,
    CheckConstraint,
    DateTime,
    JSON,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship
from ..base import Base, UUIDv7Mixin


class TimetablePreference(Base, UUIDv7Mixin):
    """
    Soft constraint preferences submitted by instructors and students.
    Stored as structured JSON to accommodate dynamic preference configurations.
    """

    __tablename__ = "timetable_preferences"

    # Entity type submitting the preference: 'instructor' or 'student'
    entity_type: Mapped[str] = mapped_column(String(16), nullable=False)

    # Entity ID (String to support student ID string or instructor UUID string)
    entity_id: Mapped[str] = mapped_column(String(36), nullable=False)

    # Foreign key referencing Term (UUIDv7)
    term_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("terms.id", ondelete="CASCADE"), nullable=False
    )

    # Raw JSON document storing structured preferences
    preferences: Mapped[dict] = mapped_column(JSON, nullable=False)

    # Time when the preference set was submitted (timezone-aware)
    submitted_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), default=None, nullable=True
    )

    # Relationships
    term: Mapped["Term"] = relationship("Term", backref="timetable_preferences")

    __table_args__ = (
        CheckConstraint(
            "entity_type IN ('instructor', 'student')",
            name="chk_timetable_pref_entity_type",
        ),
        UniqueConstraint(
            "entity_type", "entity_id", "term_id", name="uq_timetable_pref_entity_term"
        ),
    )

    def __repr__(self) -> str:
        return (
            f"TimetablePreference(id={self.id}, entity='{self.entity_type}:{self.entity_id}', "
            f"term_id={self.term_id}, submitted_at={self.submitted_at})"
        )
