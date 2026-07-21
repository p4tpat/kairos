# Subsystem 1: API / Web Layer Specification

## Overview & Subsystem Intent

The **API / Web Subsystem** serves as the public communication boundary for Kairos.

### Core Architectural Intent

- **Protocol Decoupling**: Separate complex relational data manipulation from background process execution controls.
  - **GraphQL (`strawberry-graphql`)**: Served at `/api/graphql` to allow the React UI to query deeply nested relational trees (e.g. Cohort -> Subject -> Instructor) in a single request without over-fetching or roundtrips.
  - **REST (`FastAPI`)**: Served at `/api/solvers/*` to handle imperative process lifecycle commands (`start`, `pause`, `resume`, `cancel`) and polling telemetry.
- **Non-Blocking Execution Guarantee**: Ensure solver lifecycle dispatches yield instantly to web workers, keeping the API responsive during multi-minute background solver workloads.
- **Standardized Fault Boundary**: Translate native C++ engine exception hierarchies into structured, client-friendly HTTP responses.

---

## 1. REST Solver Process Controls

All solver management endpoints are prefixed with `/api/solvers`.

### 1.1 Create & Initialize Solver Run

- **Endpoint:** `POST /api/solvers`
- **Intent:** Queries term resources from DB, maps SQLAlchemy entities to C++ `SolverInput`, instantiates a stateful C++ `Solver` instance, and registers a tracking record in `TimetableSolverRun`.
- **Request Body (`SolverRunRequestSchema`):**
  ```json
  {
    "term_id": "3fa85f64-5717-4562-b3fc-2c963f66afa6",
    "config": {
      "population_size": 100,
      "max_generations": 500,
      "initial_temperature": 100.0,
      "cooling_rate": 0.995,
      "soft_weights": {
        "instructor_preference": 1.0,
        "cohort_gap": 2.0,
        "room_stability": 0.5
      }
    }
  }
  ```
- **Response (201 Created):**
  ```json
  {
    "solver_id": "3fa85f64-5717-4562-b3fc-2c963f66afa6",
    "status": "ready",
    "message": "Solver task created and initialized successfully."
  }
  ```

### 1.2 Poll Solver Progress & Telemetry

- **Endpoint:** `GET /api/solvers/{solver_id}/progress`
- **Intent:** Fetches real-time generation, energy, and violation metrics from the active background C++ solver without acquiring heavy execution locks.
- **Response (200 OK):**
  ```json
  {
    "solver_id": "3fa85f64-5717-4562-b3fc-2c963f66afa6",
    "status": "running",
    "current_generation": 145,
    "max_generations": 500,
    "best_energy": 12.3,
    "hard_violations": 0,
    "stagnation": 2,
    "best_schedule": {
      "energy": 12.3,
      "hard_total": 0.0,
      "soft_total": 12.3,
      "zobrist_hash": "15392019482018492011",
      "assignments": [
        {
          "event_id": 101,
          "timeslot_id": 4,
          "room_id": 2,
          "instructor_id": 15,
          "hard_penalty": 0.0,
          "soft_penalty": 1.2
        }
      ]
    }
  }
  ```

### 1.3 Execution Commands

#### Start Solver

- **Endpoint:** `POST /api/solvers/{solver_id}/start`
- **Behavior:** Dispatches optimization loop to native C++ `ThreadPool` worker thread.
- **Response (200 OK):** `{"status": "running", "message": "Solver execution started."}`

#### Pause Solver

- **Endpoint:** `POST /api/solvers/{solver_id}/pause`
- **Behavior:** Signals C++ execution loop to park worker threads at next iteration boundary.
- **Response (200 OK):** `{"status": "paused", "message": "Solver execution paused."}`

#### Resume Solver

- **Endpoint:** `POST /api/solvers/{solver_id}/resume`
- **Behavior:** Resumes parked optimization loop on `ThreadPool`.
- **Response (200 OK):** `{"status": "running", "message": "Solver execution resumed."}`

#### Cancel Solver

- **Endpoint:** `POST /api/solvers/{solver_id}/cancel`
- **Behavior:** Interrupts optimization loop, transitioning status to `failed` (`"Canceled by user"`).
- **Response (200 OK):** `{"status": "failed", "message": "Solver execution canceled."}`

### 1.4 Delete Solver Context

- **Endpoint:** `DELETE /api/solvers/{solver_id}`
- **Behavior:** Cancels execution, destroys stateful C++ `Solver` instance, and cleans up memory allocations.

---

## 2. C++ Exception to HTTP Mapping Matrix

When REST endpoint logic interacts with `kairos::exceptions`, errors are mapped to explicit HTTP status codes:

| Exception Class               | Base Type                 | HTTP Status         | Trigger Rationale                                         |
| :---------------------------- | :------------------------ | :------------------ | :-------------------------------------------------------- |
| `EmptyEventsError`            | `InvalidSolverInputError` | `400 Bad Request`   | Reject empty payload before solver initialization.        |
| `MissingSubjectModalityError` | `InvalidSolverInputError` | `400 Bad Request`   | Unmapped curriculum modality constraint failure.          |
| `SolvabilityConflictError`    | `SolverError`             | `422 Unprocessable` | CP-SAT unary precomposition eliminated all valid domains. |
| `SolverUninitializedError`    | `SolverError`             | `400 Bad Request`   | Attempted execution command before calling `init()`.      |
| `SolverNotReadyError`         | `SolverError`             | `409 Conflict`      | Command invalid for current solver lifecycle state.       |
| `SolverRunningError`          | `SolverError`             | `409 Conflict`      | Attempted duplicate start/init while loop is active.      |

---

## 3. GraphQL Data API (`/api/graphql`)

All master data and term-scoped data entities are queried and mutated over `/api/graphql`.

### 3.1 Queries

```graphql
type Query {
  modalities: [Modality!]!
  rooms: [Room!]!
  subjects: [Subject!]!
  instructors: [Instructor!]!
  terms: [Term!]!
  students(termId: ID!): [Student!]!
  cohorts(termId: ID!): [Cohort!]!
  timetable(termId: ID!): Timetable
}
```

### 3.2 Mutations

```graphql
type Mutation {
  createRoom(input: RoomInput!): Room!
  updateRoom(id: ID!, input: RoomInput!): Room!
  deleteRoom(id: ID!): Boolean!

  createInstructor(input: InstructorInput!): Instructor!
  pinAssignment(assignmentId: ID!, isPinned: Boolean!): TimetableAssignment!
}
```
