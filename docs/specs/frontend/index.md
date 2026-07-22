# Kairos Frontend Architecture & Subsystem Specification

## 1. Executive Summary & System Context

The **Kairos Frontend Application** is a high-performance, real-time web interface built to deliver an intuitive, responsive, and empowering user experience for academic timetabling. Designed around human-in-the-loop co-optimization, it provides administrators, instructors, and students with transparent visibility and direct interactive control over AI-generated class schedules.

### Core Intent & System Mission

- **Seamless Human-in-the-Loop Co-Optimization**: Provide an interactive Gantt canvas where schedule managers can inspect, drag-and-drop, override, and lock ("pin") class assignments (`is_pinned = True`). Locked decisions act as immutable constraints during subsequent AI re-optimizations.
- **Dual API Communication Boundary**:
  - **GraphQL (`/api/graphql`)**: Queries and mutates deeply nested master and seasonal datasets (Terms, Cohorts, Subjects, Instructors, Rooms) without over-fetching or multiple roundtrips.
  - **REST (`/api/solvers/*`)**: Handles imperative background solver lifecycle commands (`start`, `pause`, `resume`, `cancel`) and zero-latency polling telemetry.
- **Real-Time Solver Telemetry Visualization**: Render live energy curve trends, generation counters, soft penalty breakdowns, and hard violation diagnostics during multi-minute C++ background solver runs.
- **Role-Tailored Perspectives**: Render specialized views for **Admins** (full CRUD, solver execution, pinning, weight configuration), **Instructors** (preference inputs, assigned schedule inspection), and **Students** (personalized course timetables).

```mermaid
flowchart TD
    subgraph Client ["React / Vite Frontend Architecture"]
        Router["React Router (Role & View Orchestration)"]
        UIComponents["UI Components (Radix UI / Framer Motion / Lucide)"]
        CanvasEngine["Interactive Timetable Canvas Engine (Gantt/Grid + DND + Pinning)"]
        ClientState["Client State & Cache Layer (GraphQL Client + REST Telemetry Store)"]
    end

    subgraph BackendAPI ["Backend System Boundary"]
        GraphQLAPI["GraphQL Endpoint (/api/graphql)"]
        RESTAPI["REST Solver Controller (/api/solvers)"]
    end

    Router --> UIComponents
    UIComponents --> CanvasEngine
    UIComponents --> ClientState
    CanvasEngine --> ClientState
    ClientState -->|Query / Mutate Master & Term Data| GraphQLAPI
    ClientState -->|Dispatch Lifecycle & Poll Progress| RESTAPI
```

---

## 2. Architectural Decision Record (ADR 002)

### Decision: Dual-Protocol Client Architecture with React, Vite & Tailwind CSS

- **Context**: Kairos requires managing complex relational graphs (Cohorts, Subjects, Instructors, Rooms, Timeslots) alongside real-time streaming/polling solver telemetry. Pure REST creates N+1 query overhead for deeply nested schedule trees, while pure GraphQL is poorly suited for imperative execution control and lightweight status polling.
- **Decision**: Implement a **Dual-Protocol Client Architecture**:
  1. **GraphQL Client (`/api/graphql`)**: Manages master entity CRUD, term configuration, and structured timetable graph retrieval.
  2. **REST Telemetry Poller (`/api/solvers/*`)**: Dispatches solver lifecycle actions (`POST /api/solvers/{id}/start`, `pause`, `resume`, `cancel`) and polls background telemetry at 500ms intervals during active solver runs.
  3. **Interactive UI Engine**: Built with React, Vite, Tailwind CSS, Framer Motion, and HTML5 Drag-and-Drop for smooth 60fps schedule grid manipulations.

### Trade-off Analysis Matrix

| Design Choice                              | Benefits                                                                                                                 | Costs / Risks                                                                 | Mitigation Strategy                                                                              |
| :----------------------------------------- | :----------------------------------------------------------------------------------------------------------------------- | :---------------------------------------------------------------------------- | :----------------------------------------------------------------------------------------------- |
| **Dual-Protocol Client (GraphQL + REST)**  | Optimal data fetching efficiency; zero REST wrapper overhead for complex trees; decoupled background process management. | Managing two API integration patterns in the client context.                  | Centralized custom hooks (`useSolverLifecycle`, `useTimetableData`) wrapping network operations. |
| **Pure GraphQL Client (GraphQL for all)**  | Single API protocol layer; unified client schema.                                                                        | High mutation overhead for high-frequency polling/telemetry stream.           | Rejected due to friction in wrapping imperative background process controls.                     |
| **Pure REST Client (REST JSON Endpoints)** | Simpler API contract definition.                                                                                         | Severe N+1 roundtrip bottleneck when assembling multi-entity timetable views. | Rejected due to bandwidth/latency limits on complex university schedule graphs.                  |

---

## 3. End-to-End Guided Rerun & Human-in-the-Loop UI Lifecycle

```mermaid
sequenceDiagram
    autonumber
    actor Admin as Schedule Manager (UI)
    participant UI as Interactive Gantt Canvas
    participant Store as Client State & API Hooks
    participant REST as REST Solver API (/api/solvers)
    participant GQL as GraphQL API (/api/graphql)

    Admin->>UI: Configure Soft Weights & Click "Run Solver"
    UI->>Store: Dispatch Solver Initialization
    Store->>REST: POST /api/solvers (Term ID + Config)
    REST-->>Store: Return solver_id & status "ready"
    Store->>REST: POST /api/solvers/{id}/start
    loop Live Telemetry Polling (500ms)
        Store->>REST: GET /api/solvers/{id}/progress
        REST-->>Store: Telemetry Payload (Gen, Energy, Assignments)
        Store-->>UI: Update Energy Chart & Live Preview Canvas
    end
    REST-->>Store: Execution Status "completed"
    Store->>GQL: Query Full Optimized Timetable
    GQL-->>UI: Render Interactive Schedule Grid

    Admin->>UI: Drag-and-Drop Assignment to New Timeslot/Room
    Admin->>UI: Click "Pin Assignment" (is_pinned = True)
    UI->>Store: Dispatch Pin Mutation
    Store->>GQL: Mutation pinAssignment(assignmentId, isPinned: true)
    GQL-->>Store: Updated TimetableAssignment

    Admin->>UI: Click "Guided Rerun / Re-Optimize"
    UI->>Store: Initiate Seeded Solver Run
    Store->>REST: POST /api/solvers (Term ID + Starting State + Pinned Constraints)
    Note over REST: Backend C++ Engine strictly locks pinned coordinates & optimizes unpinned events
```

### Guided Rerun UI Experience

1. **Initial Setup & Execution**: The administrator configures term soft constraint weights (instructor preferences, cohort gaps, room stability) and triggers schedule generation. Real-time telemetry charts display energy convergence.
2. **Review & Manual Overrides**: The generated schedule is rendered on an interactive Gantt canvas. The user can drag-and-drop any event across timeslots, rooms, or instructors. Conflict detection highlights double-bookings instantly.
3. **Pinning Controls**: Clicking the lock icon on an assignment sets `is_pinned = True`. Visual indicators distinguish human-locked events from fluid AI choices.
4. **Seeded Co-Optimization**: Triggering a re-run sends all pinned events to the C++ engine as immutable domain bounds while using the current schedule as a starting seed, preserving human edits while resolving remaining conflicts.

---

## 4. The 4 Core Frontend Subsystems

The frontend architecture is partitioned into **4 distinct, decoupled subsystems**:

| Subsystem                                        | Core Intent & Responsibility                                                                                     | Specification Reference                                                      |
| :----------------------------------------------- | :--------------------------------------------------------------------------------------------------------------- | :--------------------------------------------------------------------------- |
| **1. Client State & Data Layer**                 | Orchestrate GraphQL entity queries/mutations and REST solver lifecycle controls with optimistic updates          | [Client State & Data Layer Spec](state-and-data-fetching.md)                 |
| **2. UI Component Architecture & Design System** | Provide a cohesive tokenized design system and responsive role-based views (Admin, Instructor, Student)          | [UI Components & Design System Spec](ui-components-and-design-system.md)     |
| **3. Interactive Timetable Canvas & Overrides**  | Render Gantt/grid schedule visualizations with drag-and-drop editing, conflict detection, and assignment pinning | [Timetable Canvas & Overrides Spec](timetable-canvas-and-overrides.md)       |
| **4. Solver Telemetry & Guided Rerun Control**   | Render real-time progress charts, soft weight controls, and guided rerun co-optimization triggers                | [Solver Telemetry & Guided Rerun Spec](solver-telemetry-and-guided-rerun.md) |

---

### Navigation Map

- 📖 [Subsystem 1: Client State & Data Layer Specification](state-and-data-fetching.md)
- 📖 [Subsystem 2: UI Component Architecture & Design System Specification](ui-components-and-design-system.md)
- 📖 [Subsystem 3: Interactive Timetable Canvas & Manual Override Engine Specification](timetable-canvas-and-overrides.md)
- 📖 [Subsystem 4: Solver Telemetry Dashboard & Guided Rerun Control Specification](solver-telemetry-and-guided-rerun.md)
