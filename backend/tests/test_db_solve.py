import time
import pytest
import uuid
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session
from kairos.main import app
from kairos.models import (
    Base,
    Modality,
    Room,
    Subject,
    Instructor,
    Term,
    Cohort,
    Timeslot,
    CohortSubjectEnrollment,
    InstructorSubjectAssignment,
    TimetableSolverRun,
    Timetable,
    TimetableAssignment,
)
from kairos.database import engine


@pytest.fixture(autouse=True)
def clean_db():
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)
    yield


def test_db_orchestrated_solving_lifecycle():
    client = TestClient(app)

    # 1. Seed database with required scheduling entities
    with Session(engine) as session:
        # Modality
        mod = Modality(label="Lecture")
        session.add(mod)
        session.flush()

        # Term
        from datetime import date

        term = Term(
            name="2026-Fall",
            start_date=date.fromisoformat("2026-09-01"),
            end_date=date.fromisoformat("2026-12-15"),
        )
        session.add(term)
        session.flush()

        # Timeslots
        ts1 = Timeslot(day_of_week=0, slot_index=0)
        ts2 = Timeslot(day_of_week=0, slot_index=1)
        session.add_all([ts1, ts2])
        session.flush()

        # Room
        room = Room(code="R101", modality_id=mod.id)
        session.add(room)
        session.flush()

        # Subject
        subj = Subject(
            code="CS101", description="Intro to CS", units=3, modality_id=mod.id
        )
        session.add(subj)
        session.flush()

        # Instructor
        from kairos.models import EmploymentType

        inst = Instructor(
            first_name="Jane",
            last_name="Smith",
            employment_type=EmploymentType.FULL_TIME,
            max_units=12,
            email="jane.smith@example.com",
        )
        session.add(inst)
        session.flush()

        # Assign Instructor to teach Subject
        assign = InstructorSubjectAssignment(instructor_id=inst.id, subject_id=subj.id)
        session.add(assign)

        # Cohort (Section)
        coh = Cohort(code="CS-2B")
        session.add(coh)
        session.flush()

        # Enrollment
        enroll = CohortSubjectEnrollment(
            cohort_id=coh.id, subject_id=subj.id, term_id=term.id
        )
        session.add(enroll)

        session.commit()

        # Store IDs for validation
        term_id = str(term.id)
        inst_id = str(inst.id)
        room_id = str(room.id)
        cohort_id = str(coh.id)
        subject_id = str(subj.id)

    # 2. Initialize Solver using term_id
    payload = {
        "term_id": term_id,
        "config": {
            "population_size": 10,
            "max_generations": 50,
            "crossover_probability": 0.5,
            "mutation_rate": 0.05,
        },
    }

    create_response = client.post("/api/solvers", json=payload)
    assert create_response.status_code == 201
    data = create_response.json()
    assert "solver_id" in data
    solver_id = data["solver_id"]
    assert data["status"] == "ready"

    # Verify that a TimetableSolverRun record is pending in DB
    with Session(engine) as session:
        runs = session.query(TimetableSolverRun).all()
        assert len(runs) == 1
        assert runs[0].status == "pending"
        assert runs[0].parameters["population_size"] == 10
        run_id = runs[0].id

    # 3. Start Solver
    start_response = client.post(f"/api/solvers/{solver_id}/start")
    assert start_response.status_code == 200
    assert start_response.json()["status"] == "running"

    # Verify SolverRun status is running
    with Session(engine) as session:
        run = session.get(TimetableSolverRun, run_id)
        assert run.status == "running"
        assert run.started_at is not None

    # 4. Poll until completed
    max_poll_seconds = 5
    poll_interval = 0.1
    completed = False

    for _ in range(int(max_poll_seconds / poll_interval)):
        progress_res = client.get(f"/api/solvers/{solver_id}/progress")
        assert progress_res.status_code == 200
        progress = progress_res.json()
        if progress["status"] in ["completed", "failed"]:
            completed = True
            break
        time.sleep(poll_interval)

    assert completed
    assert progress["status"] == "completed"

    # 5. Verify database persistence
    with Session(engine) as session:
        # Check run status updated in DB
        run = session.get(TimetableSolverRun, run_id)
        assert run.status == "completed"
        assert run.completed_at is not None
        assert run.energy_score is not None

        # Check Timetable record created
        timetables = (
            session.query(Timetable).filter_by(term_id=uuid.UUID(term_id)).all()
        )
        assert len(timetables) == 1
        assert timetables[0].is_active is True
        assert timetables[0].solver_run_id == run_id

        # Check TimetableAssignment record created
        assignments = (
            session.query(TimetableAssignment)
            .filter_by(timetable_id=timetables[0].id)
            .all()
        )
        assert len(assignments) == 1
        assign = assignments[0]
        assert str(assign.cohort_id) == cohort_id
        assert str(assign.subject_id) == subject_id
        assert str(assign.instructor_id) == inst_id
        assert str(assign.room_id) == room_id
        assert assign.is_pinned is False

    # 6. Cleanup solver resources
    delete_response = client.delete(f"/api/solvers/{solver_id}")
    assert delete_response.status_code == 200
