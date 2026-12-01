"""
DB-orchestrated solving lifecycle test — migrated to shared conftest.py fixtures.

Tests the full DB-driven solver flow using SolverRunRequestSchema,
verifying that TimetableSolverRun records, Timetable, and
TimetableAssignment rows are created correctly.
"""

import time
import uuid
import pytest
from datetime import date

from kairos.models import (
    Modality,
    Room,
    Subject,
    Instructor,
    EmploymentType,
    Term,
    Cohort,
    Timeslot,
    CohortSubjectEnrollment,
    InstructorSubjectAssignment,
    TimetableSolverRun,
    Timetable,
    TimetableAssignment,
)
from conftest import requires_solver


@requires_solver
class TestDBOrchestatedSolving:
    def test_db_orchestrated_solving_lifecycle(self, client, db_session):
        """
        Seed a minimal dataset directly, run the solver via term_id,
        and verify DB persistence of results.
        """
        # 1. Seed minimal data
        mod = Modality(label="Lecture-DBSolve")
        db_session.add(mod)
        db_session.flush()

        term = Term(
            name="2026-Fall-DBSolve",
            start_date=date(2026, 9, 1),
            end_date=date(2026, 12, 15),
        )
        db_session.add(term)
        db_session.flush()

        ts1 = Timeslot(
            day_of_week=0, slot_index=0, start_time="08:00 AM", end_time="11:00 AM"
        )
        ts2 = Timeslot(
            day_of_week=0, slot_index=1, start_time="01:00 PM", end_time="04:00 PM"
        )
        db_session.add_all([ts1, ts2])
        db_session.flush()

        room = Room(code="R-DBSOLVE", modality_id=mod.id)
        db_session.add(room)
        db_session.flush()

        subj = Subject(
            code="DB-CS101",
            description="Intro to CS (DBSolve)",
            units=3,
            modality_id=mod.id,
        )
        db_session.add(subj)
        db_session.flush()

        inst = Instructor(
            first_name="DBSolve",
            last_name="Instructor",
            employment_type=EmploymentType.FULL_TIME,
            max_units=12,
            email="dbsolve.inst@test.edu",
        )
        db_session.add(inst)
        db_session.flush()

        db_session.add(
            InstructorSubjectAssignment(instructor_id=inst.id, subject_id=subj.id)
        )

        coh = Cohort(code="DB-CS-2B")
        db_session.add(coh)
        db_session.flush()

        db_session.add(
            CohortSubjectEnrollment(
                cohort_id=coh.id, subject_id=subj.id, term_id=term.id
            )
        )
        db_session.commit()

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
        solver_id = create_response.json()["solver_id"]
        assert create_response.json()["status"] == "ready"

        # Verify pending run record
        db_session.expire_all()
        runs = db_session.query(TimetableSolverRun).all()
        assert len(runs) >= 1
        run = runs[-1]
        assert run.status == "pending"
        run_id = run.id

        # 3. Start Solver
        start_response = client.post(f"/api/solvers/{solver_id}/start")
        assert start_response.status_code == 200

        # Verify running status
        time.sleep(0.1)
        db_session.expire_all()
        run = db_session.get(TimetableSolverRun, run_id)
        assert run.status == "running"

        # 4. Poll until completed
        for _ in range(100):
            progress = client.get(f"/api/solvers/{solver_id}/progress").json()
            if progress["status"] in ["completed", "failed"]:
                break
            time.sleep(0.05)

        assert progress["status"] == "completed"

        # 5. Verify database persistence
        db_session.expire_all()
        run = db_session.get(TimetableSolverRun, run_id)
        assert run.status == "completed"
        assert run.completed_at is not None
        assert run.energy_score is not None

        timetables = (
            db_session.query(Timetable).filter_by(term_id=uuid.UUID(term_id)).all()
        )
        assert len(timetables) >= 1
        tt = timetables[0]
        assert tt.solver_run_id == run_id

        assignments = (
            db_session.query(TimetableAssignment).filter_by(timetable_id=tt.id).all()
        )
        assert len(assignments) == 1
        assign = assignments[0]
        assert str(assign.cohort_id) == cohort_id
        assert str(assign.subject_id) == subject_id
        assert str(assign.instructor_id) == inst_id
        assert str(assign.room_id) == room_id

        # 6. Cleanup
        client.delete(f"/api/solvers/{solver_id}")

    def test_db_preflight_reports_all_readable_solvability_conflicts(
        self, client, db_session
    ):
        """
        DB-backed solver initialization should collect and format ALL unary
        conflicts with cohort/subject codes instead of stopping on opaque C++ IDs.
        """
        lec_mod = Modality(label="Lecture-Preflight")
        gym_mod = Modality(label="Gym-Preflight")
        db_session.add_all([lec_mod, gym_mod])
        db_session.flush()

        term = Term(
            name="2026-Preflight",
            start_date=date(2026, 9, 1),
            end_date=date(2026, 12, 15),
        )
        db_session.add(term)
        db_session.flush()

        ts = Timeslot(
            day_of_week=0, slot_index=0, start_time="08:00 AM", end_time="11:00 AM"
        )
        db_session.add(ts)
        db_session.flush()

        # Lecture room exists, but NO Gym-Preflight room exists.
        db_session.add(Room(code="R-PRE1", modality_id=lec_mod.id))

        # Subject 1: missing Gym-Preflight room (has instructor).
        s_gym = Subject(
            code="PFIT-GYM",
            description="Basketball Gym",
            units=2,
            modality_id=gym_mod.id,
        )
        # Subject 2: has Lecture room, missing qualified instructor.
        s_no_inst = Subject(
            code="CS-NOINST",
            description="Orphan Course",
            units=3,
            modality_id=lec_mod.id,
        )
        db_session.add_all([s_gym, s_no_inst])
        db_session.flush()

        inst = Instructor(
            first_name="Pre",
            last_name="Flight",
            employment_type=EmploymentType.FULL_TIME,
            max_units=12,
            email="preflight.inst@test.edu",
        )
        db_session.add(inst)
        db_session.flush()
        db_session.add(
            InstructorSubjectAssignment(instructor_id=inst.id, subject_id=s_gym.id)
        )

        coh1 = Cohort(code="BSCS-PF1")
        coh2 = Cohort(code="BSIT-PF2")
        db_session.add_all([coh1, coh2])
        db_session.flush()

        db_session.add_all(
            [
                CohortSubjectEnrollment(
                    cohort_id=coh1.id, subject_id=s_gym.id, term_id=term.id
                ),
                CohortSubjectEnrollment(
                    cohort_id=coh2.id, subject_id=s_no_inst.id, term_id=term.id
                ),
            ]
        )
        db_session.commit()

        res = client.post(
            "/api/solvers",
            json={"term_id": str(term.id), "config": {"max_generations": 20}},
        )
        assert res.status_code == 400
        detail = res.json()["detail"]
        assert detail["error_type"] == "SolvabilityConflictError"
        assert len(detail["conflicts"]) == 2
        assert "BSCS-PF1" in detail["message"]
        assert "PFIT-GYM" in detail["message"]
        assert "no rooms configured with modality 'Gym-Preflight'" in detail["message"]
        assert "BSIT-PF2" in detail["message"]
        assert "CS-NOINST" in detail["message"]
        assert "no qualified instructors assigned" in detail["message"]

    def test_db_solve_tuesday_to_saturday_schedule(self, client, db_session):
        """
        Verify solver handles non-Monday operating days (Tuesday..Saturday, days 1..5)
        with Saturday preferences cleanly and persists assignments only onto active days.
        """
        from kairos.models import TimetablePreference

        mod = Modality(label="Lecture-TueSat")
        db_session.add(mod)
        db_session.flush()

        term = Term(
            name="2026-TueSat",
            start_date=date(2026, 9, 1),
            end_date=date(2026, 12, 15),
        )
        db_session.add(term)
        db_session.flush()

        # Only Tuesday..Saturday (days 1..5), 2 slots/day (no Monday!)
        for day in range(1, 6):
            db_session.add_all(
                [
                    Timeslot(
                        day_of_week=day,
                        slot_index=0,
                        start_time="08:00 AM",
                        end_time="11:00 AM",
                    ),
                    Timeslot(
                        day_of_week=day,
                        slot_index=1,
                        start_time="01:00 PM",
                        end_time="04:00 PM",
                    ),
                ]
            )
        db_session.flush()

        room = Room(code="R-TUESAT", modality_id=mod.id)
        subj = Subject(
            code="TS101",
            description="Tue-Sat Course",
            units=3,
            modality_id=mod.id,
        )
        inst = Instructor(
            first_name="Sat",
            last_name="Teacher",
            employment_type=EmploymentType.FULL_TIME,
            max_units=12,
            email="sat.teacher@test.edu",
        )
        coh = Cohort(code="BSCS-TS1")
        db_session.add_all([room, subj, inst, coh])
        db_session.flush()

        db_session.add_all(
            [
                InstructorSubjectAssignment(
                    instructor_id=inst.id, subject_id=subj.id
                ),
                CohortSubjectEnrollment(
                    cohort_id=coh.id, subject_id=subj.id, term_id=term.id
                ),
                TimetablePreference(
                    entity_type="instructor",
                    entity_id=str(inst.id),
                    term_id=term.id,
                    preferences={
                        "day_preferences": [{"day": 5, "score": 10}],
                        "slot_preferences": [{"slot_id": 0, "score": 9}],
                        "gap_minimization": 5,
                    },
                ),
            ]
        )
        db_session.commit()

        res = client.post(
            "/api/solvers",
            json={
                "term_id": str(term.id),
                "config": {"population_size": 10, "max_generations": 30},
            },
        )
        assert res.status_code == 201
        solver_id = res.json()["solver_id"]
        client.post(f"/api/solvers/{solver_id}/start")
        for _ in range(100):
            prog = client.get(f"/api/solvers/{solver_id}/progress").json()
            if prog["status"] in ["completed", "failed"]:
                break
            time.sleep(0.05)

        assert prog["status"] == "completed"
        assert prog["hard_violations"] == 0

        db_session.expire_all()
        tt = db_session.query(Timetable).filter_by(term_id=term.id).first()
        assert tt is not None
        asgs = db_session.query(TimetableAssignment).filter_by(timetable_id=tt.id).all()
        assert len(asgs) == 1
        assigned_ts = db_session.get(Timeslot, asgs[0].timeslot_id)
        assert assigned_ts is not None
        assert 1 <= assigned_ts.day_of_week <= 5
        client.delete(f"/api/solvers/{solver_id}")

    def test_db_solve_honors_instructor_dead_hours_dead_days_and_student_prefs(
        self, client, db_session
    ):
        """
        Verify solver eliminates intra-day dead hours and inter-day dead days
        while honoring instructor + student preferences on a 3-slot Tue-Sat grid.
        """
        from kairos.models import CohortAssignment, Student, TimetablePreference

        mod = Modality(label="Lecture-Compact")
        db_session.add(mod)
        db_session.flush()

        term = Term(
            name="2026-Compact",
            start_date=date(2026, 9, 1),
            end_date=date(2026, 12, 15),
        )
        db_session.add(term)
        db_session.flush()

        for day in range(1, 6):
            db_session.add_all(
                [
                    Timeslot(
                        day_of_week=day,
                        slot_index=0,
                        start_time="07:30 AM",
                        end_time="11:00 AM",
                    ),
                    Timeslot(
                        day_of_week=day,
                        slot_index=1,
                        start_time="11:30 AM",
                        end_time="02:30 PM",
                    ),
                    Timeslot(
                        day_of_week=day,
                        slot_index=2,
                        start_time="03:00 PM",
                        end_time="06:00 PM",
                    ),
                ]
            )
        db_session.flush()

        room = Room(code="R-COMP1", modality_id=mod.id)
        db_session.add(room)
        inst = Instructor(
            first_name="Compact",
            last_name="Faculty",
            employment_type=EmploymentType.FULL_TIME,
            max_units=18,
            email="compact.faculty@test.edu",
        )
        coh = Cohort(code="BSCS-CMP1")
        stud = Student(
            id="2026-9901",
            first_name="Compact",
            last_name="Student",
            email="compact.student@test.edu",
        )
        subjects = [
            Subject(code=f"CMP{i}", description=f"Compact {i}", units=3, modality_id=mod.id)
            for i in range(3)
        ]
        db_session.add_all([inst, coh, stud, *subjects])
        db_session.flush()

        db_session.add(
            CohortAssignment(student_id=stud.id, cohort_id=coh.id, term_id=term.id)
        )
        for s in subjects:
            db_session.add_all(
                [
                    InstructorSubjectAssignment(instructor_id=inst.id, subject_id=s.id),
                    CohortSubjectEnrollment(
                        cohort_id=coh.id, subject_id=s.id, term_id=term.id
                    ),
                ]
            )

        # Both instructor and student want Tue (day 1) with zero intra-day gaps & zero dead days
        pref_payload = {
            "day_preferences": [
                {"day": 1, "score": 10},
                {"day": 2, "score": 2},
                {"day": 3, "score": 2},
                {"day": 4, "score": 2},
                {"day": 5, "score": 2},
            ],
            "slot_preferences": [
                {"slot_id": 0, "score": 10},
                {"slot_id": 1, "score": 10},
                {"slot_id": 2, "score": 10},
            ],
            "gap_minimization": 10,
            "dead_days_minimization": 10,
        }
        db_session.add_all(
            [
                TimetablePreference(
                    entity_type="instructor",
                    entity_id=str(inst.id),
                    term_id=term.id,
                    preferences=pref_payload,
                ),
                TimetablePreference(
                    entity_type="student",
                    entity_id=stud.id,
                    term_id=term.id,
                    preferences=pref_payload,
                ),
            ]
        )
        db_session.commit()

        res = client.post(
            "/api/solvers",
            json={
                "term_id": str(term.id),
                "config": {
                    "population_size": 25,
                    "max_generations": 200,
                    "instructor_preference_weight": 3.0,
                    "cohort_preference_weight": 3.0,
                    "cohort_gap_weight": 3.0,
                },
            },
        )
        assert res.status_code == 201
        solver_id = res.json()["solver_id"]
        client.post(f"/api/solvers/{solver_id}/start")
        for _ in range(100):
            prog = client.get(f"/api/solvers/{solver_id}/progress").json()
            if prog["status"] in ["completed", "failed"]:
                break
            time.sleep(0.05)

        assert prog["status"] == "completed"
        assert prog["hard_violations"] == 0

        db_session.expire_all()
        tt = db_session.query(Timetable).filter_by(term_id=term.id).first()
        assert tt is not None
        asgs = db_session.query(TimetableAssignment).filter_by(timetable_id=tt.id).all()
        assert len(asgs) == 3

        by_day = {}
        for a in asgs:
            ts = db_session.get(Timeslot, a.timeslot_id)
            by_day.setdefault(ts.day_of_week, set()).add(ts.slot_index)

        # Should pack cleanly onto Tuesday (all 3 slots, 0 intra-day gaps, 0 dead days)
        assert by_day == {1: {0, 1, 2}}
        client.delete(f"/api/solvers/{solver_id}")
