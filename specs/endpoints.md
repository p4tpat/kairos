# Kairos API Endpoints Specification

This document defines the unified API endpoints for the **Kairos Scheduling Engine**.

Kairos utilizes a **Hybrid API Architecture** combining **GraphQL** (for relational CRUD data management) and **REST** (for stateful background execution controls).

For the full detailed database schemas, entity properties, and relational constraints, see [data-flow.md](file:///home/tsukuyomi/dev/school/kairos/specs/data-flow.md) and [data_models.md](file:///home/tsukuyomi/dev/school/kairos/specs/data_models.md).

---

## 1. Relational & Master Data API (GraphQL)

To support complex relational querying, hierarchical Gantt tree views, and human-in-the-loop updates, all master data CRUD operations and seasonal overrides are exposed under a single GraphQL endpoint.

- **Endpoint:** `POST /api/graphql`
- **Documentation:** Interactive Playground (GraphiQL) is accessible at the same URI in development mode.

### Available Queries & Mutations (Summary)

See [data-flow.md#1-graphql-schema-strawberry-graphql](file:///home/tsukuyomi/dev/school/kairos/specs/data-flow.md) for the complete GraphQL schema definition.

- **Space & Curriculum Queries:** `rooms`, `subjects`, `instructors`, `modalities`, `terms`
- **Seasonal Queries:** `students(termId)`, `cohorts(termId)`, `cohortAssignments(termId)`, `instructorBlockedTimeslots(termId, instructorId)`, `roomBlockedTimeslots(termId, roomId)`, `cohortEnrollments(termId, cohortId)`, `studentSubjectAdjustments(termId, studentId)`, `timetablePreferences(termId)`
- **Master Data Mutations:** `createRoom`/`updateRoom`/`deleteRoom`, `createSubject`/`deleteSubject`, `createInstructor`/`deleteInstructor`, `assignInstructorSubject`
- **Seasonal Mutations:** `createTerm`, `assignCohortStudent`, `setInstructorBlockedTimeslots`, `setRoomBlockedTimeslots`, `adjustStudentEnrollment`, `savePreferences`
- **Override Mutations:** `pinAssignment` (manually locks a generated timetable assignment)

---

## 2. Solver Engine Lifecycle Controls (REST)

REST endpoints manage the stateful background thread pool lifecycle of the C++ solver instances (`kairos::Solver`).

### 2.1 Initialize Solver Context

- **Endpoint:** `POST /api/solvers`
- **Purpose:** Queries the database for the given term, validates inputs against structural and referential domain integrity rules, sets up stateful candidate domains, records a `TimetableSolverRun` entry, and initializes a C++ solver instance into the `ready` state.
- **Request Body (`SolverRunRequestSchema`):**
  ```json
  {
    "term_id": "UUID-string",
    "respect_pins": true,
    "starting_timetable_id": "UUID-string (Optional for seeding)",
    "config": {
      "population_size": 50,
      "max_generations": 1000,
      "stagnation_limit": 0,
      "stagnate_on_hard_only": false,
      "lambda_initial": 100.0,
      "lambda_max": 10000.0,
      "lambda_exponent": 2.0,
      "temperature_initial": 100.0,
      "cooling_rate": 0.95,
      "sa_micro_iterations": 5,
      "tournament_size": 3,
      "mutation_threshold": 0.1,
      "mutation_rate": 0.05,
      "crossover_probability": 0.5,
      "diversity_sharing_radius": 0.1
    }
  }
  ```
- **Success Response (201 Created):**
  ```json
  {
    "solver_id": "UUID-string",
    "status": "ready",
    "message": "Stateful Solver task initialized and ready for scheduling."
  }
  ```
- **Error Response (400 Bad Request / 422 Unprocessable Entity):**
  Returned when input validation fails (`InvalidSolverInputError`) or zero viable domain assignments exist (`SolvabilityConflictError`).
  ```json
  {
    "error_type": "SolvabilityConflictError",
    "message": "Solvability conflict: Event ID 12 (Subject: 4) has 0 viable timeslot/room/instructor combinations due to strict unary constraints."
  }
  ```

---

### 2.2 Poll Solver Progress

- **Endpoint:** `GET /api/solvers/{solver_id}/progress`
- **Purpose:** Polls a thread-safe snapshot (`SolverProgress`) of the solver execution progress, status, stagnation counter, and the currently best-evaluated `Timetable` schedule.
- **Possible `status` Values:** `uninitialized` | `ready` | `running` | `paused` | `completed` | `failed`
- **Response (200 OK):**
  ```json
  {
    "status": "running",
    "current_generation": 145,
    "best_energy": 12.3,
    "hard_violations": 0,
    "stagnation": 2,
    "error_message": null,
    "best_schedule": {
      "energy": 12.3,
      "adjusted_energy": 12.3,
      "hard_total": 0.0,
      "soft_total": 12.3,
      "zobrist_hash": "15392019482018492011",
      "assignments": [
        {
          "event": {
            "event_id": 101,
            "cohort_id": 1,
            "subject_id": 12,
            "is_pinned": false,
            "pinned_state": {
              "timeslot_id": 0,
              "room_id": 0,
              "instructor_id": 0
            },
            "starting_state": {
              "timeslot_id": 4,
              "room_id": 2,
              "instructor_id": 15
            },
            "has_starting_state": true
          },
          "state": {
            "timeslot_id": 4,
            "room_id": 2,
            "instructor_id": 15
          },
          "hard_penalty": 0.0,
          "soft_penalty": 1.2,
          "aggregate_penalty": 1.2
        }
      ]
    }
  }
  ```

---

### 2.3 Execution Control Commands

#### Start Solver

- **Endpoint:** `POST /api/solvers/{solver_id}/start`
- **Purpose:** Transitions solver status from `ready` or `paused` to `running`. Dispatches the optimization loop to the C++ background `ThreadPool`.
- **Response (200 OK):**
  ```json
  {
    "solver_id": "UUID-string",
    "status": "running",
    "message": "Solver execution started successfully."
  }
  ```
- **Error (409 Conflict):**
  Raised if the solver is not in `ready` or `paused` status (`SolverNotReadyError`).

#### Pause Solver

- **Endpoint:** `POST /api/solvers/{solver_id}/pause`
- **Purpose:** Flags the background optimization loop to safely yield execution at the next iteration boundary, parking worker threads and transitioning to `paused`.
- **Response (200 OK):**
  ```json
  {
    "solver_id": "UUID-string",
    "status": "paused",
    "message": "Solver execution paused."
  }
  ```
- **Error (409 Conflict):**
  Raised if the solver is not currently running (`SolverNotRunningError`).

#### Resume Solver

- **Endpoint:** `POST /api/solvers/{solver_id}/resume`
- **Purpose:** Resumes execution loop on the thread pool from a `paused` state.
- **Response (200 OK):**
  ```json
  {
    "solver_id": "UUID-string",
    "status": "running",
    "message": "Solver execution resumed."
  }
  ```

#### Cancel Solver

- **Endpoint:** `POST /api/solvers/{solver_id}/cancel`
- **Purpose:** Gracefully interrupts solver execution. The active run terminates and transitions status to `failed` with error message `"Solver execution canceled by user."`.
- **Response (200 OK):**
  ```json
  {
    "solver_id": "UUID-string",
    "status": "failed",
    "message": "Solver execution canceled."
  }
  ```

---

### 2.4 Cleanup Solver Context

- **Endpoint:** `DELETE /api/solvers/{solver_id}`
- **Purpose:** Cancels active processing if running, destroys the stateful C++ CPython FFI solver object, frees associated domain maps and Zobrist tables, and releases memory references.
- **Response (200 OK):**
  ```json
  {
    "solver_id": "UUID-string",
    "message": "Solver context destroyed and resources released."
  }
  ```

---

## 3. C++ Core Exception Mapping Matrix & Response Specifications

When REST endpoint logic interacts with the C++ scheduling engine (`kairos::exceptions`), errors raised during validation, initialization, state transitions, or execution are mapped to standard HTTP response codes and serialized using standardized response schemas.

### 3.1 Standard Success Response Format

All successful lifecycle execution commands, state transitions, and progress queries return a standardized JSON envelope containing the solver context ID, status, execution metrics, and message:

```json
{
  "success": true,
  "solver_id": "UUID-string",
  "status": "ready | running | paused | completed | failed",
  "message": "Operation completed successfully.",
  "data": {
    "current_generation": 145,
    "best_energy": 12.3,
    "hard_violations": 0,
    "stagnation": 2
  }
}
```

### 3.2 Standard Error Response Format

When C++ core exceptions or validation errors occur, the backend API maps the exception type to an appropriate HTTP status code and returns a JSON payload:

```json
{
  "success": false,
  "error_type": "ExceptionClassName",
  "status_code": 400,
  "message": "Detailed error message or constraint description.",
  "details": {
    "field": "event_id",
    "constraint_violation": "Zero viable domain choices available."
  }
}
```

### 3.3 C++ Core Exception Mapping Matrix

| Exception Class                    | Base Type                 | HTTP Status         | Trigger / Description                                                                                |
| :--------------------------------- | :------------------------ | :------------------ | :--------------------------------------------------------------------------------------------------- |
| `EmptyEventsError`                 | `InvalidSolverInputError` | `400 Bad Request`   | Event list supplied to solver input is empty.                                                        |
| `EmptyRoomsError`                  | `InvalidSolverInputError` | `400 Bad Request`   | Room list supplied to solver input is empty.                                                         |
| `EmptyInstructorError`             | `InvalidSolverInputError` | `400 Bad Request`   | Instructor list supplied to solver input is empty.                                                   |
| `MissingSubjectModalityError`      | `InvalidSolverInputError` | `400 Bad Request`   | Subject modality mapping missing for a class event.                                                  |
| `InvalidPreferenceOwnerError`      | `InvalidSolverInputError` | `400 Bad Request`   | Preference refers to a non-existent instructor or cohort.                                            |
| `PreferenceDayOutOfBoundsError`    | `InvalidSolverInputError` | `400 Bad Request`   | Preference day index > 4 (Monday–Friday range 0–4).                                                  |
| `PreferenceSlotOutOfBoundsError`   | `InvalidSolverInputError` | `400 Bad Request`   | Preference slot index > 2 (M/A/E range 0–2).                                                         |
| `PreferenceRatingOutOfBoundsError` | `InvalidSolverInputError` | `400 Bad Request`   | Rating or gap minimization desire > 10.                                                              |
| `InvalidTimeslotReferenceError`    | `InvalidSolverInputError` | `400 Bad Request`   | Master timeslot list is empty or an instructor/room availability references a non-existent timeslot. |
| `SolvabilityConflictError`         | `SolverError`             | `422 Unprocessable` | Unary constraints filter eliminated all viable coordinates (0 domain choices) for an event.          |
| `SolverUninitializedError`         | `SolverError`             | `400 Bad Request`   | `step()` called before initializing the solver (`init()`).                                           |
| `SolverNotReadyError`              | `SolverError`             | `409 Conflict`      | Attempted to start solver when not in `ready` or `paused` state.                                     |
| `SolverNotRunningError`            | `SolverError`             | `409 Conflict`      | Attempted to pause solver when not in `running` state.                                               |
| `SolverRunningError`               | `SolverError`             | `409 Conflict`      | Attempted re-initialization or `step()` while background loop is active.                             |
