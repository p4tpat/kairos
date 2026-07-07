import uuid
from sqlalchemy import ForeignKey, Boolean, String
from sqlalchemy.orm import Mapped, mapped_column, relationship
from ..base import Base


class StudentSubjectAdjustment(Base):
    """
    Consolidated table tracking irregular student curriculum adjustments (adds and drops)
    for a specific academic term.
    """

    __tablename__ = "student_subject_adjustments"

    # Foreign key referencing Student (String)
    student_id: Mapped[str] = mapped_column(
        ForeignKey("students.id", ondelete="CASCADE"), primary_key=True
    )

    # Foreign key referencing Subject (UUIDv7)
    subject_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("subjects.id", ondelete="CASCADE"), primary_key=True
    )

    # Foreign key referencing Term (UUIDv7)
    term_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("terms.id", ondelete="CASCADE"), primary_key=True
    )

    # True if the subject is an addition, False if it is a drop
    is_addition: Mapped[bool] = mapped_column(Boolean, nullable=False)

    # Optional reason for the adjustment (e.g. "Failed prerequisite", "Transfer credit")
    reason: Mapped[str | None] = mapped_column(String(256), default=None, nullable=True)

    # Relationships
    student: Mapped["Student"] = relationship("Student", backref="subject_adjustments")
    subject: Mapped["Subject"] = relationship("Subject", backref="student_adjustments")
    term: Mapped["Term"] = relationship("Term", backref="student_adjustments")

    def __repr__(self) -> str:
        action = "ADD" if self.is_addition else "DROP"
        reason_str = f", reason='{self.reason}'" if self.reason else ""
        return (
            f"StudentSubjectAdjustment(student_id='{self.student_id}', "
            f"subject_id={self.subject_id}, term_id={self.term_id}, action={action}{reason_str})"
        )
