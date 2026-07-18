import uuid
from sqlalchemy import ForeignKey
from sqlalchemy.orm import Mapped, mapped_column, relationship, backref
from ..base import Base


class InstructorBlockedTimeslot(Base):
    """
    Blacklist junction mapping which timeslots an instructor is unavailable to teach for a specific term.
    """

    __tablename__ = "instructor_blocked_timeslots"

    # Foreign key referencing Instructor (UUIDv7)
    instructor_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("instructors.id", ondelete="CASCADE"), primary_key=True
    )

    # Foreign key referencing Timeslot (UUIDv7)
    timeslot_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("timeslots.id", ondelete="CASCADE"), primary_key=True
    )

    # Foreign key referencing Term (UUIDv7)
    term_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("terms.id", ondelete="CASCADE"), primary_key=True
    )

    # Relationships
    instructor: Mapped["Instructor"] = relationship(
        "Instructor", backref=backref("blocked_timeslots", cascade="all, delete-orphan")
    )
    timeslot: Mapped["Timeslot"] = relationship("Timeslot")
    term: Mapped["Term"] = relationship("Term", backref="instructor_blocked_timeslots")

    def __repr__(self) -> str:
        return (
            f"InstructorBlockedTimeslot(instructor_id={self.instructor_id}, "
            f"timeslot_id={self.timeslot_id}, term_id={self.term_id})"
        )
