"""
Integration tests for the Pin System & Multi-Pin functionality.

Covers:
  - Single pin via GraphQL mutation
  - Multi-pin across events
  - Conflicting pins (same room/instructor at same timeslot)
  - Unpin via toggle
  - respect_pins flag in solver requests
  - Updating pinned assignment details
"""

import time
import uuid
import pytest
from sqlalchemy.exc import IntegrityError

from kairos.models import (
    Timetable,
    TimetableAssignment,
)
from conftest import requires_solver


# ---------------------------------------------------------------------------
# Helper: create a timetable with assignments in the DB
# ---------------------------------------------------------------------------
def _create_timetable_with_assignments(db_session, seed, assignments_spec):
    """
    Creates a Timetable and TimetableAssignment rows.
    assignments_spec: list of (cohort_code, subject_code, timeslot_day_slot, room_code, instructor_index)
    Returns (timetable_id, list of assignment_ids).
    """
    tt = Timetable(term_id=seed.term_id, is_active=False)
    db_session.add(tt)
    db_session.flush()

    assignment_ids = []
    for cohort_code, subj_code, (day, slot), room_code, inst_idx in assignments_spec:
        asg = TimetableAssignment(
            timetable_id=tt.id,
            cohort_id=seed.cohorts_by_code[cohort_code],
            subject_id=seed.subjects_by_code[subj_code],
            timeslot_id=seed.timeslots_by_day_slot[(day, slot)],
            room_id=seed.rooms_by_code[room_code],
            instructor_id=seed.instructor_ids[inst_idx],
            is_pinned=False,
        )
        db_session.add(asg)
        db_session.flush()
        assignment_ids.append(asg.id)

    db_session.commit()
    return tt.id, assignment_ids


# ---------------------------------------------------------------------------
# Tests
# ---------------------------------------------------------------------------
class TestPinSingleAssignment:
    def test_pin_single_assignment(self, client, db_session, seeded_db):
        """Pin a single assignment via GraphQL mutation and verify state."""
        seed = seeded_db
        tt_id, asg_ids = _create_timetable_with_assignments(
            db_session,
            seed,
            [("BSCS-1A", "CS101", (0, 0), "R101", 0)],
        )

        new_ts_id = str(seed.timeslots_by_day_slot[(1, 1)])
        new_room_id = str(seed.rooms_by_code["R102"])
        new_inst_id = str(seed.instructor_ids[2])  # Alice (also teaches CS101)

        res = client.post(
            "/api/graphql",
            json={
                "query": f"""
                mutation {{
                    pinAssignment(
                        assignmentId: "{asg_ids[0]}",
                        timeslotId: "{new_ts_id}",
                        roomId: "{new_room_id}",
                        instructorId: "{new_inst_id}"
                    ) {{
                        id
                        timeslotId
                        roomId
                        instructorId
                        isPinned
                    }}
                }}
            """
            },
        )
        assert res.status_code == 200
        data = res.json()["data"]["pinAssignment"]
        assert data["isPinned"] is True
        assert data["timeslotId"] == new_ts_id
        assert data["roomId"] == new_room_id
        assert data["instructorId"] == new_inst_id


class TestPinPreservedThroughSolver:
    @requires_solver
    def test_pin_preserves_through_solver_run(self, client, db_session, seeded_db):
        """
        Seed a timetable with a pinned event, run solver with respect_pins=True,
        assert pinned event coordinates are preserved exactly.
        """
        seed = seeded_db

        # Create timetable with one assignment pinned
        tt = Timetable(term_id=seed.term_id, is_active=True)
        db_session.add(tt)
        db_session.flush()

        pinned_ts = seed.timeslots_by_day_slot[(0, 0)]
        pinned_room = seed.rooms_by_code["R101"]
        pinned_inst = seed.instructor_ids[0]  # Jane (teaches CS101)

        asg = TimetableAssignment(
            timetable_id=tt.id,
            cohort_id=seed.cohorts_by_code["BSCS-1A"],
            subject_id=seed.subjects_by_code["CS101"],
            timeslot_id=pinned_ts,
            room_id=pinned_room,
            instructor_id=pinned_inst,
            is_pinned=True,
        )
        db_session.add(asg)
        db_session.commit()

        # Run solver via SolverRunRequestSchema
        payload = {
            "term_id": str(seed.term_id),
            "respect_pins": True,
            "target_timetable_id": str(tt.id),
            "config": {
                "population_size": 10,
                "max_generations": 100,
                "stagnation_limit": 30,
            },
        }
        create_res = client.post("/api/solvers", json=payload)
        assert create_res.status_code == 201
        solver_id = create_res.json()["solver_id"]

        client.post(f"/api/solvers/{solver_id}/start")

        # Poll until completion
        for _ in range(100):
            progress = client.get(f"/api/solvers/{solver_id}/progress").json()
            if progress["status"] in ["completed", "failed"]:
                break
            time.sleep(0.05)

        assert progress["status"] == "completed"

        # Verify pinned assignment retained its coordinates
        schedule = progress["best_schedule"]
        assert schedule is not None

        # Find the assignment for BSCS-1A / CS101
        # The solver uses int IDs; the pinned event should have is_pinned=True
        # and match the pinned coordinates in the result

        # Also verify in the DB (after persist)
        db_session.expire_all()
        persisted = (
            db_session.query(TimetableAssignment)
            .filter_by(
                timetable_id=tt.id,
                cohort_id=seed.cohorts_by_code["BSCS-1A"],
                subject_id=seed.subjects_by_code["CS101"],
            )
            .first()
        )
        assert persisted is not None
        assert persisted.is_pinned is True
        assert persisted.timeslot_id == pinned_ts
        assert persisted.room_id == pinned_room
        assert persisted.instructor_id == pinned_inst

        # Cleanup
        client.delete(f"/api/solvers/{solver_id}")


class TestMultiPin:
    def test_multi_pin_independent_events(self, client, db_session, seeded_db):
        """Pin 3 assignments for different cohort/subject combos, verify all retain pins."""
        seed = seeded_db

        specs = [
            ("BSCS-1A", "CS101", (0, 0), "R101", 0),
            ("BSCS-1B", "CS101", (0, 1), "R102", 2),
            ("BSCS-2A", "MATH201", (1, 0), "R103", 1),
        ]
        tt_id, asg_ids = _create_timetable_with_assignments(db_session, seed, specs)

        # Pin all three
        for i, asg_id in enumerate(asg_ids):
            res = client.post(
                "/api/graphql",
                json={
                    "query": f"""
                    mutation {{
                        toggleAssignmentPin(id: "{asg_id}", isPinned: true)
                    }}
                """
                },
            )
            assert res.status_code == 200
            assert res.json()["data"]["toggleAssignmentPin"] is True

        # Verify all are pinned
        for asg_id in asg_ids:
            asg = db_session.get(TimetableAssignment, asg_id)
            db_session.refresh(asg)
            assert asg.is_pinned is True

    def test_multi_pin_same_cohort_different_subjects(
        self, client, db_session, seeded_db
    ):
        """Pin 2 assignments for same cohort but different subjects to different timeslots."""
        seed = seeded_db

        specs = [
            ("BSCS-1A", "CS101", (0, 0), "R101", 0),
            ("BSCS-1A", "CS101L", (0, 1), "LAB1", 0),
        ]
        tt_id, asg_ids = _create_timetable_with_assignments(db_session, seed, specs)

        for asg_id in asg_ids:
            res = client.post(
                "/api/graphql",
                json={
                    "query": f"""
                    mutation {{
                        toggleAssignmentPin(id: "{asg_id}", isPinned: true)
                    }}
                """
                },
            )
            assert res.status_code == 200
            assert res.json()["data"]["toggleAssignmentPin"] is True

        # Verify both pinned
        for asg_id in asg_ids:
            asg = db_session.get(TimetableAssignment, asg_id)
            db_session.refresh(asg)
            assert asg.is_pinned is True


class TestPinConflicts:
    def test_pin_conflicting_same_timeslot_room(self, db_session, seeded_db):
        """
        Pin two events from different cohorts to the same timeslot+room.
        Expect UniqueConstraint violation.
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
            is_pinned=True,
        )
        db_session.add(asg1)
        db_session.flush()

        asg2 = TimetableAssignment(
            timetable_id=tt.id,
            cohort_id=seed.cohorts_by_code["BSCS-2A"],
            subject_id=seed.subjects_by_code["MATH201"],
            timeslot_id=ts_id,
            room_id=room_id,  # Same room, same timeslot
            instructor_id=seed.instructor_ids[1],
            is_pinned=True,
        )
        db_session.add(asg2)

        with pytest.raises(IntegrityError):
            db_session.flush()
        db_session.rollback()

    def test_pin_conflicting_same_timeslot_instructor(self, db_session, seeded_db):
        """
        Pin two events to the same timeslot with the same instructor.
        Expect UniqueConstraint violation.
        """
        seed = seeded_db
        tt = Timetable(term_id=seed.term_id, is_active=False)
        db_session.add(tt)
        db_session.flush()

        ts_id = seed.timeslots_by_day_slot[(0, 0)]
        inst_id = seed.instructor_ids[0]  # Jane

        asg1 = TimetableAssignment(
            timetable_id=tt.id,
            cohort_id=seed.cohorts_by_code["BSCS-1A"],
            subject_id=seed.subjects_by_code["CS101"],
            timeslot_id=ts_id,
            room_id=seed.rooms_by_code["R101"],
            instructor_id=inst_id,
            is_pinned=True,
        )
        db_session.add(asg1)
        db_session.flush()

        asg2 = TimetableAssignment(
            timetable_id=tt.id,
            cohort_id=seed.cohorts_by_code["BSCS-1B"],
            subject_id=seed.subjects_by_code["CS101"],
            timeslot_id=ts_id,
            room_id=seed.rooms_by_code["R102"],
            instructor_id=inst_id,  # Same instructor, same timeslot
            is_pinned=True,
        )
        db_session.add(asg2)

        with pytest.raises(IntegrityError):
            db_session.flush()
        db_session.rollback()


class TestUnpinAndRespectPins:
    def test_unpin_via_toggle(self, client, db_session, seeded_db):
        """Pin an assignment, then unpin it via toggleAssignmentPin."""
        seed = seeded_db
        tt_id, asg_ids = _create_timetable_with_assignments(
            db_session,
            seed,
            [("BSCS-1A", "CS101", (0, 0), "R101", 0)],
        )

        # Pin
        client.post(
            "/api/graphql",
            json={
                "query": f"""
                mutation {{
                    toggleAssignmentPin(id: "{asg_ids[0]}", isPinned: true)
                }}
            """
            },
        )

        # Verify pinned
        asg = db_session.get(TimetableAssignment, asg_ids[0])
        db_session.refresh(asg)
        assert asg.is_pinned is True

        # Unpin
        res = client.post(
            "/api/graphql",
            json={
                "query": f"""
                mutation {{
                    toggleAssignmentPin(id: "{asg_ids[0]}", isPinned: false)
                }}
            """
            },
        )
        assert res.status_code == 200
        assert res.json()["data"]["toggleAssignmentPin"] is True

        db_session.refresh(asg)
        assert asg.is_pinned is False

    @requires_solver
    def test_respect_pins_false_ignores_pins(self, client, db_session, seeded_db):
        """
        Create a solver run with respect_pins=False, verify pinned events
        are not locked and may get different coordinates.
        """
        seed = seeded_db

        tt = Timetable(term_id=seed.term_id, is_active=True)
        db_session.add(tt)
        db_session.flush()

        pinned_ts = seed.timeslots_by_day_slot[(0, 0)]
        asg = TimetableAssignment(
            timetable_id=tt.id,
            cohort_id=seed.cohorts_by_code["BSCS-1A"],
            subject_id=seed.subjects_by_code["CS101"],
            timeslot_id=pinned_ts,
            room_id=seed.rooms_by_code["R101"],
            instructor_id=seed.instructor_ids[0],
            is_pinned=True,
        )
        db_session.add(asg)
        db_session.commit()

        payload = {
            "term_id": str(seed.term_id),
            "respect_pins": False,
            "target_timetable_id": str(tt.id),
            "config": {
                "population_size": 10,
                "max_generations": 100,
                "stagnation_limit": 30,
            },
        }
        create_res = client.post("/api/solvers", json=payload)
        assert create_res.status_code == 201
        solver_id = create_res.json()["solver_id"]

        client.post(f"/api/solvers/{solver_id}/start")

        for _ in range(100):
            progress = client.get(f"/api/solvers/{solver_id}/progress").json()
            if progress["status"] in ["completed", "failed"]:
                break
            time.sleep(0.05)

        assert progress["status"] == "completed"

        # The solver should have completed — we don't assert exact coordinates
        # because respect_pins=False means the solver is free to reassign
        schedule = progress["best_schedule"]
        assert schedule is not None
        assert len(schedule["assignments"]) > 0

        client.delete(f"/api/solvers/{solver_id}")


class TestUpdatePinnedAssignment:
    def test_update_pinned_assignment_details(self, client, db_session, seeded_db):
        """Update a pinned assignment's room and instructor via mutation."""
        seed = seeded_db
        tt_id, asg_ids = _create_timetable_with_assignments(
            db_session,
            seed,
            [("BSCS-1A", "CS101", (0, 0), "R101", 0)],
        )

        # Pin it first
        client.post(
            "/api/graphql",
            json={
                "query": f"""
                mutation {{
                    toggleAssignmentPin(id: "{asg_ids[0]}", isPinned: true)
                }}
            """
            },
        )

        # Update details
        new_room = str(seed.rooms_by_code["R102"])
        new_inst = str(seed.instructor_ids[2])  # Alice

        res = client.post(
            "/api/graphql",
            json={
                "query": f"""
                mutation {{
                    updateAssignmentDetails(
                        id: "{asg_ids[0]}",
                        roomId: "{new_room}",
                        instructorId: "{new_inst}"
                    )
                }}
            """
            },
        )
        assert res.status_code == 200
        assert res.json()["data"]["updateAssignmentDetails"] is True

        # Verify in DB
        asg = db_session.get(TimetableAssignment, asg_ids[0])
        db_session.refresh(asg)
        assert asg.room_id == seed.rooms_by_code["R102"]
        assert asg.instructor_id == seed.instructor_ids[2]
        assert asg.is_pinned is True  # Should remain pinned


@requires_solver
class TestMonWedClumpSpillover:
    def test_multi_cohort_mon_wed_clump_pin_spillover(
        self, client, db_session, seeded_db
    ):
        """
        Pin multiple events for different cohorts strictly into Monday-Wednesday timeslots (day 0, 1, 2).
        Run the solver with respect_pins=True.
        Verify that:
        1. Pinned Mon-Wed events remain strictly locked at their pinned coordinates.
        2. Remaining unpinned events are scheduled by the engine without hard violations.
        """
        seed = seeded_db

        tt = Timetable(term_id=seed.term_id, is_active=True)
        db_session.add(tt)
        db_session.flush()

        # Pin BSCS-1A CS101 at Monday slot 0 (day 0, slot 0)
        # Pin BSCS-1B CS101 at Tuesday slot 0 (day 1, slot 0)
        # Pin BSCS-2A MATH201 at Wednesday slot 0 (day 2, slot 0)
        mon_wed_pins = [
            ("BSCS-1A", "CS101", (0, 0), "R101", 0),
            ("BSCS-1B", "CS101", (1, 0), "R102", 2),
            ("BSCS-2A", "MATH201", (2, 0), "R103", 1),
        ]

        pinned_ts_map = {}
        for cohort_code, subj_code, (day, slot), room_code, inst_idx in mon_wed_pins:
            ts_id = seed.timeslots_by_day_slot[(day, slot)]
            asg = TimetableAssignment(
                timetable_id=tt.id,
                cohort_id=seed.cohorts_by_code[cohort_code],
                subject_id=seed.subjects_by_code[subj_code],
                timeslot_id=ts_id,
                room_id=seed.rooms_by_code[room_code],
                instructor_id=seed.instructor_ids[inst_idx],
                is_pinned=True,
            )
            db_session.add(asg)
            pinned_ts_map[(cohort_code, subj_code)] = ts_id

        db_session.commit()

        # Solve
        payload = {
            "term_id": str(seed.term_id),
            "respect_pins": True,
            "target_timetable_id": str(tt.id),
            "config": {
                "population_size": 15,
                "max_generations": 200,
                "stagnation_limit": 50,
            },
        }

        res = client.post("/api/solvers", json=payload)
        assert res.status_code == 201
        solver_id = res.json()["solver_id"]

        client.post(f"/api/solvers/{solver_id}/start")

        for _ in range(100):
            progress = client.get(f"/api/solvers/{solver_id}/progress").json()
            if progress["status"] in ["completed", "failed"]:
                break
            time.sleep(0.05)

        assert progress["status"] == "completed"
        assert progress["hard_violations"] == 0

        # Verify DB persistence of pinned coordinates
        db_session.expire_all()
        persisted_asgs = (
            db_session.query(TimetableAssignment).filter_by(timetable_id=tt.id).all()
        )
        assert len(persisted_asgs) == 10  # All 10 enrollments in seeded_db scheduled

        # Check that pinned ones stayed at Mon-Wed slots
        for (cohort_code, subj_code), expected_ts in pinned_ts_map.items():
            matching = [
                a
                for a in persisted_asgs
                if a.cohort_id == seed.cohorts_by_code[cohort_code]
                and a.subject_id == seed.subjects_by_code[subj_code]
            ]
            assert len(matching) == 1
            assert matching[0].is_pinned is True
            assert matching[0].timeslot_id == expected_ts

        client.delete(f"/api/solvers/{solver_id}")


@requires_solver
class TestMultiPinImmutability:
    def test_multi_pin_stress_test_high_generations_and_mutation(
        self, client, db_session, seeded_db
    ):
        """
        Stress test: Pin 5 events across all cohorts.
        Run the solver with high generation count and elevated mutation/crossover rates.
        Verify that 100% of pinned events retain exact coordinates and is_pinned=True.
        """
        seed = seeded_db

        tt = Timetable(term_id=seed.term_id, is_active=True)
        db_session.add(tt)
        db_session.flush()

        pins_spec = [
            ("BSCS-1A", "CS101", (0, 0), "R101", 0),
            ("BSCS-1A", "CS101L", (0, 1), "LAB1", 0),
            ("BSCS-1B", "CS101", (1, 0), "R102", 2),
            ("BSCS-2A", "MATH201", (2, 1), "R103", 1),
            ("BSCS-2B", "PE101", (3, 2), "GYM1", 1),
        ]

        expected_coords = {}
        for cohort_code, subj_code, (day, slot), room_code, inst_idx in pins_spec:
            ts_id = seed.timeslots_by_day_slot[(day, slot)]
            room_id = seed.rooms_by_code[room_code]
            inst_id = seed.instructor_ids[inst_idx]

            asg = TimetableAssignment(
                timetable_id=tt.id,
                cohort_id=seed.cohorts_by_code[cohort_code],
                subject_id=seed.subjects_by_code[subj_code],
                timeslot_id=ts_id,
                room_id=room_id,
                instructor_id=inst_id,
                is_pinned=True,
            )
            db_session.add(asg)
            expected_coords[(cohort_code, subj_code)] = (ts_id, room_id, inst_id)

        db_session.commit()

        # High generation & mutation stress run
        payload = {
            "term_id": str(seed.term_id),
            "respect_pins": True,
            "target_timetable_id": str(tt.id),
            "config": {
                "population_size": 20,
                "max_generations": 300,
                "mutation_rate": 0.25,
                "crossover_probability": 0.8,
                "stagnation_limit": 80,
            },
        }

        res = client.post("/api/solvers", json=payload)
        assert res.status_code == 201
        solver_id = res.json()["solver_id"]

        client.post(f"/api/solvers/{solver_id}/start")

        for _ in range(120):
            progress = client.get(f"/api/solvers/{solver_id}/progress").json()
            if progress["status"] in ["completed", "failed"]:
                break
            time.sleep(0.05)

        assert progress["status"] == "completed"
        assert progress["hard_violations"] == 0

        # Assert every single pinned assignment is 100% unmoved in DB
        db_session.expire_all()
        persisted = (
            db_session.query(TimetableAssignment).filter_by(timetable_id=tt.id).all()
        )
        assert len(persisted) == 10

        for (cohort_code, subj_code), (
            exp_ts,
            exp_rm,
            exp_inst,
        ) in expected_coords.items():
            matching = [
                a
                for a in persisted
                if a.cohort_id == seed.cohorts_by_code[cohort_code]
                and a.subject_id == seed.subjects_by_code[subj_code]
            ]
            assert len(matching) == 1, (
                f"Missing assignment for {cohort_code}/{subj_code}"
            )
            asg = matching[0]
            assert asg.is_pinned is True, (
                f"Unpinned status changed for {cohort_code}/{subj_code}"
            )
            assert asg.timeslot_id == exp_ts, (
                f"Timeslot moved for {cohort_code}/{subj_code}"
            )
            assert asg.room_id == exp_rm, f"Room moved for {cohort_code}/{subj_code}"
            assert asg.instructor_id == exp_inst, (
                f"Instructor moved for {cohort_code}/{subj_code}"
            )

        client.delete(f"/api/solvers/{solver_id}")

    def test_multi_pin_scattered_weekly_distribution(
        self, client, db_session, seeded_db
    ):
        """
        Pin events scattered across Mon, Wed, and Fri.
        Verify solver respects all distant day pins without displacement.
        """
        seed = seeded_db

        tt = Timetable(term_id=seed.term_id, is_active=True)
        db_session.add(tt)
        db_session.flush()

        pins_spec = [
            ("BSCS-1A", "CS101", (0, 0), "R101", 0),  # Mon slot 0
            ("BSCS-1B", "PE101", (2, 1), "GYM1", 1),  # Wed slot 1
            ("BSCS-2A", "MATH201", (4, 2), "R103", 2),  # Fri slot 2
        ]

        expected_coords = {}
        for cohort_code, subj_code, (day, slot), room_code, inst_idx in pins_spec:
            ts_id = seed.timeslots_by_day_slot[(day, slot)]
            room_id = seed.rooms_by_code[room_code]
            inst_id = seed.instructor_ids[inst_idx]

            asg = TimetableAssignment(
                timetable_id=tt.id,
                cohort_id=seed.cohorts_by_code[cohort_code],
                subject_id=seed.subjects_by_code[subj_code],
                timeslot_id=ts_id,
                room_id=room_id,
                instructor_id=inst_id,
                is_pinned=True,
            )
            db_session.add(asg)
            expected_coords[(cohort_code, subj_code)] = (ts_id, room_id, inst_id)

        db_session.commit()

        payload = {
            "term_id": str(seed.term_id),
            "respect_pins": True,
            "target_timetable_id": str(tt.id),
            "config": {"population_size": 15, "max_generations": 150},
        }

        res = client.post("/api/solvers", json=payload)
        assert res.status_code == 201
        solver_id = res.json()["solver_id"]

        client.post(f"/api/solvers/{solver_id}/start")

        for _ in range(100):
            progress = client.get(f"/api/solvers/{solver_id}/progress").json()
            if progress["status"] in ["completed", "failed"]:
                break
            time.sleep(0.05)

        assert progress["status"] == "completed"
        assert progress["hard_violations"] == 0

        db_session.expire_all()
        persisted = (
            db_session.query(TimetableAssignment).filter_by(timetable_id=tt.id).all()
        )

        for (cohort_code, subj_code), (
            exp_ts,
            exp_rm,
            exp_inst,
        ) in expected_coords.items():
            matching = [
                a
                for a in persisted
                if a.cohort_id == seed.cohorts_by_code[cohort_code]
                and a.subject_id == seed.subjects_by_code[subj_code]
            ]
            assert len(matching) == 1
            asg = matching[0]
            assert asg.is_pinned is True
            assert asg.timeslot_id == exp_ts
            assert asg.room_id == exp_rm
            assert asg.instructor_id == exp_inst

        client.delete(f"/api/solvers/{solver_id}")

    def test_multi_pin_same_instructor_multiple_cohorts(
        self, client, db_session, seeded_db
    ):
        """
        Pin 2 classes for the SAME instructor across different cohorts.
        Verify solver retains instructor locks without swapping.
        """
        seed = seeded_db

        tt = Timetable(term_id=seed.term_id, is_active=True)
        db_session.add(tt)
        db_session.flush()

        # Jane Smith (instructor 0) teaches CS101 for BSCS-1A and CS101L for BSCS-1A
        # Pin her CS101 at Mon slot 0 and CS101L at Mon slot 1
        pins_spec = [
            ("BSCS-1A", "CS101", (0, 0), "R101", 0),
            ("BSCS-1A", "CS101L", (0, 1), "LAB1", 0),
        ]

        expected_coords = {}
        for cohort_code, subj_code, (day, slot), room_code, inst_idx in pins_spec:
            ts_id = seed.timeslots_by_day_slot[(day, slot)]
            room_id = seed.rooms_by_code[room_code]
            inst_id = seed.instructor_ids[inst_idx]

            asg = TimetableAssignment(
                timetable_id=tt.id,
                cohort_id=seed.cohorts_by_code[cohort_code],
                subject_id=seed.subjects_by_code[subj_code],
                timeslot_id=ts_id,
                room_id=room_id,
                instructor_id=inst_id,
                is_pinned=True,
            )
            db_session.add(asg)
            expected_coords[(cohort_code, subj_code)] = (ts_id, room_id, inst_id)

        db_session.commit()

        payload = {
            "term_id": str(seed.term_id),
            "respect_pins": True,
            "target_timetable_id": str(tt.id),
            "config": {"population_size": 15, "max_generations": 150},
        }

        res = client.post("/api/solvers", json=payload)
        assert res.status_code == 201
        solver_id = res.json()["solver_id"]

        client.post(f"/api/solvers/{solver_id}/start")

        for _ in range(100):
            progress = client.get(f"/api/solvers/{solver_id}/progress").json()
            if progress["status"] in ["completed", "failed"]:
                break
            time.sleep(0.05)

        assert progress["status"] == "completed"
        assert progress["hard_violations"] == 0

        db_session.expire_all()
        persisted = (
            db_session.query(TimetableAssignment).filter_by(timetable_id=tt.id).all()
        )

        for (cohort_code, subj_code), (
            exp_ts,
            exp_rm,
            exp_inst,
        ) in expected_coords.items():
            matching = [
                a
                for a in persisted
                if a.cohort_id == seed.cohorts_by_code[cohort_code]
                and a.subject_id == seed.subjects_by_code[subj_code]
            ]
            assert len(matching) == 1
            asg = matching[0]
            assert asg.is_pinned is True
            assert asg.timeslot_id == exp_ts
            assert asg.room_id == exp_rm
            assert asg.instructor_id == exp_inst

        client.delete(f"/api/solvers/{solver_id}")

    def test_moved_pinned_assignment_persists_new_position_after_rerun(
        self, client, db_session, seeded_db
    ):
        """
        Scenario:
        1. Pin an assignment to Tuesday slot 1 (day 1, slot 1).
        2. Move the pinned assignment to Monday 1st period (day 0, slot 0) via GraphQL mutation.
        3. Re-run the solver with respect_pins=True.
        4. Verify the assignment remains locked at Monday 1st period (day 0, slot 0) post-solver, NOT returning to Tuesday.
        """
        seed = seeded_db

        tt = Timetable(term_id=seed.term_id, is_active=True)
        db_session.add(tt)
        db_session.flush()

        tuesday_ts = seed.timeslots_by_day_slot[(1, 1)]  # Tuesday mid (slot 1)
        monday_ts = seed.timeslots_by_day_slot[(0, 0)]  # Monday 1st period (slot 0)

        asg = TimetableAssignment(
            timetable_id=tt.id,
            cohort_id=seed.cohorts_by_code["BSCS-1A"],
            subject_id=seed.subjects_by_code["CS101"],
            timeslot_id=tuesday_ts,
            room_id=seed.rooms_by_code["R101"],
            instructor_id=seed.instructor_ids[0],
            is_pinned=True,
        )
        db_session.add(asg)
        db_session.commit()
        asg_id = str(asg.id)

        # Move pinned class to Monday 1st period
        res = client.post(
            "/api/graphql",
            json={
                "query": f"""
                mutation {{
                    updateAssignmentDetails(
                        id: "{asg_id}",
                        dayOfWeek: 0,
                        slotIndex: 0,
                        isPinned: true
                    )
                }}
            """
            },
        )
        assert res.status_code == 200
        assert res.json()["data"]["updateAssignmentDetails"] is True

        # Re-run solver
        payload = {
            "term_id": str(seed.term_id),
            "respect_pins": True,
            "target_timetable_id": str(tt.id),
            "config": {"population_size": 10, "max_generations": 100},
        }

        solve_res = client.post("/api/solvers", json=payload)
        assert solve_res.status_code == 201
        solver_id = solve_res.json()["solver_id"]

        client.post(f"/api/solvers/{solver_id}/start")

        for _ in range(100):
            progress = client.get(f"/api/solvers/{solver_id}/progress").json()
            if progress["status"] in ["completed", "failed"]:
                break
            time.sleep(0.05)

        assert progress["status"] == "completed"

        # Verify in DB: Must be at Monday 1st period (monday_ts), NOT Tuesday (tuesday_ts)
        db_session.expire_all()
        persisted_asg = (
            db_session.query(TimetableAssignment)
            .filter_by(
                timetable_id=tt.id,
                cohort_id=seed.cohorts_by_code["BSCS-1A"],
                subject_id=seed.subjects_by_code["CS101"],
            )
            .first()
        )
        assert persisted_asg is not None
        assert persisted_asg.is_pinned is True
        assert persisted_asg.timeslot_id == monday_ts, (
            f"Expected Monday slot ({monday_ts}), but found {persisted_asg.timeslot_id} (Tuesday was {tuesday_ts})"
        )

        client.delete(f"/api/solvers/{solver_id}")
