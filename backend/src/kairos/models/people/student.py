from sqlalchemy import String
from sqlalchemy.orm import Mapped, mapped_column, validates
from ..base import Base, NameMixin, normalize_and_validate_email


class Student(Base, NameMixin):
    """
    Archival registry of individual students.
    """

    __tablename__ = "students"

    # Institution-provided student ID (e.g., "2023-00142")
    id: Mapped[str] = mapped_column(String(16), primary_key=True)

    # Student email address
    email: Mapped[str | None] = mapped_column(
        String(128), unique=True, default=None, nullable=True
    )

    __table_args__ = (NameMixin.unique_constraint("uq_students_collective_name"),)

    @validates("email")
    def validate_email(self, key: str, value: str | None) -> str | None:
        return normalize_and_validate_email(value, allow_none=True)

    def __repr__(self) -> str:
        return f"Student(id='{self.id}', name='{self.full_name}', email='{self.email}')"
