import uuid
from sqlalchemy import ForeignKey
from sqlalchemy.orm import Mapped, mapped_column, relationship, backref
from ..base import Base


class InstructorSubjectAssignment(Base):
    """
    Junction table mapping which subjects each instructor is qualified to teach.
    """

    __tablename__ = "instructor_subject_assignments"

    # Foreign key referencing Instructor (UUIDv7)
    instructor_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("instructors.id", ondelete="CASCADE"), primary_key=True
    )

    # Foreign key referencing Subject (UUIDv7)
    subject_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("subjects.id", ondelete="CASCADE"), primary_key=True
    )

    # Relationships
    instructor: Mapped["Instructor"] = relationship(
        "Instructor",
        backref=backref("subject_assignments", cascade="all, delete-orphan"),
    )
    subject: Mapped["Subject"] = relationship(
        "Subject",
        backref=backref("instructor_assignments", cascade="all, delete-orphan"),
    )

    def __repr__(self) -> str:
        return f"InstructorSubjectAssignment(instructor_id={self.instructor_id}, subject_id={self.subject_id})"
