from datetime import time
from sqlalchemy import Integer, Time, CheckConstraint
from sqlalchemy.orm import Mapped, mapped_column, validates
from .base import Base, UUIDv7Mixin


class Timeslot(Base, UUIDv7Mixin):
    """
    Discrete time windows in the weekly scheduling grid.
    Maps to the formal set T = {0, 1, ..., T_N-1}.
    """

    __tablename__ = "timeslots"

    # 0 = Monday, ..., 6 = Sunday (or 0 = Monday, ..., 4 = Friday based on formal model)
    day_of_week: Mapped[int] = mapped_column(Integer, nullable=False)

    # Start and end times of the slot
    start_time: Mapped[time] = mapped_column(Time, nullable=False)
    end_time: Mapped[time] = mapped_column(Time, nullable=False)

    __table_args__ = (
        CheckConstraint("day_of_week BETWEEN 0 AND 6", name="chk_timeslot_day_range"),
        CheckConstraint("end_time > start_time", name="chk_timeslot_duration"),
    )

    @validates("day_of_week")
    def validate_day_range(self, key: str, value: int) -> int:
        if not (0 <= value <= 6):
            raise ValueError(f"day_of_week must be between 0 and 6, got {value}")
        return value

    @validates("end_time")
    def validate_times(self, key: str, value: time) -> time:
        if self.start_time and value <= self.start_time:
            raise ValueError(f"end_time must be after start_time ({self.start_time})")
        return value

    def __repr__(self) -> str:
        return (
            f"Timeslot(id={self.id}, day={self.day_of_week}, "
            f"time={self.start_time.strftime('%H:%M')}-{self.end_time.strftime('%H:%M')})"
        )
