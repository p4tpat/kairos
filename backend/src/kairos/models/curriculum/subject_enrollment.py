import uuid
from sqlalchemy import ForeignKey
from sqlalchemy.orm import Mapped, mapped_column, relationship
from ..base import Base


class CohortSubjectEnrollment(Base):
    """
    Junction table mapping the base subjects/curriculum assigned to each cohort for the active run.
    """

    __tablename__ = "cohort_subject_enrollments"

    # Foreign key referencing Cohort (UUIDv7)
    cohort_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("cohorts.id", ondelete="CASCADE"), primary_key=True
    )

    # Foreign key referencing Subject (UUIDv7)
    subject_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("subjects.id", ondelete="CASCADE"), primary_key=True
    )

    # Foreign key referencing Term (UUIDv7)
    term_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("terms.id", ondelete="CASCADE"), primary_key=True
    )

    # Relationships
    cohort: Mapped["Cohort"] = relationship("Cohort", backref="subject_enrollments")
    subject: Mapped["Subject"] = relationship("Subject", backref="cohort_enrollments")
    term: Mapped["Term"] = relationship("Term", backref="cohort_enrollments")

    def __repr__(self) -> str:
        return (
            f"CohortSubjectEnrollment(cohort_id={self.cohort_id}, "
            f"subject_id={self.subject_id}, term_id={self.term_id})"
        )
