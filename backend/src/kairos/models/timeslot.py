from sqlalchemy import Integer, String, CheckConstraint, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, validates
from .base import Base, UUIDv7Mixin, TimestampMixin


class Timeslot(Base, UUIDv7Mixin, TimestampMixin):
    """
    Discrete time windows in the weekly scheduling grid.
    Maps to the formal set T = {0, 1, ..., T_N-1}.
    """

    __tablename__ = "timeslots"

    # 0 = Monday, ..., 6 = Sunday (or 0 = Monday, ..., 4 = Friday based on formal model)
    day_of_week: Mapped[int] = mapped_column(Integer, nullable=False)

    # The computed ordinal slot index of the day (0, 1, 2...)
    slot_index: Mapped[int] = mapped_column(Integer, default=0, nullable=False)

    # Optional custom time range boundaries (e.g. "08:00 AM", "11:00 AM")
    start_time: Mapped[str | None] = mapped_column(String(20), nullable=True)
    end_time: Mapped[str | None] = mapped_column(String(20), nullable=True)

    __table_args__ = (
        CheckConstraint("day_of_week BETWEEN 0 AND 6", name="chk_timeslot_day_range"),
        CheckConstraint("slot_index >= 0", name="chk_timeslot_slot_index_range"),
        UniqueConstraint("day_of_week", "slot_index", name="uq_timeslot_day_index"),
    )

    @validates("day_of_week")
    def validate_day_range(self, key: str, value: int) -> int:
        if not (0 <= value <= 6):
            raise ValueError(f"day_of_week must be between 0 and 6, got {value}")
        return value

    @validates("slot_index")
    def validate_slot_index(self, key: str, value: int) -> int:
        if value < 0:
            raise ValueError(f"slot_index must be non-negative, got {value}")
        return value

    def __repr__(self) -> str:
        return (
            f"Timeslot(id={self.id}, day={self.day_of_week}, index={self.slot_index})"
        )
