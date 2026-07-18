import os
import pytest
from sqlalchemy import create_engine
from sqlalchemy.orm import Session
from kairos.database import engine
from kairos.models import Base, Timeslot


def test_sqlite_schema_and_operations(tmp_path):
    """
    Verify SQLite schema creation and basic insert/query operations.
    Uses a temporary directory provided by pytest to isolate the test database file.
    """
    db_file = tmp_path / "test_kairos.db"
    test_engine = create_engine(f"sqlite:///{db_file}")

    # Verify table generation
    Base.metadata.create_all(bind=test_engine)

    # Verify write operation
    with Session(test_engine) as session:
        slot = Timeslot(day_of_week=0, slot_index=2)
        session.add(slot)
        session.commit()

        # Verify read operation
        queried = session.query(Timeslot).filter_by(day_of_week=0).first()
        assert queried is not None
        assert queried.slot_index == 2
