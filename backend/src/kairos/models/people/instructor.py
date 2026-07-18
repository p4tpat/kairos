import re
from enum import StrEnum
from sqlalchemy import String, Integer, CheckConstraint, Enum
from sqlalchemy.orm import Mapped, mapped_column, validates
from ..base import Base, UUIDv7Mixin, NameMixin


class EmploymentType(StrEnum):
    FULL_TIME = "full-time"
    PART_TIME = "part-time"


class Instructor(Base, UUIDv7Mixin, NameMixin):
    """
    Instructors who are assigned to teach subjects.
    """

    __tablename__ = "instructors"

    # Instructor email address
    email: Mapped[str | None] = mapped_column(
        String(128), unique=True, default=None, nullable=True
    )

    # Employment type: full-time or part-time
    employment_type: Mapped[EmploymentType] = mapped_column(
        Enum(EmploymentType, native_enum=False),
        default=EmploymentType.FULL_TIME,
        nullable=False,
    )

    # Maximum academic units the instructor can teach per term
    max_units: Mapped[int] = mapped_column(Integer, default=12, nullable=False)

    __table_args__ = (
        NameMixin.unique_constraint("uq_instructors_collective_name"),
        CheckConstraint("max_units > 0", name="chk_instructor_max_units"),
    )

    @validates("email")
    def validate_email(self, key: str, value: str | None) -> str | None:
        if value is None:
            return None
        email_regex = r"^[\w\.\-]+@([\w\-]+\.)+[\w\-]{2,4}$"
        if not re.match(email_regex, value):
            raise ValueError(f"Invalid email address: {value}")
        return value

    @validates("max_units")
    def validate_max_units(self, key: str, value: int) -> int:
        if value <= 0:
            raise ValueError(f"max_units must be greater than 0, got {value}")
        return value

    def __repr__(self) -> str:
        return (
            f"Instructor(id={self.id}, name='{self.full_name}', "
            f"type='{self.employment_type}', max_units={self.max_units})"
        )
