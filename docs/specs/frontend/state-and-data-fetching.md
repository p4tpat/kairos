# Subsystem 1: Client State & Data Layer Specification

## Overview & Subsystem Intent

The **Client State & Data Subsystem** acts as the communication nervous system of the Kairos frontend application. It bridges the React component tree with the backend Python Web Layer through a dual-protocol data architecture.

### Core Architectural Intent

- **Protocol-Specialized Communication**:
  - **GraphQL (`/api/graphql`)**: Manages complex relational data graphs (Cohorts, Subjects, Instructors, Rooms, Timetables) with typed queries and mutations, eliminating N+1 roundtrips and over-fetching.
  - **REST (`/api/solvers/*`)**: Executes imperative process commands (`start`, `pause`, `resume`, `cancel`) and ingests high-frequency solver progress telemetry.
- **Predictable Client State Management**: Centralize application state using React Context (`AppContext`) and specialized custom hooks (`useSolverLifecycle`, `useTimetableData`) with deterministic fallback strategies for offline/mock development.
- **Optimistic UI Updates**: Apply UI state mutations (e.g. assignment pinning, drag-and-drop movements) immediately on the client canvas, rolling back gracefully if backend mutations fail.
- **Robust Exception Translation**: Map C++ backend exception HTTP codes (`400`, `409`, `422`) to actionable UI notification banners and diagnostic dialogs.

### 0.1 Term Scope & Multi-Year Level Inclusiveness

In the Kairos relational schema, an **Academic Term** (`terms` table e.g. `2026-Fall`) models an entire calendar semester.

- **Unified Multi-Year Scope**: A term is inclusive across **all student year levels** (1st Year `BSCS-1A`, 2nd Year `BSCS-2A`, 3rd Year `BSCS-3A`, 4th Year `BSCS-4A`). During `2026-Fall`, all year levels attend classes concurrently and contend for shared institutional resources (faculty, rooms, and timeslots).
- **Relational Data Tiering**:
  - **Master Static Tier (Stage 1 — No `term_id`)**: `terms`, `rooms`, `subjects`, `instructors`, `modalities`, `instructor_subject_assignments`. Domain qualifications and physical facility attributes persist permanently across semesters.
  - **Per-Term Operational Tier (Stage 2 — Enforces `term_id` FK)**: `cohort_assignments`, `cohort_subject_enrollments`, `instructor_blocked_timeslots`, `room_blocked_timeslots`, `student_subject_adjustments`. Stores semester-specific offerings, cohort enrollments, and timeslot blackouts.
  - **Solver Timetable Decision Tier (Stage 3 — Enforces `instanceId` & `termId`)**: `timetables`, `timetable_assignments`. Stores solver output decision 5-tuples $(C, S, I, R, T)$ with `is_pinned` state flags.

---

## 1. Dual-Layer Data Flow Architecture

```mermaid
flowchart TD
    subgraph UIComponents ["React View Layer"]
        Views["Dashboard / Canvas / Management Pages"]
    end

    subgraph ClientDataLayer ["Client State & Integration Layer"]
        AppContext["AppContext (Central Reactive Store)"]
        GQLHook["useGraphQLData (Master/Term Relational Graph)"]
        SolverHook["useSolverTelemetry (Polling REST Client)"]
    end

    subgraph BackendEndpoints ["Backend Server Boundary"]
        GQLServer["GraphQL Engine (/api/graphql)"]
        RESTServer["FastAPI REST Controller (/api/solvers)"]
    end

    Views --> AppContext
    AppContext --> GQLHook
    AppContext --> SolverHook
    GQLHook -->|Query & Mutate Relational Trees| GQLServer
    SolverHook -->|Lifecycle Dispatches & 500ms Polling| RESTServer
```

---

## 2. GraphQL Integration Specifications (`/api/graphql`)

All relational model queries and mutations connect to `/api/graphql`.

### 2.1 Primary GraphQL Operations & Client Types

```graphql
# Master & Term Graph Query
query GetTermMasterData($termId: ID!) {
  modalities {
    id
    name
  }
  rooms {
    id
    code
    capacity
    modalityId
  }
  subjects {
    id
    code
    name
    units
    modalityId
  }
  instructors {
    id
    name
    email
    maxUnits
  }
  terms {
    id
    name
    isActive
  }
  cohorts(termId: $termId) {
    id
    name
    termId
  }
  timetable(termId: $termId) {
    id
    termId
    energy
    hardTotal
    softTotal
    assignments {
      id
      eventId
      timeslotId
      roomId
      instructorId
      isPinned
    }
  }
}
```

### 2.2 GraphQL Mutation Contracts

```graphql
# Assignment Pinning Mutation
mutation PinAssignment($assignmentId: ID!, $isPinned: Boolean!) {
  pinAssignment(assignmentId: $assignmentId, isPinned: $isPinned) {
    id
    timeslotId
    roomId
    instructorId
    isPinned
  }
}

# Room Creation Mutation
mutation CreateRoom($input: RoomInput!) {
  createRoom(input: $input) {
    id
    code
    capacity
    modalityId
  }
}
```

---

## 3. REST Solver Integration Specifications (`/api/solvers`)

The client interacts with background C++ solver instances using typed REST endpoints.

### 3.1 REST API Hook Contract (`useSolverLifecycle`)

```typescript
export interface SolverConfigInput {
  population_size: number;
  max_generations: number;
  initial_temperature: number;
  cooling_rate: number;
  soft_weights: {
    instructor_preference: number;
    cohort_gap: number;
    room_stability: number;
  };
}

export interface SolverTelemetryPayload {
  solver_id: string;
  status: "ready" | "running" | "paused" | "completed" | "failed";
  current_generation: number;
  max_generations: number;
  best_energy: number;
  hard_violations: number;
  stagnation: number;
  best_schedule?: {
    energy: number;
    hard_total: number;
    soft_total: number;
    zobrist_hash: string;
    assignments: Array<{
      event_id: number;
      timeslot_id: number;
      room_id: number;
      instructor_id: number;
      hard_penalty: number;
      soft_penalty: number;
    }>;
  };
}
```

### 3.2 Endpoint Dispatch Mapping

| Client Action           | REST Endpoint                | HTTP Method | Expected Payload / Response                                                 |
| :---------------------- | :--------------------------- | :---------- | :-------------------------------------------------------------------------- |
| **Initialize Solver**   | `/api/solvers`               | `POST`      | Input: `{ term_id, config }`<br/>Response: `{ solver_id, status: "ready" }` |
| **Start Optimization**  | `/api/solvers/{id}/start`    | `POST`      | Response: `{ status: "running" }`                                           |
| **Pause Optimization**  | `/api/solvers/{id}/pause`    | `POST`      | Response: `{ status: "paused" }`                                            |
| **Resume Optimization** | `/api/solvers/{id}/resume`   | `POST`      | Response: `{ status: "running" }`                                           |
| **Cancel Optimization** | `/api/solvers/{id}/cancel`   | `POST`      | Response: `{ status: "failed" }`                                            |
| **Poll Progress**       | `/api/solvers/{id}/progress` | `GET`       | Response: `SolverTelemetryPayload` (Interval: 500ms)                        |
| **Destroy Solver**      | `/api/solvers/{id}`          | `DELETE`    | Response: `204 No Content`                                                  |

---

## 4. Authentication REST API Specifications (`/auth/*`)

The client manages session authentication and credential verification via dedicated REST endpoints:

| Endpoint                    | Method | Payload / Headers                                                                           | Response Payload                                                                                                    | Description                                                  |
| :-------------------------- | :----- | :------------------------------------------------------------------------------------------ | :------------------------------------------------------------------------------------------------------------------ | :----------------------------------------------------------- |
| **`/auth/login`**           | `POST` | `{ "email": "string", "password": "string", "role": "admin" \| "instructor" \| "student" }` | `{ "access_token": "string", "token_type": "bearer", "user": { "id": "ID", "email": "string", "role": "string" } }` | Authenticates user credentials and returns JWT bearer token. |
| **`/auth/logout`**          | `POST` | `Authorization: Bearer <token>`                                                             | `{ "message": "Successfully logged out" }`                                                                          | Revokes the current session token.                           |
| **`/auth/forgot-password`** | `POST` | `{ "email": "string" }`                                                                     | `{ "message": "Reset code dispatched to email" }`                                                                   | Triggers a 6-digit email password reset code dispatch.       |

---

## 5. Backend Exception to Client UI Error Mapping

When REST solver commands or GraphQL requests encounter backend C++ exceptions, the client data layer maps HTTP status codes to user notifications:

```mermaid
flowchart LR
    ErrorResponse["HTTP Error Response"] --> CodeSwitch{"HTTP Status Code?"}
    CodeSwitch -->|400 Bad Request| EmptyEvents["Invalid Input Toast:<br/>Check subject/room mappings"]
    CodeSwitch -->|409 Conflict| StateLock["State Conflict Banner:<br/>Solver currently active"]
    CodeSwitch -->|422 Unprocessable| UnsolvableModal["Solvability Conflict Dialog:<br/>0 viable choices for domain constraints"]
    CodeSwitch -->|500 Internal Error| SystemCrash["System Alert:<br/>Native solver execution error"]
```

| HTTP Status             | C++ Backend Exception                                | Client UI Action      | User Message                                                                                                    |
| :---------------------- | :--------------------------------------------------- | :-------------------- | :-------------------------------------------------------------------------------------------------------------- |
| **`400 Bad Request`**   | `EmptyEventsError`<br/>`MissingSubjectModalityError` | Form Validation Alert | "Cannot run solver: Term contains unassigned or invalid subject modalities."                                    |
| **`409 Conflict`**      | `SolverNotReadyError`<br/>`SolverRunningError`       | Action Guard Toast    | "Solver is currently running. Pause execution before starting a new run."                                       |
| **`422 Unprocessable`** | `SolvabilityConflictError`                           | Diagnostic Modal      | "Unsolvable Schedule Bounds: CP-SAT precomposition detected zero valid domain choices for one or more courses." |

---

## 5. Client Optimistic Update & Synchronization Protocol

To ensure 60fps responsiveness on the interactive Gantt canvas, mutations update local state immediately:

1. **Pinning Assignment**:
   - User clicks lock toggle on an assignment.
   - Client updates `assignment.is_pinned = !current` in `AppContext` immediately.
   - Client issues `pinAssignment` GraphQL mutation in the background.
   - On mutation error: Revert `assignment.is_pinned` and display error toast.

2. **Drag-and-Drop Move**:
   - User drops an event onto a new timeslot/room grid cell.
   - Client performs local collision check against current dataset.
   - If collision detected: Render warning overlay while updating transient state.
   - Local state is persisted when user clicks "Save Changes" or triggers a "Guided Rerun".
