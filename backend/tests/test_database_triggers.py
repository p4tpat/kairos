"""
Database trigger tests — migrated to use shared conftest.py fixtures.

Tests:
  - Timeslot UUID ID and uniqueness
  - Student/Instructor role exclusivity triggers
  - Timeslot overlap trigger
"""

import uuid
import pytest
from sqlalchemy.exc import IntegrityError

from kairos.models import Timeslot, Student, Instructor


class TestTimeslotUUIDAndUniqueness:
    def test_timeslot_uuid_id_and_uniqueness(self, db_session):
        """Verify Timeslot IDs are UUIDs and uniqueness is enforced."""
        slot1 = Timeslot(
            day_of_week=0, slot_index=1, start_time="01:00 PM", end_time="04:00 PM"
        )
        db_session.add(slot1)
        db_session.flush()

        retrieved = (
            db_session.query(Timeslot).filter_by(day_of_week=0, slot_index=1).first()
        )
        assert retrieved is not None
        assert isinstance(retrieved.id, uuid.UUID)
        assert retrieved.day_of_week == 0
        assert retrieved.slot_index == 1

        # Duplicate should raise
        slot2 = Timeslot(
            day_of_week=0, slot_index=1, start_time="01:00 PM", end_time="04:00 PM"
        )
        db_session.add(slot2)
        with pytest.raises(IntegrityError):
            db_session.flush()
        db_session.rollback()


class TestRoleExclusivityTriggers:
    def test_instructor_then_student_same_email_blocked(self, db_session):
        """Creating a student with an instructor's email should fail."""
        instructor = Instructor(
            first_name="Jane",
            last_name="Doe",
            email="jane.doe@trigger.test",
            max_units=12,
        )
        db_session.add(instructor)
        db_session.flush()

        student = Student(
            id="STUDENT-TRIGGER-01",
            first_name="Jane",
            last_name="Doe",
            email="jane.doe@trigger.test",
        )
        db_session.add(student)
        with pytest.raises(IntegrityError) as exc_info:
            db_session.flush()
        assert "already registered to an instructor" in str(exc_info.value)
        db_session.rollback()

    def test_student_then_instructor_same_email_blocked(self, db_session):
        """Creating an instructor with a student's email should fail."""
        student = Student(
            id="STUDENT-TRIGGER-02",
            first_name="John",
            last_name="Smith",
            email="john.smith@trigger.test",
        )
        db_session.add(student)
        db_session.flush()

        instructor = Instructor(
            first_name="John",
            last_name="Smith",
            email="john.smith@trigger.test",
            max_units=12,
        )
        db_session.add(instructor)
        with pytest.raises(IntegrityError) as exc_info:
            db_session.flush()
        assert "already registered to a student" in str(exc_info.value)
        db_session.rollback()


class TestTimeslotOverlapTrigger:
    def test_timeslot_overlap_trigger(self, db_session):
        """Overlapping timeslot (same day + slot_index) should trigger error."""
        slot1 = Timeslot(
            day_of_week=3, slot_index=2, start_time="05:00 PM", end_time="08:00 PM"
        )
        db_session.add(slot1)
        db_session.flush()

        slot2 = Timeslot(
            day_of_week=3, slot_index=2, start_time="05:00 PM", end_time="08:00 PM"
        )
        db_session.add(slot2)
        with pytest.raises(IntegrityError) as exc_info:
            db_session.flush()
        assert "Timeslot overlaps" in str(exc_info.value)
        db_session.rollback()
