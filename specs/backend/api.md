# Subsystem 1: API / Web Layer Specification

## Overview

The **API / Web Subsystem** handles HTTP request routing, JSON serialization/deserialization, application middleware, and client communication. It follows a **Hybrid API Architecture**:

1. **GraphQL API (`strawberry-graphql`)**: Served at `/api/graphql` for rich CRUD queries and mutations over relational domain entities.
2. **REST API (`FastAPI`)**: Served at `/api/solvers/*` for asynchronous solver process lifecycle controls and progress telemetry.

---

## 1. REST Solver Process Controls

All solver management endpoints are prefixed with `/api/solvers`.

### 1.1 Create & Initialize Solver Run

- **Endpoint:** `POST /api/solvers`
- **Request Body (`SolverRunRequestSchema`):**
  ```json
  {
    "term_id": "UUID-string",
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

## 2. GraphQL Data API (`/api/graphql`)

All master data and term-scoped data entities are queried and mutated over `/api/graphql`.

### 2.1 Queries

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

### 2.2 Mutations

```graphql
type Mutation {
  createRoom(input: RoomInput!): Room!
  updateRoom(id: ID!, input: RoomInput!): Room!
  deleteRoom(id: ID!): Boolean!

  createInstructor(input: InstructorInput!): Instructor!
  pinAssignment(assignmentId: ID!, isPinned: Boolean!): TimetableAssignment!
}
```
