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

REST endpoints manage the stateful background thread pool lifecycle of the C++ solver instances.

### 2.1 Initialize Solver Context

- **Endpoint:** `POST /api/solvers`
- **Purpose:** Queries the database for the given term, maps UUIDs to integer identifiers, records a `TimetableSolverRun` entry, and sets up a C++ solver instance.
- **Request Body (`SolverRunRequestSchema`):**
  ```json
  {
    "term_id": "UUID-string",
    "respect_pins": true,
    "starting_timetable_id": "UUID-string (Optional for seeding)",
    "config": {
      "population_size": 100,
      "max_generations": 1000,
      "stagnation_limit": 50,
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
- **Response:**
  ```json
  {
    "solver_id": "UUID-string",
    "status": "ready",
    "message": "Stateful Solver task initialized and ready for scheduling."
  }
  ```

### 2.2 Poll Solver Progress

- **Endpoint:** `GET /api/solvers/{solver_id}/progress`
- **Purpose:** Polls the real-time progress metrics of the active algorithm run. If the solver completes successfully, the results are serialized and persisted back to the database as `Timetable` and `TimetableAssignment` records.
- **Response:**
  ```json
  {
    "status": "ready | running | completed | paused | failed",
    "current_generation": 45,
    "best_energy": 0.85,
    "hard_violations": 0,
    "stagnation": 2,
    "error_message": null,
    "best_schedule": {
      "energy": 12.3,
      "adjusted_energy": 12.3,
      "hard_violations": 0,
      "soft_violations": 4,
      "assignments": [
        {
          "event_id": 1,
          "cohort_id": 0,
          "subject_id": 0,
          "timeslot_id": 4,
          "room_id": 1,
          "instructor_id": 2,
          "hard_penalty": 0.0,
          "soft_penalty": 1.0,
          "aggregate_penalty": 0.1
        }
      ]
    }
  }
  ```

### 2.3 Control Commands

- **Start Solver:** `POST /api/solvers/{solver_id}/start`
  - _Purpose:_ Dispatches the solver execution loop to a background thread.
- **Pause Solver:** `POST /api/solvers/{solver_id}/pause`
  - _Purpose:_ Safely pauses the generation loop.
- **Resume Solver:** `POST /api/solvers/{solver_id}/resume`
  - _Purpose:_ Resumes execution from the paused state.
- **Cancel Solver:** `POST /api/solvers/{solver_id}/cancel`
  - _Purpose:_ Gracefully interrupts execution (the solver terminates and updates status to `failed` due to user cancellation).

### 2.4 Cleanup Solver Context

- **Endpoint:** `DELETE /api/solvers/{solver_id}`
- **Purpose:** Destroys the stateful C++ FFI solver instance, frees the associated metadata mappings, and releases system memory references.
