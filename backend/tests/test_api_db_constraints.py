"""
Integration tests for Database Constraint Enforcement.

Tests that SQLAlchemy UniqueConstraints and cascade deletes
are properly enforced at the database level.
"""

import uuid
import pytest
from sqlalchemy.exc import IntegrityError

from kairos.models import (
    Timetable,
    TimetableAssignment,
)


class TestRoomTimeslotUniqueness:
    def test_room_timeslot_uniqueness(self, db_session, seeded_db):
        """
        Insert two assignments to the same timetable + room + timeslot.
        Expect IntegrityError from uq_timetable_assign_room_timeslot.
        """
        seed = seeded_db
        tt = Timetable(term_id=seed.term_id, is_active=False)
        db_session.add(tt)
        db_session.flush()

        ts_id = seed.timeslots_by_day_slot[(0, 0)]
        room_id = seed.rooms_by_code["R101"]

        asg1 = TimetableAssignment(
            timetable_id=tt.id,
            cohort_id=seed.cohorts_by_code["BSCS-1A"],
            subject_id=seed.subjects_by_code["CS101"],
            timeslot_id=ts_id,
            room_id=room_id,
            instructor_id=seed.instructor_ids[0],
            is_pinned=False,
        )
        db_session.add(asg1)
        db_session.flush()

        asg2 = TimetableAssignment(
            timetable_id=tt.id,
            cohort_id=seed.cohorts_by_code["BSCS-2A"],
            subject_id=seed.subjects_by_code["MATH201"],
            timeslot_id=ts_id,
            room_id=room_id,  # Same room + timeslot
            instructor_id=seed.instructor_ids[1],
            is_pinned=False,
        )
        db_session.add(asg2)

        with pytest.raises(IntegrityError):
            db_session.flush()
        db_session.rollback()


class TestInstructorTimeslotUniqueness:
    def test_instructor_timeslot_uniqueness(self, db_session, seeded_db):
        """
        Same instructor + timeslot in same timetable → IntegrityError.
        """
        seed = seeded_db
        tt = Timetable(term_id=seed.term_id, is_active=False)
        db_session.add(tt)
        db_session.flush()

        ts_id = seed.timeslots_by_day_slot[(0, 0)]
        inst_id = seed.instructor_ids[0]

        asg1 = TimetableAssignment(
            timetable_id=tt.id,
            cohort_id=seed.cohorts_by_code["BSCS-1A"],
            subject_id=seed.subjects_by_code["CS101"],
            timeslot_id=ts_id,
            room_id=seed.rooms_by_code["R101"],
            instructor_id=inst_id,
            is_pinned=False,
        )
        db_session.add(asg1)
        db_session.flush()

        asg2 = TimetableAssignment(
            timetable_id=tt.id,
            cohort_id=seed.cohorts_by_code["BSCS-1B"],
            subject_id=seed.subjects_by_code["CS101"],
            timeslot_id=ts_id,
            room_id=seed.rooms_by_code["R102"],
            instructor_id=inst_id,  # Same instructor + timeslot
            is_pinned=False,
        )
        db_session.add(asg2)

        with pytest.raises(IntegrityError):
            db_session.flush()
        db_session.rollback()


class TestCohortTimeslotUniqueness:
    def test_cohort_timeslot_uniqueness(self, db_session, seeded_db):
        """
        Same cohort + timeslot in same timetable → IntegrityError.
        """
        seed = seeded_db
        tt = Timetable(term_id=seed.term_id, is_active=False)
        db_session.add(tt)
        db_session.flush()

        ts_id = seed.timeslots_by_day_slot[(0, 0)]
        cohort_id = seed.cohorts_by_code["BSCS-1A"]

        asg1 = TimetableAssignment(
            timetable_id=tt.id,
            cohort_id=cohort_id,
            subject_id=seed.subjects_by_code["CS101"],
            timeslot_id=ts_id,
            room_id=seed.rooms_by_code["R101"],
            instructor_id=seed.instructor_ids[0],
            is_pinned=False,
        )
        db_session.add(asg1)
        db_session.flush()

        asg2 = TimetableAssignment(
            timetable_id=tt.id,
            cohort_id=cohort_id,  # Same cohort + timeslot
            subject_id=seed.subjects_by_code["CS101L"],
            timeslot_id=ts_id,
            room_id=seed.rooms_by_code["LAB1"],
            instructor_id=seed.instructor_ids[0],
            is_pinned=False,
        )
        db_session.add(asg2)

        with pytest.raises(IntegrityError):
            db_session.flush()
        db_session.rollback()


class TestCohortSubjectUniqueness:
    def test_cohort_subject_uniqueness(self, db_session, seeded_db):
        """
        Same cohort + subject in same timetable → IntegrityError.
        """
        seed = seeded_db
        tt = Timetable(term_id=seed.term_id, is_active=False)
        db_session.add(tt)
        db_session.flush()

        cohort_id = seed.cohorts_by_code["BSCS-1A"]
        subject_id = seed.subjects_by_code["CS101"]

        asg1 = TimetableAssignment(
            timetable_id=tt.id,
            cohort_id=cohort_id,
            subject_id=subject_id,
            timeslot_id=seed.timeslots_by_day_slot[(0, 0)],
            room_id=seed.rooms_by_code["R101"],
            instructor_id=seed.instructor_ids[0],
            is_pinned=False,
        )
        db_session.add(asg1)
        db_session.flush()

        asg2 = TimetableAssignment(
            timetable_id=tt.id,
            cohort_id=cohort_id,
            subject_id=subject_id,  # Same cohort + subject
            timeslot_id=seed.timeslots_by_day_slot[(0, 1)],
            room_id=seed.rooms_by_code["R102"],
            instructor_id=seed.instructor_ids[2],
            is_pinned=False,
        )
        db_session.add(asg2)

        with pytest.raises(IntegrityError):
            db_session.flush()
        db_session.rollback()


class TestActiveTimetableUniqueness:
    def test_active_timetable_uniqueness_per_term(self, db_session, seeded_db):
        """
        Two active timetables for the same term → partial unique index fires.
        """
        seed = seeded_db

        tt1 = Timetable(term_id=seed.term_id, is_active=True)
        db_session.add(tt1)
        db_session.flush()

        tt2 = Timetable(term_id=seed.term_id, is_active=True)
        db_session.add(tt2)

        with pytest.raises(IntegrityError):
            db_session.flush()
        db_session.rollback()


class TestCascadeDelete:
    def test_cascade_delete_timetable_removes_assignments(self, db_session, seeded_db):
        """
        Delete a timetable → all its assignments should be cascade-deleted.
        """
        seed = seeded_db

        tt = Timetable(term_id=seed.term_id, is_active=False)
        db_session.add(tt)
        db_session.flush()

        # Add 3 assignments
        for i, (cohort_code, subj_code) in enumerate(
            [("BSCS-1A", "CS101"), ("BSCS-1B", "CS101"), ("BSCS-2A", "MATH201")]
        ):
            asg = TimetableAssignment(
                timetable_id=tt.id,
                cohort_id=seed.cohorts_by_code[cohort_code],
                subject_id=seed.subjects_by_code[subj_code],
                timeslot_id=seed.timeslots_by_day_slot[(i, 0)],
                room_id=seed.room_ids[i],
                instructor_id=seed.instructor_ids[i % len(seed.instructor_ids)],
                is_pinned=False,
            )
            db_session.add(asg)
        db_session.flush()

        tt_id = tt.id

        # Verify assignments exist
        count_before = (
            db_session.query(TimetableAssignment).filter_by(timetable_id=tt_id).count()
        )
        assert count_before == 3

        # Delete timetable
        db_session.delete(tt)
        db_session.flush()

        # Verify assignments are cascade-deleted
        count_after = (
            db_session.query(TimetableAssignment).filter_by(timetable_id=tt_id).count()
        )
        assert count_after == 0
