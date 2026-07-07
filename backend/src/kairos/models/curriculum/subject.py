import uuid
from sqlalchemy import String, Integer, ForeignKey, CheckConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship, validates
from ..base import Base, UUIDv7Mixin


class Subject(Base, UUIDv7Mixin):
    """
    Academic courses.
    """

    __tablename__ = "subjects"

    # Unique subject code (e.g., "CS101", "MATH201")
    code: Mapped[str] = mapped_column(String(16), unique=True, nullable=False)

    # Detailed name/description of the course
    description: Mapped[str] = mapped_column(String(128), nullable=False)

    # Academic credit units
    units: Mapped[int] = mapped_column(Integer, default=3, nullable=False)

    # Foreign key referencing Modality (UUIDv7)
    modality_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("modalities.id", ondelete="RESTRICT"), nullable=False
    )

    # Relationships
    modality: Mapped["Modality"] = relationship("Modality", backref="subjects")

    __table_args__ = (CheckConstraint("units > 0", name="chk_subject_units"),)

    @validates("units")
    def validate_units(self, key: str, value: int) -> int:
        if value <= 0:
            raise ValueError(f"units must be greater than 0, got {value}")
        return value

    def __repr__(self) -> str:
        return (
            f"Subject(id={self.id}, code='{self.code}', description='{self.description}', "
            f"units={self.units}, modality_id={self.modality_id})"
        )
