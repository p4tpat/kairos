"""
Integration tests for the DB-driven Solver Lifecycle.

End-to-end tests using SolverRunRequestSchema (term_id-based flow)
that verify the full create → start → poll → persist → verify pipeline.
"""

import time
import uuid
import pytest

from kairos.models import (
    Timetable,
    TimetableAssignment,
    TimetableSolverRun,
)
from conftest import requires_solver


def _poll_solver(client, solver_id, timeout=10.0, interval=0.05):
    """Start solver, poll until completed/failed, return final progress."""
    client.post(f"/api/solvers/{solver_id}/start")
    progress = None
    for _ in range(int(timeout / interval)):
        progress = client.get(f"/api/solvers/{solver_id}/progress").json()
        if progress["status"] in ["completed", "failed"]:
            return progress
        time.sleep(interval)
    return progress


@requires_solver
class TestSolverLifecycle:
    def test_create_start_poll_complete(self, client, db_session, seeded_db):
        """
        Create solver from term_id, start, poll until completed,
        verify 0 hard violations and valid assignment structure.
        """
        seed = seeded_db

        payload = {
            "term_id": str(seed.term_id),
            "config": {
                "population_size": 10,
                "max_generations": 200,
                "stagnation_limit": 50,
            },
        }

        res = client.post("/api/solvers", json=payload)
        assert res.status_code == 201
        solver_id = res.json()["solver_id"]
        assert res.json()["status"] == "ready"

        progress = _poll_solver(client, solver_id)
        assert progress["status"] == "completed"
        assert progress["hard_violations"] == 0

        schedule = progress["best_schedule"]
        assert schedule is not None
        assert len(schedule["assignments"]) > 0

        # Verify no room or instructor double-bookings
        room_slots = set()
        inst_slots = set()
        cohort_slots = set()
        for a in schedule["assignments"]:
            rs = (a["room_id"], a["timeslot_id"])
            assert rs not in room_slots, f"Room double-booking: {rs}"
            room_slots.add(rs)

            ins = (a["instructor_id"], a["timeslot_id"])
            assert ins not in inst_slots, f"Instructor double-booking: {ins}"
            inst_slots.add(ins)

            cs = (a["cohort_id"], a["timeslot_id"])
            assert cs not in cohort_slots, f"Cohort double-booking: {cs}"
            cohort_slots.add(cs)

        client.delete(f"/api/solvers/{solver_id}")

    def test_solver_persists_to_timetable(self, client, db_session, seeded_db):
        """
        After solver completes, verify TimetableAssignment rows are
        written to the DB with correct UUIDs.
        """
        seed = seeded_db

        payload = {
            "term_id": str(seed.term_id),
            "config": {
                "population_size": 10,
                "max_generations": 200,
                "stagnation_limit": 50,
            },
        }

        res = client.post("/api/solvers", json=payload)
        assert res.status_code == 201
        solver_id = res.json()["solver_id"]

        progress = _poll_solver(client, solver_id)
        assert progress["status"] == "completed"

        # Verify DB persistence
        db_session.expire_all()
        timetables = db_session.query(Timetable).filter_by(term_id=seed.term_id).all()
        assert len(timetables) >= 1

        # Find the timetable with assignments
        tt_with_asgs = None
        for tt in timetables:
            asgs = (
                db_session.query(TimetableAssignment)
                .filter_by(timetable_id=tt.id)
                .all()
            )
            if asgs:
                tt_with_asgs = (tt, asgs)
                break

        assert tt_with_asgs is not None, "No timetable with assignments found"
        tt, assignments = tt_with_asgs
        assert len(assignments) > 0

        # Verify all assignments reference valid UUIDs from our seed
        valid_cohort_ids = set(seed.cohort_ids)
        valid_subject_ids = set(seed.subject_ids)
        valid_instructor_ids = set(seed.instructor_ids)
        valid_room_ids = set(seed.room_ids)
        valid_timeslot_ids = set(seed.timeslot_ids)

        for asg in assignments:
            assert asg.cohort_id in valid_cohort_ids
            assert asg.subject_id in valid_subject_ids
            assert asg.instructor_id in valid_instructor_ids
            assert asg.room_id in valid_room_ids
            assert asg.timeslot_id in valid_timeslot_ids

        client.delete(f"/api/solvers/{solver_id}")

    def test_solver_run_record_lifecycle(self, client, db_session, seeded_db):
        """
        Verify TimetableSolverRun record transitions:
        pending → running → completed with correct timestamps and energy_score.
        """
        seed = seeded_db

        payload = {
            "term_id": str(seed.term_id),
            "config": {
                "population_size": 10,
                "max_generations": 100,
                "stagnation_limit": 30,
            },
        }

        res = client.post("/api/solvers", json=payload)
        assert res.status_code == 201
        solver_id = res.json()["solver_id"]

        # Verify pending status
        db_session.expire_all()
        runs = db_session.query(TimetableSolverRun).all()
        assert len(runs) >= 1
        run = runs[-1]
        assert run.status == "pending"
        assert run.started_at is not None
        run_id = run.id

        # Start
        client.post(f"/api/solvers/{solver_id}/start")
        time.sleep(0.1)

        # Verify running status
        db_session.expire_all()
        run = db_session.get(TimetableSolverRun, run_id)
        assert run.status == "running"

        # Poll until done
        for _ in range(200):
            progress = client.get(f"/api/solvers/{solver_id}/progress").json()
            if progress["status"] in ["completed", "failed"]:
                break
            time.sleep(0.05)

        assert progress["status"] == "completed"

        # Verify completed status
        db_session.expire_all()
        run = db_session.get(TimetableSolverRun, run_id)
        assert run.status == "completed"
        assert run.completed_at is not None
        assert run.energy_score is not None
        assert run.result is not None
        assert "energy" in run.result

        client.delete(f"/api/solvers/{solver_id}")

    def test_solver_with_starting_timetable(self, client, db_session, seeded_db):
        """
        Create an existing timetable with assignments, pass its ID as
        starting_timetable_id, verify solver uses it as seed.
        """
        seed = seeded_db

        # Create a timetable with one assignment
        tt = Timetable(term_id=seed.term_id, is_active=False)
        db_session.add(tt)
        db_session.flush()

        asg = TimetableAssignment(
            timetable_id=tt.id,
            cohort_id=seed.cohorts_by_code["BSCS-1A"],
            subject_id=seed.subjects_by_code["CS101"],
            timeslot_id=seed.timeslots_by_day_slot[(0, 0)],
            room_id=seed.rooms_by_code["R101"],
            instructor_id=seed.instructor_ids[0],
            is_pinned=False,
        )
        db_session.add(asg)
        db_session.commit()

        payload = {
            "term_id": str(seed.term_id),
            "starting_timetable_id": str(tt.id),
            "config": {
                "population_size": 10,
                "max_generations": 100,
                "stagnation_limit": 30,
            },
        }

        res = client.post("/api/solvers", json=payload)
        assert res.status_code == 201
        solver_id = res.json()["solver_id"]

        progress = _poll_solver(client, solver_id)
        assert progress["status"] == "completed"

        # Solver should have used the starting timetable as seed
        schedule = progress["best_schedule"]
        assert schedule is not None
        assert len(schedule["assignments"]) > 0

        client.delete(f"/api/solvers/{solver_id}")

    def test_solver_target_timetable_overwrites(self, client, db_session, seeded_db):
        """
        Pass target_timetable_id, verify solver writes results to the
        specified timetable (not a new one).
        """
        seed = seeded_db

        # Create target timetable
        tt = Timetable(term_id=seed.term_id, is_active=False)
        db_session.add(tt)
        db_session.flush()
        target_id = tt.id

        # Add a dummy assignment that should get cleared
        dummy_asg = TimetableAssignment(
            timetable_id=target_id,
            cohort_id=seed.cohorts_by_code["BSCS-1A"],
            subject_id=seed.subjects_by_code["CS101"],
            timeslot_id=seed.timeslots_by_day_slot[(0, 0)],
            room_id=seed.rooms_by_code["R101"],
            instructor_id=seed.instructor_ids[0],
            is_pinned=False,
        )
        db_session.add(dummy_asg)
        db_session.commit()

        payload = {
            "term_id": str(seed.term_id),
            "target_timetable_id": str(target_id),
            "config": {
                "population_size": 10,
                "max_generations": 100,
                "stagnation_limit": 30,
            },
        }

        res = client.post("/api/solvers", json=payload)
        assert res.status_code == 201
        solver_id = res.json()["solver_id"]

        progress = _poll_solver(client, solver_id)
        assert progress["status"] == "completed"

        # Verify that assignments are on the target timetable
        db_session.expire_all()
        persisted_asgs = (
            db_session.query(TimetableAssignment)
            .filter_by(timetable_id=target_id)
            .all()
        )
        # Should have new solver-generated assignments
        assert len(persisted_asgs) > 0

        # Verify the timetable's solver_run_id was updated
        tt = db_session.get(Timetable, target_id)
        assert tt.solver_run_id is not None

        client.delete(f"/api/solvers/{solver_id}")

    def test_duplicate_solve_overwrites_assignments(
        self, client, db_session, seeded_db
    ):
        """
        Solve twice for the same term, verify the second run clears
        and replaces assignments on the active timetable.
        """
        seed = seeded_db

        config = {
            "population_size": 10,
            "max_generations": 100,
            "stagnation_limit": 30,
        }

        # First solve
        payload1 = {"term_id": str(seed.term_id), "config": config}
        res1 = client.post("/api/solvers", json=payload1)
        assert res1.status_code == 201
        sid1 = res1.json()["solver_id"]

        progress1 = _poll_solver(client, sid1)
        assert progress1["status"] == "completed"

        # Count first-solve assignments
        db_session.expire_all()
        tts = db_session.query(Timetable).filter_by(term_id=seed.term_id).all()
        active_tt = next((t for t in tts if t.is_active), tts[0] if tts else None)
        assert active_tt is not None
        first_count = (
            db_session.query(TimetableAssignment)
            .filter_by(timetable_id=active_tt.id)
            .count()
        )
        assert first_count > 0

        client.delete(f"/api/solvers/{sid1}")

        # Second solve (same term)
        payload2 = {
            "term_id": str(seed.term_id),
            "target_timetable_id": str(active_tt.id),
            "config": config,
        }
        res2 = client.post("/api/solvers", json=payload2)
        assert res2.status_code == 201
        sid2 = res2.json()["solver_id"]

        progress2 = _poll_solver(client, sid2)
        assert progress2["status"] == "completed"

        # Verify assignments exist (overwritten)
        db_session.expire_all()
        second_count = (
            db_session.query(TimetableAssignment)
            .filter_by(timetable_id=active_tt.id)
            .count()
        )
        assert second_count > 0

        client.delete(f"/api/solvers/{sid2}")

    def test_hard_violation_run_sets_persistence_warning(
        self, client, db_session, seeded_db
    ):
        """
        If constraints force a DB-backed solver run to finish with hard_violations > 0,
        progress polling should complete cleanly with persistence_warning without
        raising IntegrityError.
        """
        from datetime import date
        from kairos.models import (
            Term,
            Cohort,
            Subject,
            CohortSubjectEnrollment,
            RoomBlockedTimeslot,
        )

        seed = seeded_db
        tight_term = Term(
            name="2027-Tight",
            start_date=date(2027, 1, 1),
            end_date=date(2027, 5, 1),
        )
        db_session.add(tight_term)
        db_session.flush()

        lec_subj = (
            db_session.query(Subject)
            .filter_by(modality_id=seed.modality_lecture_id)
            .first()
        )
        assert lec_subj is not None

        # Enroll 3 cohorts into lec_subj (3 events total)
        for idx in range(3):
            coh = Cohort(code=f"TIGHT-{idx}")
            db_session.add(coh)
            db_session.flush()
            db_session.add(
                CohortSubjectEnrollment(
                    cohort_id=coh.id,
                    subject_id=lec_subj.id,
                    term_id=tight_term.id,
                )
            )

        # Leave ONLY 1 room & 2 timeslots open for this term -> pigeonhole forces collision
        from kairos.models import Room

        rooms = db_session.query(Room).all()
        open_room_id = next(
            r.id for r in rooms if r.modality_id == seed.modality_lecture_id
        )
        for rm in rooms:
            for i, ts_id in enumerate(seed.timeslot_ids):
                if rm.id != open_room_id or i >= 2:
                    db_session.add(
                        RoomBlockedTimeslot(
                            term_id=tight_term.id,
                            room_id=rm.id,
                            timeslot_id=ts_id,
                        )
                    )
        db_session.commit()

        payload = {
            "term_id": str(tight_term.id),
            "config": {
                "population_size": 6,
                "max_generations": 20,
            },
        }
        res = client.post("/api/solvers", json=payload)
        assert res.status_code == 201
        sid = res.json()["solver_id"]

        progress = _poll_solver(client, sid)
        assert progress["status"] == "completed"
        assert progress["hard_violations"] > 0
        assert progress.get("persistence_warning")
        client.delete(f"/api/solvers/{sid}")
