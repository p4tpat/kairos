import uuid
from sqlalchemy import ForeignKey, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship
from ..base import Base


class CohortAssignment(Base):
    """
    Junction table mapping student cohort assignments for a specific academic term.
    Enforces that a student belongs to at most one cohort per term.
    """

    __tablename__ = "cohort_assignments"

    # Foreign key referencing Student (String)
    student_id: Mapped[str] = mapped_column(
        ForeignKey("students.id", ondelete="CASCADE"), primary_key=True
    )

    # Foreign key referencing Cohort (UUIDv7)
    cohort_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("cohorts.id", ondelete="CASCADE"), primary_key=True
    )

    # Foreign key referencing Term (UUIDv7)
    term_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("terms.id", ondelete="CASCADE"), primary_key=True
    )

    # Relationships
    student: Mapped["Student"] = relationship("Student", backref="cohort_assignments")
    cohort: Mapped["Cohort"] = relationship("Cohort", backref="student_assignments")
    term: Mapped["Term"] = relationship("Term", backref="cohort_assignments")

    __table_args__ = (
        # A student can belong to at most one cohort in any given term
        UniqueConstraint("student_id", "term_id", name="uq_student_term_cohort"),
    )

    def __repr__(self) -> str:
        return (
            f"CohortAssignment(student_id='{self.student_id}', "
            f"cohort_id={self.cohort_id}, term_id={self.term_id})"
        )
