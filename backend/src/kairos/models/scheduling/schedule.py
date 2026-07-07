import uuid
from datetime import datetime
from sqlalchemy import (
    String,
    ForeignKey,
    DateTime,
    Boolean,
    Float,
    JSON,
    CheckConstraint,
    func,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship
from ..base import Base, UUIDv7Mixin


class GeneratedSchedule(Base, UUIDv7Mixin):
    """
    Represents a scheduling generation run result for a term.
    Tracks both solver metadata and active status.
    """

    __tablename__ = "generated_schedules"

    # Foreign key referencing Term (UUIDv7)
    term_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("terms.id", ondelete="CASCADE"), nullable=False
    )

    # Time when the schedule was created (timezone-aware)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )

    # Optional label for the schedule run (e.g., "Draft 1", "Final Release")
    label: Mapped[str | None] = mapped_column(String(64), default=None, nullable=True)

    # Denotes if this is the active schedule published for the term
    is_active: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)

    # Status of the scheduling task ('pending', 'running', 'completed', 'failed')
    status: Mapped[str] = mapped_column(String(16), default="pending", nullable=False)

    # Algorithm settings and parameters used for the run (JSON)
    parameters: Mapped[dict | None] = mapped_column(JSON, default=None, nullable=True)

    # Full output matrix or summary result of the run (JSON)
    result: Mapped[dict | None] = mapped_column(JSON, default=None, nullable=True)

    # Final system energy score achieved by the solver
    energy_score: Mapped[float | None] = mapped_column(
        Float, default=None, nullable=True
    )

    # Execution timestamps
    started_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), default=None, nullable=True
    )
    completed_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), default=None, nullable=True
    )

    # Relationships
    term: Mapped["Term"] = relationship("Term", backref="generated_schedules")

    __table_args__ = (
        CheckConstraint(
            "status IN ('pending', 'running', 'completed', 'failed')",
            name="chk_schedule_status",
        ),
    )

    def __repr__(self) -> str:
        return (
            f"GeneratedSchedule(id={self.id}, term_id={self.term_id}, status='{self.status}', "
            f"label='{self.label}', is_active={self.is_active})"
        )
