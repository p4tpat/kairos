import re
from sqlalchemy import String
from sqlalchemy.orm import Mapped, mapped_column, validates
from ..base import Base, NameMixin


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
        if value is None:
            return None
        email_regex = r"^[\w\.\-]+@([\w\-]+\.)+[\w\-]{2,4}$"
        if not re.match(email_regex, value):
            raise ValueError(f"Invalid email address: {value}")
        return value

    def __repr__(self) -> str:
        return f"Student(id='{self.id}', name='{self.full_name}', email='{self.email}')"
