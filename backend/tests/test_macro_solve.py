import time
import pytest
from fastapi.testclient import TestClient
from kairos.main import app


@pytest.fixture(scope="module")
def client():
    # TestClient manages the lifespan context manager,
    # ensuring clean initialization and shutdown of the solver manager pool.
    with TestClient(app) as c:
        yield c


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
            "max_generations": 50,  # Small generation count for rapid testing
            "crossover_probability": 0.5,
            "mutation_rate": 0.05,
        },
    }


def test_full_solving_lifecycle(client):
    payload = get_valid_payload()

    # 1. Initialize Solver Task
    create_response = client.post("/api/solvers", json=payload)
    assert create_response.status_code == 201

    data = create_response.json()
    assert "solver_id" in data
    solver_id = data["solver_id"]
    assert data["status"] == "ready"

    # 2. Check Initial Progress (Should be in 'ready' state)
    progress_response = client.get(f"/api/solvers/{solver_id}/progress")
    assert progress_response.status_code == 200
    progress = progress_response.json()
    assert progress["status"] == "ready"
    assert progress["best_schedule"] is None

    # 3. Start Solver Asynchronously
    start_response = client.post(f"/api/solvers/{solver_id}/start")
    assert start_response.status_code == 200
    assert start_response.json()["status"] == "running"

    # 4. Poll Progress until completion or timeout
    max_poll_seconds = 5
    poll_interval = 0.1
    completed = False

    for _ in range(int(max_poll_seconds / poll_interval)):
        progress_response = client.get(f"/api/solvers/{solver_id}/progress")
        assert progress_response.status_code == 200
        progress = progress_response.json()

        if progress["status"] in ["completed", "failed"]:
            completed = True
            break

        time.sleep(poll_interval)

    # 5. Assert Correct Execution Outcomes
    assert completed, "Solver did not complete within the timeout limit."
    assert progress["status"] == "completed", (
        f"Solver ended in unexpected state: {progress['status']}"
    )
    assert progress["hard_violations"] == 0, (
        "A valid solvable config should yield 0 hard violations."
    )

    # Verify Timetable Semantic Correctness
    res_schedule = progress["best_schedule"]
    assert res_schedule is not None
    assert "assignments" in res_schedule
    assignments = res_schedule["assignments"]
    assert len(assignments) == 3  # All 3 events should have assignments

    room_occupancy = {}
    instructor_occupancy = {}

    for assign in assignments:
        assert "event_id" in assign
        assert "cohort_id" in assign
        assert "room_id" in assign
        assert "timeslot_id" in assign
        assert "instructor_id" in assign

        room = assign["room_id"]
        timeslot = assign["timeslot_id"]
        instructor = assign["instructor_id"]

        # Check Room Double-Booking
        room_slot = (room, timeslot)
        assert room_slot not in room_occupancy, (
            f"Room {room} double-booked at slot {timeslot}"
        )
        room_occupancy[room_slot] = assign["event_id"]

        # Check Instructor Double-Booking
        instructor_slot = (instructor, timeslot)
        assert instructor_slot not in instructor_occupancy, (
            f"Instructor {instructor} double-booked at slot {timeslot}"
        )
        instructor_occupancy[instructor_slot] = assign["event_id"]

    # 6. Delete & Free Resources
    delete_response = client.delete(f"/api/solvers/{solver_id}")
    assert delete_response.status_code == 200
    assert delete_response.json()["status"] == "deleted"

    # 7. Verify deletion cleans up solver reference
    poll_deleted = client.get(f"/api/solvers/{solver_id}/progress")
    assert poll_deleted.status_code == 404


def test_invalid_solver_payload_rejection(client):
    invalid_payload = get_valid_payload()
    invalid_payload[
        "subject_modalities"
    ] = {}  # Empty mapping should fail mapping validation

    response = client.post("/api/solvers", json=invalid_payload)
    assert response.status_code == 400
    data = response.json()
    assert "detail" in data
    assert data["detail"]["error_type"] == "MissingSubjectModalityError"


def test_solver_cancellation_flow(client):
    payload = get_valid_payload()
    # Large max generations (within schema limits) to ensure we have time to cancel it while running
    payload["config"]["max_generations"] = 10000

    # 1. Create & Start
    solver_id = client.post("/api/solvers", json=payload).json()["solver_id"]
    client.post(f"/api/solvers/{solver_id}/start")

    # Wait briefly to let it start running
    time.sleep(0.05)

    # 2. Immediately Cancel
    cancel_res = client.post(f"/api/solvers/{solver_id}/cancel")
    assert cancel_res.status_code == 200
    assert cancel_res.json()["status"] == "cancelled"

    # 3. Check State (should be failed due to user cancellation)
    for _ in range(50):
        progress = client.get(f"/api/solvers/{solver_id}/progress").json()
        if progress["status"] == "failed":
            break
        time.sleep(0.01)

    assert progress["status"] == "failed"
    assert progress["error_message"] == "Solver execution canceled by user."

    # Cleanup
    client.delete(f"/api/solvers/{solver_id}")


def test_complex_predetermined_puzzle(client):
    """
    Tests the engine with a tightly constrained circular puzzle.
    Rooms:
      - 501 (Modality 1): available [0, 1]
      - 502 (Modality 2): available [1, 2]
      - 503 (Modality 3): available [2, 0]
    Instructors:
      - 1001 (teaches Subject 10): available [0, 1]
      - 1002 (teaches Subject 20): available [1, 2]
      - 1003 (teaches Subject 30): available [2, 0]
    Events:
      - Cohort 1: Event 101 (Subj 10), Event 103 (Subj 20), Event 105 (Subj 30)
      - Cohort 2: Event 102 (Subj 10), Event 104 (Subj 20), Event 106 (Subj 30)

    This circular dependency has exactly two valid (0 hard-violation) timetables.
    Option A:
      - E101 at slot 0, E102 at slot 1
      - E103 at slot 1, E104 at slot 2
      - E105 at slot 2, E106 at slot 0
    Option B:
      - E101 at slot 1, E102 at slot 0
      - E103 at slot 2, E104 at slot 1
      - E105 at slot 0, E106 at slot 2
    """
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

    # 1. Create Solver
    create_res = client.post("/api/solvers", json=payload)
    assert create_res.status_code == 201
    solver_id = create_res.json()["solver_id"]

    # 2. Start Solving
    start_res = client.post(f"/api/solvers/{solver_id}/start")
    assert start_res.status_code == 200

    # 3. Poll for completion
    max_poll_seconds = 10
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

    # 4. Assertions on the found timetable
    assert completed, "Solver failed to complete circular puzzle within timeout"
    assert progress["status"] == "completed", (
        f"Solver ended in status: {progress['status']}"
    )
    assert progress["hard_violations"] == 0, (
        f"Solver could not resolve circular puzzle constraints (violations={progress['hard_violations']})"
    )

    schedule = progress["best_schedule"]
    assert schedule is not None
    assignments = {a["event_id"]: a for a in schedule["assignments"]}
    assert len(assignments) == 6

    # Verify Option A or Option B is met
    e101_slot = assignments[101]["timeslot_id"]
    e102_slot = assignments[102]["timeslot_id"]
    e103_slot = assignments[103]["timeslot_id"]
    e104_slot = assignments[104]["timeslot_id"]
    e105_slot = assignments[105]["timeslot_id"]
    e106_slot = assignments[106]["timeslot_id"]

    # Ensure room constraints are strictly matched
    assert assignments[101]["room_id"] == 501
    assert assignments[102]["room_id"] == 501
    assert assignments[103]["room_id"] == 502
    assert assignments[104]["room_id"] == 502
    assert assignments[105]["room_id"] == 503
    assert assignments[106]["room_id"] == 503

    # Ensure instructor constraints are strictly matched
    assert assignments[101]["instructor_id"] == 1001
    assert assignments[102]["instructor_id"] == 1001
    assert assignments[103]["instructor_id"] == 1002
    assert assignments[104]["instructor_id"] == 1002
    assert assignments[105]["instructor_id"] == 1003
    assert assignments[106]["instructor_id"] == 1003

    # Check for Option A
    option_a = (
        e101_slot == 0
        and e102_slot == 1
        and e103_slot == 1
        and e104_slot == 2
        and e105_slot == 2
        and e106_slot == 0
    )
    # Check for Option B
    option_b = (
        e101_slot == 1
        and e102_slot == 0
        and e103_slot == 2
        and e104_slot == 1
        and e105_slot == 0
        and e106_slot == 2
    )

    assert option_a or option_b, (
        f"Resulting assignments do not match either expected optimal solution: {assignments}"
    )

    # 5. Cleanup
    delete_res = client.delete(f"/api/solvers/{solver_id}")
    assert delete_res.status_code == 200


def test_early_stopping_soft_stagnation(client):
    """Verify solver stops early due to soft constraint stagnation when feasible (hard_violations=0)."""
    payload = get_valid_payload()
    payload["config"] = {
        "population_size": 10,
        "max_generations": 500,
        "stagnation_limit": 15,
        "stagnate_on_hard_only": False,
    }

    # Create & Start
    res = client.post("/api/solvers", json=payload)
    assert res.status_code == 201
    solver_id = res.json()["solver_id"]
    client.post(f"/api/solvers/{solver_id}/start")

    # Poll until done
    completed = False
    for _ in range(100):
        progress = client.get(f"/api/solvers/{solver_id}/progress").json()
        if progress["status"] in ["completed", "failed"]:
            completed = True
            break
        time.sleep(0.05)

    assert completed
    assert progress["status"] == "completed"
    assert progress["hard_violations"] == 0
    # The solver should have stopped early, way before 500 generations
    assert progress["current_generation"] < 400

    # Cleanup
    client.delete(f"/api/solvers/{solver_id}")


def test_early_stopping_hard_stagnation_unsolvable(client):
    """Verify solver stops early due to hard constraint stagnation on an unsolvable puzzle."""
    # Puzzle with 2 events for Cohort 1 but only 1 timeslot -> impossible to resolve overlaps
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

    # Create & Start
    res = client.post("/api/solvers", json=payload)
    assert res.status_code == 201
    solver_id = res.json()["solver_id"]
    client.post(f"/api/solvers/{solver_id}/start")

    # Poll until done
    completed = False
    for _ in range(100):
        progress = client.get(f"/api/solvers/{solver_id}/progress").json()
        if progress["status"] in ["completed", "failed"]:
            completed = True
            break
        time.sleep(0.05)

    assert completed
    assert progress["status"] == "completed"
    assert progress["hard_violations"] > 0
    # Stagnation limit is 20, so it should stop very quickly
    assert progress["current_generation"] < 100

    # Cleanup
    client.delete(f"/api/solvers/{solver_id}")


def test_pinned_and_resume_seeding(client):
    payload = get_valid_payload()

    # Let's pin the first event to a specific slot, room, and instructor
    first_event = payload["events"][0]
    first_event["is_pinned"] = True
    first_event["pinned_timeslot"] = 1
    first_event["pinned_room"] = 501
    first_event["pinned_instructor"] = 1001

    # Let's seed the second event with a starting state
    second_event = payload["events"][1]
    second_event["has_starting_state"] = True
    second_event["starting_timeslot"] = 0
    second_event["starting_room"] = 501
    second_event["starting_instructor"] = 1001

    # Create solver
    res = client.post("/api/solvers", json=payload)
    assert res.status_code == 201
    solver_id = res.json()["solver_id"]

    # Start and wait until completion
    client.post(f"/api/solvers/{solver_id}/start")
    completed = False
    for _ in range(100):
        progress = client.get(f"/api/solvers/{solver_id}/progress").json()
        if progress["status"] in ["completed", "failed"]:
            completed = True
            break
        time.sleep(0.05)

    assert completed
    assert progress["status"] == "completed"

    # Verify that the best schedule contains the pinned event at its exact pinned coordinates!
    best_schedule = progress["best_schedule"]
    assert best_schedule is not None
    pinned_assignment = next(
        a
        for a in best_schedule["assignments"]
        if a["event_id"] == first_event["event_id"]
    )
    assert pinned_assignment["timeslot_id"] == 1
    assert pinned_assignment["room_id"] == 501
    assert pinned_assignment["instructor_id"] == 1001

    # Cleanup
    client.delete(f"/api/solvers/{solver_id}")


def test_time_aware_overlap(client):
    """Verify that different timeslot IDs that overlap in time trigger collisions."""
    payload = {
        "timeslots": [
            {"id": 0, "day_of_week": 0, "slot_index": 0},
            {
                "id": 1,
                "day_of_week": 0,
                "slot_index": 0,
            },  # Same slot index triggers collision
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
        "config": {
            "population_size": 10,
            "max_generations": 50,
        },
    }

    # Create solver
    res = client.post("/api/solvers", json=payload)
    assert res.status_code == 201
    solver_id = res.json()["solver_id"]

    # Start and wait until completion
    client.post(f"/api/solvers/{solver_id}/start")
    completed = False
    for _ in range(100):
        progress = client.get(f"/api/solvers/{solver_id}/progress").json()
        if progress["status"] in ["completed", "failed"]:
            completed = True
            break
        time.sleep(0.05)

    assert completed
    assert progress["status"] == "completed"

    # Since Cohort 1 has two events scheduled in overlapping slots, hard violations must be > 0!
    assert progress["hard_violations"] > 0

    # Cleanup
    client.delete(f"/api/solvers/{solver_id}")
