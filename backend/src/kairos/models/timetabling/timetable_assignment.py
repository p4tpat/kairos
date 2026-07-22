import uuid
from sqlalchemy import ForeignKey, UniqueConstraint, Boolean
from sqlalchemy.orm import Mapped, mapped_column, relationship
from ..base import Base, UUIDv7Mixin


class TimetableAssignment(Base, UUIDv7Mixin):
    """
    Individual timeslot/room event assignments for a generated schedule.
    Denormalized for efficient querying.
    """

    __tablename__ = "timetable_assignments"

    # Foreign key referencing GeneratedTimetable (UUIDv7)
    timetable_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("timetables.id", ondelete="CASCADE"), nullable=False
    )

    # Foreign key referencing Cohort (UUIDv7)
    cohort_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("cohorts.id", ondelete="RESTRICT"), nullable=False
    )

    # Foreign key referencing Subject (UUIDv7)
    subject_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("subjects.id", ondelete="RESTRICT"), nullable=False
    )

    # Foreign key referencing Instructor (UUIDv7)
    instructor_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("instructors.id", ondelete="RESTRICT"), nullable=False
    )

    # Foreign key referencing Room (UUIDv7)
    room_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("rooms.id", ondelete="RESTRICT"), nullable=False
    )

    # Foreign key referencing Timeslot (UUIDv7)
    timeslot_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("timeslots.id", ondelete="RESTRICT"), nullable=False
    )

    # Flag indicating if this assignment has been manually pinned/locked by the user
    is_pinned: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)

    # Relationships
    timetable: Mapped["Timetable"] = relationship(
        "Timetable", back_populates="assignments"
    )
    cohort: Mapped["Cohort"] = relationship("Cohort")
    subject: Mapped["Subject"] = relationship("Subject")
    instructor: Mapped["Instructor"] = relationship("Instructor")
    room: Mapped["Room"] = relationship("Room")
    timeslot: Mapped["Timeslot"] = relationship("Timeslot")

    __table_args__ = (
        # Ensure a cohort takes a subject at most once per schedule
        UniqueConstraint(
            "timetable_id",
            "cohort_id",
            "subject_id",
            name="uq_timetable_assign_cohort_subject",
        ),
        # Enforce that a cohort cannot be scheduled for two classes in the same timeslot
        UniqueConstraint(
            "timetable_id",
            "cohort_id",
            "timeslot_id",
            name="uq_timetable_assign_cohort_timeslot",
        ),
        # Enforce that an instructor cannot be scheduled to teach two classes in the same timeslot
        UniqueConstraint(
            "timetable_id",
            "instructor_id",
            "timeslot_id",
            name="uq_timetable_assign_instructor_timeslot",
        ),
        # Enforce that a room cannot host two classes in the same timeslot
        UniqueConstraint(
            "timetable_id",
            "room_id",
            "timeslot_id",
            name="uq_timetable_assign_room_timeslot",
        ),
    )

    def __repr__(self) -> str:
        return (
            f"TimetableAssignment(id={self.id}, timetable_id={self.timetable_id}, "
            f"cohort_id={self.cohort_id}, subject_id={self.subject_id}, "
            f"instructor_id={self.instructor_id}, room_id={self.room_id}, timeslot_id={self.timeslot_id})"
        )
