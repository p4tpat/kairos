import uuid
from datetime import datetime
from sqlalchemy import String, ForeignKey, DateTime, Boolean, Index, text, func
from sqlalchemy.orm import Mapped, mapped_column, relationship
from ..base import Base, UUIDv7Mixin


class Timetable(Base, UUIDv7Mixin):
    """
    Represents a timetable schedule for a term, agnostic to whether it was
    generated automatically or created/modified manually.
    """

    __tablename__ = "timetables"

    # Foreign key referencing Term (UUIDv7)
    term_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("terms.id", ondelete="CASCADE"), nullable=False
    )

    # Time when the timetable was created (timezone-aware)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )

    # Denotes if this is the active schedule published for the term
    is_active: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)

    # Optional foreign key referencing TimetableSolverRun (UUIDv7)
    # Set to NULL if the timetable was manually created or the run record is deleted.
    solver_run_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("timetable_solver_runs.id", ondelete="SET NULL"), nullable=True
    )

    # Relationships
    term: Mapped["Term"] = relationship("Term", backref="timetables")
    solver_run: Mapped["TimetableSolverRun | None"] = relationship(
        "TimetableSolverRun", backref="timetables"
    )
    assignments: Mapped[list["TimetableAssignment"]] = relationship(
        "TimetableAssignment", back_populates="timetable", cascade="all, delete-orphan"
    )

    __table_args__ = (
        # Enforce at most one active timetable per term
        Index(
            "uq_active_timetable_per_term",
            "term_id",
            unique=True,
            sqlite_where=text("is_active = 1"),
        ),
    )

    def __repr__(self) -> str:

        return f"Timetable(id={self.id}, term_id={self.term_id}, is_active={self.is_active})"
