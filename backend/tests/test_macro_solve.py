"""
Macro solve tests — migrated to shared conftest.py fixtures.

Tests the full solver lifecycle through the REST API using raw payloads
(ScheduleRequestSchema), including cancellation, complex puzzles,
early stopping, pinning, and time-aware overlap detection.
"""

import time
import pytest

from conftest import requires_solver


def get_valid_payload():
    """Generates a minimal valid payload for a small solvable scheduling problem."""
    return {
        "timeslots": [0, 1, 2, 3, 4, 5],
        "events": [
            {"event_id": 101, "cohort_id": 1, "subject_id": 10},
            {"event_id": 102, "cohort_id": 1, "subject_id": 20},
            {"event_id": 103, "cohort_id": 2, "subject_id": 10},
        ],
        "instructors": [
            {"id": 1001, "subjects": [10], "availabilities": [0, 1, 2, 3, 4, 5]},
            {"id": 1002, "subjects": [20], "availabilities": [0, 1, 2, 3, 4, 5]},
        ],
        "rooms": [{"id": 501, "modality_id": 1, "availabilities": [0, 1, 2, 3, 4, 5]}],
        "subject_modalities": {10: 1, 20: 1},
        "config": {
            "population_size": 10,
            "max_generations": 50,
            "crossover_probability": 0.5,
            "mutation_rate": 0.05,
        },
    }


def _poll_until_done(
    client, solver_id, timeout=10.0, interval=0.1, start_if_ready=True
):
    """Poll solver progress until completed/failed."""
    if start_if_ready:
        init_progress = client.get(f"/api/solvers/{solver_id}/progress").json()
        if init_progress["status"] == "ready":
            client.post(f"/api/solvers/{solver_id}/start")
    for _ in range(int(timeout / interval)):
        progress = client.get(f"/api/solvers/{solver_id}/progress").json()
        if progress["status"] in ["completed", "failed"]:
            return progress
        time.sleep(interval)
    return progress


@requires_solver
class TestFullSolvingLifecycle:
    def test_full_solving_lifecycle(self, client):
        payload = get_valid_payload()

        # 1. Initialize Solver Task
        create_response = client.post("/api/solvers", json=payload)
        assert create_response.status_code == 201
        solver_id = create_response.json()["solver_id"]
        assert create_response.json()["status"] == "ready"

        # 2. Check Initial Progress
        progress_response = client.get(f"/api/solvers/{solver_id}/progress")
        assert progress_response.status_code == 200
        assert progress_response.json()["status"] == "ready"
        assert progress_response.json()["best_schedule"] is None

        # 3. Start Solver
        start_response = client.post(f"/api/solvers/{solver_id}/start")
        assert start_response.status_code == 200
        assert start_response.json()["status"] == "running"

        # 4. Poll until completion
        progress = _poll_until_done(client, solver_id, timeout=5.0)

        # 5. Assertions
        assert progress["status"] == "completed"
        assert progress["hard_violations"] == 0

        res_schedule = progress["best_schedule"]
        assert res_schedule is not None
        assignments = res_schedule["assignments"]
        assert len(assignments) == 3

        room_occupancy = {}
        instructor_occupancy = {}
        for assign in assignments:
            rs = (assign["room_id"], assign["timeslot_id"])
            assert rs not in room_occupancy, (
                f"Room {rs[0]} double-booked at slot {rs[1]}"
            )
            room_occupancy[rs] = assign["event_id"]

            ins = (assign["instructor_id"], assign["timeslot_id"])
            assert ins not in instructor_occupancy, (
                f"Instructor {ins[0]} double-booked at slot {ins[1]}"
            )
            instructor_occupancy[ins] = assign["event_id"]

        # 6. Delete
        delete_response = client.delete(f"/api/solvers/{solver_id}")
        assert delete_response.status_code == 200

        # 7. Verify deletion
        poll_deleted = client.get(f"/api/solvers/{solver_id}/progress")
        assert poll_deleted.status_code == 404


@requires_solver
class TestInvalidPayload:
    def test_invalid_solver_payload_rejection(self, client):
        invalid_payload = get_valid_payload()
        invalid_payload["subject_modalities"] = {}

        response = client.post("/api/solvers", json=invalid_payload)
        assert response.status_code == 400
        data = response.json()
        assert "detail" in data
        assert data["detail"]["error_type"] == "MissingSubjectModalityError"


@requires_solver
class TestSolverCancellation:
    def test_solver_cancellation_flow(self, client):
        payload = get_valid_payload()
        payload["config"]["max_generations"] = 10000

        solver_id = client.post("/api/solvers", json=payload).json()["solver_id"]
        client.post(f"/api/solvers/{solver_id}/start")
        time.sleep(0.05)

        cancel_res = client.post(f"/api/solvers/{solver_id}/cancel")
        assert cancel_res.status_code == 200

        for _ in range(50):
            progress = client.get(f"/api/solvers/{solver_id}/progress").json()
            if progress["status"] == "failed":
                break
            time.sleep(0.01)

        assert progress["status"] == "failed"
        assert progress["error_message"] == "Solver execution canceled by user."
        client.delete(f"/api/solvers/{solver_id}")


@requires_solver
class TestComplexPuzzle:
    def test_complex_predetermined_puzzle(self, client):
        """Circular puzzle with exactly two valid solutions."""
        payload = {
            "timeslots": [0, 1, 2],
            "events": [
                {"event_id": 101, "cohort_id": 1, "subject_id": 10},
                {"event_id": 102, "cohort_id": 2, "subject_id": 10},
                {"event_id": 103, "cohort_id": 1, "subject_id": 20},
                {"event_id": 104, "cohort_id": 2, "subject_id": 20},
                {"event_id": 105, "cohort_id": 1, "subject_id": 30},
                {"event_id": 106, "cohort_id": 2, "subject_id": 30},
            ],
            "instructors": [
                {"id": 1001, "subjects": [10], "availabilities": [0, 1]},
                {"id": 1002, "subjects": [20], "availabilities": [1, 2]},
                {"id": 1003, "subjects": [30], "availabilities": [2, 0]},
            ],
            "rooms": [
                {"id": 501, "modality_id": 1, "availabilities": [0, 1]},
                {"id": 502, "modality_id": 2, "availabilities": [1, 2]},
                {"id": 503, "modality_id": 3, "availabilities": [2, 0]},
            ],
            "subject_modalities": {10: 1, 20: 2, 30: 3},
            "config": {
                "population_size": 30,
                "max_generations": 1000,
                "crossover_probability": 0.5,
                "mutation_rate": 0.1,
                "lambda_initial": 100.0,
                "lambda_max": 10000.0,
                "lambda_exponent": 2.0,
            },
        }

        res = client.post("/api/solvers", json=payload)
        assert res.status_code == 201
        solver_id = res.json()["solver_id"]

        client.post(f"/api/solvers/{solver_id}/start")
        progress = _poll_until_done(client, solver_id, timeout=10.0)

        assert progress["status"] == "completed"
        assert progress["hard_violations"] == 0

        assignments = {
            a["event_id"]: a for a in progress["best_schedule"]["assignments"]
        }
        assert len(assignments) == 6

        # Verify room constraints
        assert assignments[101]["room_id"] == 501
        assert assignments[102]["room_id"] == 501
        assert assignments[103]["room_id"] == 502
        assert assignments[104]["room_id"] == 502
        assert assignments[105]["room_id"] == 503
        assert assignments[106]["room_id"] == 503

        # Verify instructor constraints
        assert assignments[101]["instructor_id"] == 1001
        assert assignments[102]["instructor_id"] == 1001
        assert assignments[103]["instructor_id"] == 1002
        assert assignments[104]["instructor_id"] == 1002
        assert assignments[105]["instructor_id"] == 1003
        assert assignments[106]["instructor_id"] == 1003

        # Check Option A or B
        slots = {
            eid: assignments[eid]["timeslot_id"]
            for eid in [101, 102, 103, 104, 105, 106]
        }
        option_a = (
            slots[101] == 0
            and slots[102] == 1
            and slots[103] == 1
            and slots[104] == 2
            and slots[105] == 2
            and slots[106] == 0
        )
        option_b = (
            slots[101] == 1
            and slots[102] == 0
            and slots[103] == 2
            and slots[104] == 1
            and slots[105] == 0
            and slots[106] == 2
        )
        assert option_a or option_b

        client.delete(f"/api/solvers/{solver_id}")


@requires_solver
class TestEarlyStopping:
    def test_early_stopping_soft_stagnation(self, client):
        payload = get_valid_payload()
        payload["config"] = {
            "population_size": 10,
            "max_generations": 500,
            "stagnation_limit": 15,
            "stagnate_on_hard_only": False,
        }

        res = client.post("/api/solvers", json=payload)
        assert res.status_code == 201
        solver_id = res.json()["solver_id"]

        progress = _poll_until_done(client, solver_id, timeout=5.0, interval=0.05)

        assert progress["status"] == "completed"
        assert progress["hard_violations"] == 0
        assert progress["current_generation"] < 400
        client.delete(f"/api/solvers/{solver_id}")

    def test_early_stopping_hard_stagnation_unsolvable(self, client):
        payload = {
            "timeslots": [0],
            "events": [
                {"event_id": 101, "cohort_id": 1, "subject_id": 10},
                {"event_id": 102, "cohort_id": 1, "subject_id": 10},
            ],
            "instructors": [
                {"id": 1001, "subjects": [10], "availabilities": [0]},
            ],
            "rooms": [{"id": 501, "modality_id": 1, "availabilities": [0]}],
            "subject_modalities": {10: 1},
            "config": {
                "population_size": 10,
                "max_generations": 1000,
                "stagnation_limit": 20,
                "stagnate_on_hard_only": True,
            },
        }

        res = client.post("/api/solvers", json=payload)
        assert res.status_code == 201
        solver_id = res.json()["solver_id"]

        progress = _poll_until_done(client, solver_id, timeout=5.0, interval=0.05)

        assert progress["status"] == "completed"
        assert progress["hard_violations"] > 0
        assert progress["current_generation"] < 100
        client.delete(f"/api/solvers/{solver_id}")


@requires_solver
class TestPinnedAndResumeSeeding:
    def test_pinned_and_resume_seeding(self, client):
        payload = get_valid_payload()

        payload["events"][0]["is_pinned"] = True
        payload["events"][0]["pinned_timeslot"] = 1
        payload["events"][0]["pinned_room"] = 501
        payload["events"][0]["pinned_instructor"] = 1001

        payload["events"][1]["has_starting_state"] = True
        payload["events"][1]["starting_timeslot"] = 0
        payload["events"][1]["starting_room"] = 501
        payload["events"][1]["starting_instructor"] = 1001

        res = client.post("/api/solvers", json=payload)
        assert res.status_code == 201
        solver_id = res.json()["solver_id"]

        progress = _poll_until_done(client, solver_id, timeout=5.0, interval=0.05)

        assert progress["status"] == "completed"

        best_schedule = progress["best_schedule"]
        assert best_schedule is not None
        pinned_assignment = next(
            a
            for a in best_schedule["assignments"]
            if a["event_id"] == payload["events"][0]["event_id"]
        )
        assert pinned_assignment["timeslot_id"] == 1
        assert pinned_assignment["room_id"] == 501
        assert pinned_assignment["instructor_id"] == 1001

        client.delete(f"/api/solvers/{solver_id}")


@requires_solver
class TestTimeAwareOverlap:
    def test_time_aware_overlap(self, client):
        payload = {
            "timeslots": [
                {"id": 0, "day_of_week": 0, "slot_index": 0},
                {"id": 1, "day_of_week": 0, "slot_index": 0},
            ],
            "events": [
                {"event_id": 101, "cohort_id": 1, "subject_id": 10},
                {"event_id": 102, "cohort_id": 1, "subject_id": 20},
            ],
            "instructors": [
                {"id": 1001, "subjects": [10, 20], "availabilities": [0, 1]},
            ],
            "rooms": [{"id": 501, "modality_id": 1, "availabilities": [0, 1]}],
            "subject_modalities": {10: 1, 20: 1},
            "config": {"population_size": 10, "max_generations": 50},
        }

        res = client.post("/api/solvers", json=payload)
        assert res.status_code == 201
        solver_id = res.json()["solver_id"]

        progress = _poll_until_done(client, solver_id, timeout=5.0, interval=0.05)

        assert progress["status"] == "completed"
        assert progress["hard_violations"] > 0

        client.delete(f"/api/solvers/{solver_id}")
