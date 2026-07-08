import uuid
from datetime import datetime
from sqlalchemy import String, ForeignKey, DateTime, Float, JSON, CheckConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship
from ..base import Base, UUIDv7Mixin


class TimetableSolverRun(Base, UUIDv7Mixin):
    """
    Tracks computational runs of the automatic timetabling solver.
    """

    __tablename__ = "timetable_solver_runs"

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

    __table_args__ = (
        CheckConstraint(
            "status IN ('pending', 'running', 'completed', 'failed')",
            name="chk_solver_run_status",
        ),
    )

    def __repr__(self) -> str:
        return f"TimetableSolverRun(id={self.id}, status='{self.status}')"
