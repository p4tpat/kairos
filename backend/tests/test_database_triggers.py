import pytest
import uuid
from sqlalchemy import create_engine
from sqlalchemy.orm import Session
from sqlalchemy.exc import IntegrityError
from kairos.models import Base, Timeslot, Student, Instructor


def test_timeslot_uuid_id_and_uniqueness():
    # Setup clean in-memory database
    test_engine = create_engine("sqlite://")
    Base.metadata.create_all(bind=test_engine)

    with Session(test_engine) as session:
        # DB_001 check: Timeslot id is a UUID
        slot1 = Timeslot(day_of_week=0, slot_index=1)
        session.add(slot1)
        session.commit()

        # Retrieve and verify
        retrieved = (
            session.query(Timeslot).filter_by(day_of_week=0, slot_index=1).first()
        )
        assert retrieved is not None
        assert isinstance(retrieved.id, uuid.UUID)
        assert retrieved.day_of_week == 0
        assert retrieved.slot_index == 1

        # DB_003 check: Uniqueness of (day_of_week, slot_index)
        slot2 = Timeslot(day_of_week=0, slot_index=1)
        session.add(slot2)
        with pytest.raises(IntegrityError):
            session.commit()


def test_role_exclusivity_triggers():
    test_engine = create_engine("sqlite://")
    Base.metadata.create_all(bind=test_engine)

    with Session(test_engine) as session:
        # Create an instructor
        instructor = Instructor(
            first_name="Jane",
            last_name="Doe",
            email="jane.doe@example.com",
            max_units=12,
        )
        session.add(instructor)
        session.commit()

        # Try to create a student with the same email -> should fail check_student_role_exclusivity
        student = Student(
            id="STUDENT-01",
            first_name="Jane",
            last_name="Doe",
            email="jane.doe@example.com",
        )
        session.add(student)
        with pytest.raises(IntegrityError) as exc_info:
            session.commit()
        assert "This email is already registered to an instructor" in str(
            exc_info.value
        )

    with Session(test_engine) as session:
        # Create a student
        student = Student(
            id="STUDENT-02",
            first_name="John",
            last_name="Smith",
            email="john.smith@example.com",
        )
        session.add(student)
        session.commit()

        # Try to create an instructor with the same email -> should fail check_instructor_role_exclusivity
        instructor = Instructor(
            first_name="John",
            last_name="Smith",
            email="john.smith@example.com",
            max_units=12,
        )
        session.add(instructor)
        with pytest.raises(IntegrityError) as exc_info:
            session.commit()
        assert "This email is already registered to a student" in str(exc_info.value)


def test_timeslot_overlap_trigger():
    test_engine = create_engine("sqlite://")
    Base.metadata.create_all(bind=test_engine)

    with Session(test_engine) as session:
        # Insert a timeslot
        slot1 = Timeslot(day_of_week=1, slot_index=2)
        session.add(slot1)
        session.commit()

        # Insert another timeslot with same day_of_week and slot_index but different ID -> trigger check_timeslot_no_overlap
        slot2 = Timeslot(day_of_week=1, slot_index=2)
        session.add(slot2)
        with pytest.raises(IntegrityError) as exc_info:
            session.commit()
        assert "Timeslot overlaps with an existing slot" in str(exc_info.value)
