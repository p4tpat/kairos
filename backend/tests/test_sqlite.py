"""
SQLite schema and operations test — migrated to shared conftest.py fixtures.
"""

import uuid
import pytest

from kairos.models import Timeslot


class TestSQLiteSchemaAndOperations:
    def test_sqlite_schema_and_operations(self, db_session):
        """Verify basic insert/query operations work with the test engine."""
        slot = Timeslot(
            day_of_week=4, slot_index=2, start_time="05:00 PM", end_time="08:00 PM"
        )
        db_session.add(slot)
        db_session.flush()

        queried = db_session.query(Timeslot).filter_by(day_of_week=4).first()
        assert queried is not None
        assert queried.slot_index == 2
        assert isinstance(queried.id, uuid.UUID)
