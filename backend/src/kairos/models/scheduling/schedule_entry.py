import uuid
from sqlalchemy import ForeignKey, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship
from ..base import Base, UUIDv7Mixin


class ScheduleEntry(Base, UUIDv7Mixin):
    """
    Individual timeslot/room event assignments for a generated schedule.
    Denormalized for efficient querying.
    """

    __tablename__ = "schedule_entries"

    # Foreign key referencing GeneratedSchedule (UUIDv7)
    schedule_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("generated_schedules.id", ondelete="CASCADE"), nullable=False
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

    # Foreign key referencing Timeslot (Integer index)
    timeslot_id: Mapped[int] = mapped_column(
        ForeignKey("timeslots.id", ondelete="RESTRICT"), nullable=False
    )

    # Relationships
    schedule: Mapped["GeneratedSchedule"] = relationship(
        "GeneratedSchedule", backref="entries"
    )
    cohort: Mapped["Cohort"] = relationship("Cohort")
    subject: Mapped["Subject"] = relationship("Subject")
    instructor: Mapped["Instructor"] = relationship("Instructor")
    room: Mapped["Room"] = relationship("Room")
    timeslot: Mapped["Timeslot"] = relationship("Timeslot")

    __table_args__ = (
        # Ensure a cohort takes a subject at most once per schedule
        UniqueConstraint(
            "schedule_id", "cohort_id", "subject_id", name="uq_entry_cohort_subject"
        ),
        # Enforce that a cohort cannot be scheduled for two classes in the same timeslot
        UniqueConstraint(
            "schedule_id", "cohort_id", "timeslot_id", name="uq_entry_cohort_timeslot"
        ),
        # Enforce that an instructor cannot be scheduled to teach two classes in the same timeslot
        UniqueConstraint(
            "schedule_id",
            "instructor_id",
            "timeslot_id",
            name="uq_entry_instructor_timeslot",
        ),
        # Enforce that a room cannot host two classes in the same timeslot
        UniqueConstraint(
            "schedule_id", "room_id", "timeslot_id", name="uq_entry_room_timeslot"
        ),
    )

    def __repr__(self) -> str:
        return (
            f"ScheduleEntry(id={self.id}, schedule_id={self.schedule_id}, "
            f"cohort_id={self.cohort_id}, subject_id={self.subject_id}, "
            f"instructor_id={self.instructor_id}, room_id={self.room_id}, timeslot_id={self.timeslot_id})"
        )
