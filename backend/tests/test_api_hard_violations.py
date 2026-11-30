"""
Integration tests for Hard Violation expectations.

Tests scenarios where the solver is expected to report hard_violations > 0
or reject the input outright due to constraint violations.
"""

import time
import pytest

from conftest import requires_solver


def _poll_solver(client, solver_id, timeout=5.0, interval=0.05):
    """Start solver, poll until completed/failed, return final progress."""
    client.post(f"/api/solvers/{solver_id}/start")
    for _ in range(int(timeout / interval)):
        progress = client.get(f"/api/solvers/{solver_id}/progress").json()
        if progress["status"] in ["completed", "failed"]:
            return progress
        time.sleep(interval)
    return progress


@requires_solver
class TestHardViolations:
    def test_unsolvable_single_timeslot_two_cohort_events(self, client):
        """
        1 timeslot, 2 events for same cohort → cohort overlap impossible to resolve.
        """
        payload = {
            "timeslots": [0],
            "events": [
                {"event_id": 1, "cohort_id": 1, "subject_id": 10},
                {"event_id": 2, "cohort_id": 1, "subject_id": 20},
            ],
            "instructors": [
                {"id": 100, "subjects": [10, 20], "availabilities": [0]},
            ],
            "rooms": [
                {"id": 500, "modality_id": 1, "availabilities": [0]},
                {"id": 501, "modality_id": 1, "availabilities": [0]},
            ],
            "subject_modalities": {10: 1, 20: 1},
            "config": {
                "population_size": 10,
                "max_generations": 50,
                "stagnation_limit": 20,
                "stagnate_on_hard_only": True,
            },
        }

        res = client.post("/api/solvers", json=payload)
        assert res.status_code == 201
        solver_id = res.json()["solver_id"]

        progress = _poll_solver(client, solver_id)
        assert progress["status"] == "completed"
        assert progress["hard_violations"] > 0, (
            "Same cohort in same timeslot must produce hard violations"
        )

        client.delete(f"/api/solvers/{solver_id}")

    def test_unsolvable_no_qualified_instructor(self, client):
        """
        Events reference a subject but no instructor is qualified to teach it.
        The solver should reject with a MissingSubjectModalityError or produce violations.
        """
        payload = {
            "timeslots": [0, 1],
            "events": [
                {"event_id": 1, "cohort_id": 1, "subject_id": 10},
            ],
            "instructors": [
                # Instructor teaches subject 20 only
                {"id": 100, "subjects": [20], "availabilities": [0, 1]},
            ],
            "rooms": [
                {"id": 500, "modality_id": 1, "availabilities": [0, 1]},
            ],
            "subject_modalities": {10: 1},
            "config": {
                "population_size": 10,
                "max_generations": 50,
            },
        }

        res = client.post("/api/solvers", json=payload)

        if res.status_code == 400:
            # Input validation caught it
            assert "detail" in res.json()
        else:
            # Solver accepted but should produce violations
            assert res.status_code == 201
            solver_id = res.json()["solver_id"]
            progress = _poll_solver(client, solver_id)
            assert progress["hard_violations"] > 0
            client.delete(f"/api/solvers/{solver_id}")

    def test_insufficient_rooms_causes_violations(self, client):
        """
        More events than rooms × timeslots → pigeonhole forces room collisions.
        3 events, 1 room, 2 timeslots → at least 1 room collision.
        """
        payload = {
            "timeslots": [0, 1],
            "events": [
                {"event_id": 1, "cohort_id": 1, "subject_id": 10},
                {"event_id": 2, "cohort_id": 2, "subject_id": 10},
                {"event_id": 3, "cohort_id": 3, "subject_id": 10},
            ],
            "instructors": [
                {"id": 100, "subjects": [10], "availabilities": [0, 1]},
                {"id": 101, "subjects": [10], "availabilities": [0, 1]},
                {"id": 102, "subjects": [10], "availabilities": [0, 1]},
            ],
            "rooms": [
                {"id": 500, "modality_id": 1, "availabilities": [0, 1]},
            ],
            "subject_modalities": {10: 1},
            "config": {
                "population_size": 10,
                "max_generations": 100,
                "stagnation_limit": 30,
                "stagnate_on_hard_only": True,
            },
        }

        res = client.post("/api/solvers", json=payload)
        assert res.status_code == 201
        solver_id = res.json()["solver_id"]

        progress = _poll_solver(client, solver_id)
        assert progress["status"] == "completed"
        assert progress["hard_violations"] > 0, (
            "3 events into 1 room × 2 slots must produce room collisions"
        )

        client.delete(f"/api/solvers/{solver_id}")

    def test_instructor_overload_causes_violations(self, client):
        """
        Single instructor, more events than available timeslots.
        2 timeslots, 3 events, 1 instructor → instructor collision.
        """
        payload = {
            "timeslots": [0, 1],
            "events": [
                {"event_id": 1, "cohort_id": 1, "subject_id": 10},
                {"event_id": 2, "cohort_id": 2, "subject_id": 10},
                {"event_id": 3, "cohort_id": 3, "subject_id": 10},
            ],
            "instructors": [
                {"id": 100, "subjects": [10], "availabilities": [0, 1]},
            ],
            "rooms": [
                {"id": 500, "modality_id": 1, "availabilities": [0, 1]},
                {"id": 501, "modality_id": 1, "availabilities": [0, 1]},
                {"id": 502, "modality_id": 1, "availabilities": [0, 1]},
            ],
            "subject_modalities": {10: 1},
            "config": {
                "population_size": 10,
                "max_generations": 100,
                "stagnation_limit": 30,
                "stagnate_on_hard_only": True,
            },
        }

        res = client.post("/api/solvers", json=payload)
        assert res.status_code == 201
        solver_id = res.json()["solver_id"]

        progress = _poll_solver(client, solver_id)
        assert progress["status"] == "completed"
        assert progress["hard_violations"] > 0, (
            "3 events with 1 instructor in 2 slots must produce instructor collisions"
        )

        client.delete(f"/api/solvers/{solver_id}")

    def test_room_blocked_all_timeslots_causes_violations(self, client):
        """
        Room has zero available timeslots → events needing that modality
        get forced violations.
        """
        payload = {
            "timeslots": [0, 1, 2],
            "events": [
                {"event_id": 1, "cohort_id": 1, "subject_id": 10},
            ],
            "instructors": [
                {"id": 100, "subjects": [10], "availabilities": [0, 1, 2]},
            ],
            "rooms": [
                # Room has no availabilities
                {"id": 500, "modality_id": 1, "availabilities": []},
            ],
            "subject_modalities": {10: 1},
            "config": {
                "population_size": 10,
                "max_generations": 50,
                "stagnation_limit": 20,
                "stagnate_on_hard_only": True,
            },
        }

        res = client.post("/api/solvers", json=payload)
        # Depending on implementation, this might be rejected at input validation
        if res.status_code == 400:
            assert "detail" in res.json()
        else:
            assert res.status_code == 201
            solver_id = res.json()["solver_id"]
            progress = _poll_solver(client, solver_id)
            assert progress["hard_violations"] > 0
            client.delete(f"/api/solvers/{solver_id}")

    def test_instructor_blocked_all_timeslots(self, client):
        """
        Instructor has zero available timeslots → events requiring that
        instructor get forced violations.
        """
        payload = {
            "timeslots": [0, 1, 2],
            "events": [
                {"event_id": 1, "cohort_id": 1, "subject_id": 10},
            ],
            "instructors": [
                # Instructor teaches the subject but has no availabilities
                {"id": 100, "subjects": [10], "availabilities": []},
            ],
            "rooms": [
                {"id": 500, "modality_id": 1, "availabilities": [0, 1, 2]},
            ],
            "subject_modalities": {10: 1},
            "config": {
                "population_size": 10,
                "max_generations": 50,
                "stagnation_limit": 20,
                "stagnate_on_hard_only": True,
            },
        }

        res = client.post("/api/solvers", json=payload)
        if res.status_code == 400:
            assert "detail" in res.json()
        else:
            assert res.status_code == 201
            solver_id = res.json()["solver_id"]
            progress = _poll_solver(client, solver_id)
            assert progress["hard_violations"] > 0
            client.delete(f"/api/solvers/{solver_id}")

    def test_modality_mismatch_no_rooms(self, client):
        """
        Subject requires modality 2 (Lab) but only modality 1 (Lecture) rooms exist.
        Should produce hard violations due to modality constraint.
        """
        payload = {
            "timeslots": [0, 1, 2],
            "events": [
                {"event_id": 1, "cohort_id": 1, "subject_id": 10},
            ],
            "instructors": [
                {"id": 100, "subjects": [10], "availabilities": [0, 1, 2]},
            ],
            "rooms": [
                # Only modality 1 rooms
                {"id": 500, "modality_id": 1, "availabilities": [0, 1, 2]},
            ],
            # Subject requires modality 2
            "subject_modalities": {10: 2},
            "config": {
                "population_size": 10,
                "max_generations": 100,
                "stagnation_limit": 30,
                "stagnate_on_hard_only": True,
            },
        }

        res = client.post("/api/solvers", json=payload)
        if res.status_code == 400:
            assert "detail" in res.json()
        else:
            assert res.status_code == 201
            solver_id = res.json()["solver_id"]
            progress = _poll_solver(client, solver_id)
            assert progress["status"] == "completed"
            assert progress["hard_violations"] > 0
            client.delete(f"/api/solvers/{solver_id}")

    def test_instructor_max_units_exceeded_causes_hard_violations(self, client):
        """
        Two 3-unit events taught across two distinct timeslots (no time clash)
        still force hard_violations > 0 when the sole qualified instructor has
        max_units = 3.
        """
        payload = {
            "timeslots": [
                {"id": 0, "day_of_week": 0, "slot_index": 0},
                {"id": 1, "day_of_week": 0, "slot_index": 1},
            ],
            "events": [
                {"event_id": 1, "cohort_id": 1, "subject_id": 10, "units": 3},
                {"event_id": 2, "cohort_id": 2, "subject_id": 10, "units": 3},
            ],
            "instructors": [
                {
                    "id": 100,
                    "subjects": [10],
                    "availabilities": [0, 1],
                    "max_units": 3,
                },
            ],
            "rooms": [
                {"id": 500, "modality_id": 1, "availabilities": [0, 1]},
                {"id": 501, "modality_id": 1, "availabilities": [0, 1]},
            ],
            "subject_modalities": {10: 1},
            "config": {
                "population_size": 8,
                "max_generations": 30,
            },
        }

        res = client.post("/api/solvers", json=payload)
        assert res.status_code == 201
        solver_id = res.json()["solver_id"]

        progress = _poll_solver(client, solver_id)
        assert progress["status"] == "completed"
        assert progress["hard_violations"] > 0
        client.delete(f"/api/solvers/{solver_id}")

    def test_soft_weights_and_balance_config_accepted(self, client):
        """
        Verify new soft weights (room_stability_weight, instructor_workload_balance_weight,
        cohort_gap_weight, instructor_preference_weight) flow cleanly to C++ solver.
        """
        payload = {
            "timeslots": [
                {"id": 0, "day_of_week": 0, "slot_index": 0},
                {"id": 1, "day_of_week": 0, "slot_index": 1},
            ],
            "events": [
                {"event_id": 1, "cohort_id": 1, "subject_id": 10, "units": 3},
                {"event_id": 2, "cohort_id": 2, "subject_id": 10, "units": 3},
            ],
            "instructors": [
                {
                    "id": 100,
                    "subjects": [10],
                    "availabilities": [0, 1],
                    "max_units": 6,
                },
                {
                    "id": 101,
                    "subjects": [10],
                    "availabilities": [0, 1],
                    "max_units": 6,
                },
            ],
            "rooms": [
                {"id": 500, "modality_id": 1, "availabilities": [0, 1]},
                {"id": 501, "modality_id": 1, "availabilities": [0, 1]},
            ],
            "subject_modalities": {10: 1},
            "config": {
                "population_size": 10,
                "max_generations": 50,
                "instructor_preference_weight": 2.0,
                "cohort_gap_weight": 2.5,
                "room_stability_weight": 1.5,
                "instructor_workload_balance_weight": 3.0,
            },
        }

        res = client.post("/api/solvers", json=payload)
        assert res.status_code == 201
        solver_id = res.json()["solver_id"]

        progress = _poll_solver(client, solver_id)
        assert progress["status"] == "completed"
        assert progress["hard_violations"] == 0
        client.delete(f"/api/solvers/{solver_id}")
