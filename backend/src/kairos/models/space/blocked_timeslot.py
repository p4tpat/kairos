import uuid
from sqlalchemy import ForeignKey
from sqlalchemy.orm import Mapped, mapped_column, relationship, backref
from ..base import Base


class RoomBlockedTimeslot(Base):
    """
    Blacklist junction mapping which timeslots a room is unavailable/blocked in for a specific term.
    """

    __tablename__ = "room_blocked_timeslots"

    # Foreign key referencing Room (UUIDv7)
    room_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("rooms.id", ondelete="CASCADE"), primary_key=True
    )

    # Foreign key referencing Timeslot (UUIDv7)
    timeslot_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("timeslots.id", ondelete="CASCADE"), primary_key=True
    )

    # Foreign key referencing Term (UUIDv7)
    term_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("terms.id", ondelete="CASCADE"), primary_key=True
    )

    # Relationships
    room: Mapped["Room"] = relationship(
        "Room", backref=backref("blocked_timeslots", cascade="all, delete-orphan")
    )
    timeslot: Mapped["Timeslot"] = relationship("Timeslot")
    term: Mapped["Term"] = relationship("Term", backref="room_blocked_timeslots")

    def __repr__(self) -> str:
        return (
            f"RoomBlockedTimeslot(room_id={self.room_id}, "
            f"timeslot_id={self.timeslot_id}, term_id={self.term_id})"
        )
