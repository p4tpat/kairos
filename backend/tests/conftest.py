"""
Shared pytest fixtures for Kairos backend integration tests.

Provides:
  - In-memory SQLite engine with DDL triggers
  - Function-scoped DB sessions with rollback isolation
  - FastAPI TestClient with get_db dependency override
  - Self-contained seed fixture (no CSV dependencies)
  - skipif marker for tests requiring the C++ scheduler_core extension
"""

import uuid
import pytest
from dataclasses import dataclass, field
from datetime import date
from typing import List

from sqlalchemy import create_engine, event
from sqlalchemy.orm import Session, sessionmaker

from kairos.models import (
    Base,
    Timeslot,
    Term,
    Modality,
    Room,
    Subject,
    Instructor,
    EmploymentType,
    Cohort,
    Student,
    CohortSubjectEnrollment,
    InstructorSubjectAssignment,
    CohortAssignment,
    Timetable,
    TimetableAssignment,
    TimetableSolverRun,
)
from kairos.models.people.user import User, UserRole
from kairos.models.triggers import register_triggers
from kairos.auth import hash_password

# ---------------------------------------------------------------------------
# C++ extension availability guard
# ---------------------------------------------------------------------------
try:
    import kairos.scheduler_core  # noqa: F401

    HAS_SOLVER = True
except ImportError:
    HAS_SOLVER = False

requires_solver = pytest.mark.skipif(
    not HAS_SOLVER,
    reason="Compiled C++ scheduler_core extension not available",
)


# ---------------------------------------------------------------------------
# Seed data container
# ---------------------------------------------------------------------------
@dataclass
class SeedData:
    """Container holding all UUIDs/IDs produced by the test seeder."""

    term_id: uuid.UUID = None
    timeslot_ids: List[uuid.UUID] = field(default_factory=list)
    modality_lecture_id: uuid.UUID = None
    modality_lab_id: uuid.UUID = None
    modality_gym_id: uuid.UUID = None
    room_ids: List[uuid.UUID] = field(default_factory=list)
    subject_ids: List[uuid.UUID] = field(default_factory=list)
    instructor_ids: List[uuid.UUID] = field(default_factory=list)
    cohort_ids: List[uuid.UUID] = field(default_factory=list)
    student_ids: List[str] = field(default_factory=list)
    admin_user_id: uuid.UUID = None
    enrollment_ids: List[uuid.UUID] = field(default_factory=list)

    # Convenience lookups populated after seeding
    rooms_by_code: dict = field(default_factory=dict)
    subjects_by_code: dict = field(default_factory=dict)
    instructors_by_name: dict = field(default_factory=dict)
    cohorts_by_code: dict = field(default_factory=dict)
    timeslots_by_day_slot: dict = field(default_factory=dict)


# ---------------------------------------------------------------------------
# Engine & Session fixtures
# ---------------------------------------------------------------------------
@pytest.fixture(scope="session")
def test_engine():
    """
    Session-scoped in-memory SQLite engine.
    Registers DDL triggers before table creation.
    """
    # Register triggers so they fire on after_create
    register_triggers()

    eng = create_engine(
        "sqlite:///:memory:",
        connect_args={"check_same_thread": False},
    )
    Base.metadata.create_all(bind=eng)
    yield eng
    Base.metadata.drop_all(bind=eng)
    eng.dispose()


@pytest.fixture()
def db_session(test_engine):
    """
    Function-scoped session that rolls back after each test for isolation.
    Uses a SAVEPOINT so nested transactions work correctly.
    """
    connection = test_engine.connect()
    transaction = connection.begin()
    session = Session(bind=connection)

    # Start a SAVEPOINT so the test can call session.commit() internally
    nested = connection.begin_nested()

    @event.listens_for(session, "after_transaction_end")
    def restart_savepoint(sess, trans):
        nonlocal nested
        if trans.nested and not trans._parent.nested:
            nested = connection.begin_nested()

    yield session

    session.close()
    transaction.rollback()
    connection.close()


@pytest.fixture()
def client(db_session):
    """
    FastAPI TestClient with get_db overridden to use the test session and an
    authenticated admin user override for non-auth integration suites.
    """
    from fastapi.testclient import TestClient
    from kairos.main import app
    from kairos.database import get_db
    from kairos.auth_router import require_authenticated_user, require_admin_user

    test_admin = User(
        id=uuid.uuid4(),
        email="admin@kairos.edu",
        password_hash="test",
        full_name="Test Administrator",
        role=UserRole.ADMIN,
        is_active=True,
        is_verified=True,
    )

    def _override_get_db():
        yield db_session

    app.dependency_overrides[get_db] = _override_get_db
    app.dependency_overrides[require_authenticated_user] = lambda: test_admin
    app.dependency_overrides[require_admin_user] = lambda: test_admin
    with TestClient(app) as c:
        yield c
    app.dependency_overrides.clear()


@pytest.fixture()
def unauth_client(db_session):
    """
    FastAPI TestClient with ONLY get_db overridden, preserving real JWT & RBAC guards.
    """
    from fastapi.testclient import TestClient
    from kairos.main import app
    from kairos.database import get_db

    def _override_get_db():
        yield db_session

    app.dependency_overrides[get_db] = _override_get_db
    with TestClient(app) as c:
        yield c
    app.dependency_overrides.clear()


# ---------------------------------------------------------------------------
# Self-contained seed function
# ---------------------------------------------------------------------------
def _seed_database(session: Session) -> SeedData:
    """
    Lightweight, inline seed function.
    Creates a minimal but realistic dataset for integration testing.
    No external file dependencies (no CSV).
    """
    data = SeedData()
    pwd_hash = hash_password("12345678")

    # 1. Admin user
    admin = User(
        email="admin@kairos.edu",
        password_hash=pwd_hash,
        full_name="System Administrator",
        role=UserRole.ADMIN,
        is_active=True,
        is_verified=True,
    )
    session.add(admin)
    session.flush()
    data.admin_user_id = admin.id

    # 2. Term
    term = Term(
        name="2026-Fall",
        start_date=date(2026, 8, 15),
        end_date=date(2026, 12, 15),
    )
    session.add(term)
    session.flush()
    data.term_id = term.id

    slot_times = {
        0: ("08:00 AM", "11:00 AM"),
        1: ("01:00 PM", "04:00 PM"),
        2: ("05:00 PM", "08:00 PM"),
    }
    for day in range(5):
        for slot_idx in range(3):
            st, et = slot_times.get(slot_idx, ("08:00 AM", "11:00 AM"))
            ts = Timeslot(
                day_of_week=day, slot_index=slot_idx, start_time=st, end_time=et
            )
            session.add(ts)
            session.flush()
            data.timeslot_ids.append(ts.id)
            data.timeslots_by_day_slot[(day, slot_idx)] = ts.id

    # 4. Modalities
    mod_lecture = Modality(label="Lecture")
    mod_lab = Modality(label="Laboratory")
    mod_gym = Modality(label="Gym")
    session.add_all([mod_lecture, mod_lab, mod_gym])
    session.flush()
    data.modality_lecture_id = mod_lecture.id
    data.modality_lab_id = mod_lab.id
    data.modality_gym_id = mod_gym.id

    # 5. Rooms (3 Lecture, 1 Lab, 1 Gym)
    rooms_spec = [
        ("R101", mod_lecture.id),
        ("R102", mod_lecture.id),
        ("R103", mod_lecture.id),
        ("LAB1", mod_lab.id),
        ("GYM1", mod_gym.id),
    ]
    for code, mod_id in rooms_spec:
        room = Room(code=code, modality_id=mod_id)
        session.add(room)
        session.flush()
        data.room_ids.append(room.id)
        data.rooms_by_code[code] = room.id

    # 6. Subjects (2 Lecture, 1 Lab, 1 Gym)
    subjects_spec = [
        ("CS101", "Intro to CS", 3, mod_lecture.id),
        ("MATH201", "Calculus I", 3, mod_lecture.id),
        ("CS101L", "CS Lab", 1, mod_lab.id),
        ("PE101", "Physical Education", 2, mod_gym.id),
    ]
    for code, desc, units, mod_id in subjects_spec:
        subj = Subject(code=code, description=desc, units=units, modality_id=mod_id)
        session.add(subj)
        session.flush()
        data.subject_ids.append(subj.id)
        data.subjects_by_code[code] = subj.id

    # 7. Instructors (3 instructors)
    instructors_spec = [
        ("Jane", "Smith", "jane.smith@kairos.edu"),
        ("John", "Doe", "john.doe@kairos.edu"),
        ("Alice", "Brown", "alice.brown@kairos.edu"),
    ]
    for first, last, email in instructors_spec:
        inst = Instructor(
            first_name=first,
            last_name=last,
            email=email,
            employment_type=EmploymentType.FULL_TIME,
            max_units=18,
        )
        session.add(inst)
        session.flush()
        data.instructor_ids.append(inst.id)
        data.instructors_by_name[f"{first} {last}"] = inst.id

        # Also create a User account
        inst_user = User(
            email=email,
            password_hash=pwd_hash,
            full_name=f"{first} {last}",
            role=UserRole.INSTRUCTOR,
            is_active=True,
            is_verified=True,
        )
        session.add(inst_user)

    session.flush()

    # 8. Instructor-Subject Qualifications
    # Jane teaches CS101, CS101L; John teaches MATH201, PE101; Alice teaches CS101, MATH201
    qualifications = [
        (data.instructor_ids[0], data.subjects_by_code["CS101"]),
        (data.instructor_ids[0], data.subjects_by_code["CS101L"]),
        (data.instructor_ids[1], data.subjects_by_code["MATH201"]),
        (data.instructor_ids[1], data.subjects_by_code["PE101"]),
        (data.instructor_ids[2], data.subjects_by_code["CS101"]),
        (data.instructor_ids[2], data.subjects_by_code["MATH201"]),
    ]
    for inst_id, subj_id in qualifications:
        session.add(
            InstructorSubjectAssignment(instructor_id=inst_id, subject_id=subj_id)
        )
    session.flush()

    # 9. Cohorts (4 sections)
    cohort_codes = ["BSCS-1A", "BSCS-1B", "BSCS-2A", "BSCS-2B"]
    for code in cohort_codes:
        coh = Cohort(code=code)
        session.add(coh)
        session.flush()
        data.cohort_ids.append(coh.id)
        data.cohorts_by_code[code] = coh.id

    # 10. Students (8 students, 2 per cohort)
    for i in range(8):
        sid = f"2026-{1000 + i}"
        stud_email = f"student{i}@student.kairos.edu"
        student = Student(
            id=sid,
            first_name=f"Student{i}",
            last_name=f"Test{i}",
            email=stud_email,
        )
        session.add(student)
        data.student_ids.append(sid)

        stud_user = User(
            email=stud_email,
            password_hash=pwd_hash,
            full_name=f"Student{i} Test{i}",
            role=UserRole.STUDENT,
            is_active=True,
            is_verified=True,
            must_change_password=False,
        )
        session.add(stud_user)

        ca = CohortAssignment(
            student_id=sid,
            cohort_id=data.cohort_ids[i % len(data.cohort_ids)],
            term_id=term.id,
        )
        session.add(ca)
    session.flush()

    # 11. Cohort-Subject Enrollments
    # BSCS-1A & 1B: CS101, CS101L, PE101
    # BSCS-2A & 2B: MATH201, PE101
    curriculum = {
        "BSCS-1A": ["CS101", "CS101L", "PE101"],
        "BSCS-1B": ["CS101", "CS101L", "PE101"],
        "BSCS-2A": ["MATH201", "PE101"],
        "BSCS-2B": ["MATH201", "PE101"],
    }
    for cohort_code, subj_codes in curriculum.items():
        for scode in subj_codes:
            enr = CohortSubjectEnrollment(
                cohort_id=data.cohorts_by_code[cohort_code],
                subject_id=data.subjects_by_code[scode],
                term_id=term.id,
            )
            session.add(enr)
            session.flush()

    session.commit()
    return data


@pytest.fixture()
def seeded_db(db_session) -> SeedData:
    """
    Function-scoped fixture that seeds the in-memory DB with test data.
    Returns a SeedData dataclass with all created UUIDs.
    """
    return _seed_database(db_session)
