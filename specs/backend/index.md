# Kairos Backend Architecture & Subsystem Specification

## 1. Executive Summary & System Context

**Kairos** is an AI-Optimized Class Scheduling System engineered to solve complex, NP-hard timetabling problems under multi-variable academic constraints.

### Core Intent & System Mission

- **Automated Complexity Reduction**: Convert intractable timetabling search spaces into structured optimization envelopes that generate conflict-free schedules in seconds.
- **Full Human Agency & Manual Overrides**: Ensure humans retain absolute authority over final schedules. Users can directly create, edit, move, or override any class event assignment on the interactive UI canvas.
- **Human-in-the-Loop Co-Optimization & Locking**: When users manually lock ("pin") critical assignments (`is_pinned = True`), the solver respects them as immutable hard domain bounds, optimizing remaining unpinned events around human-enforced constraints.
- **Zero-Latency Telemetry**: Maintain real-time pipeline visibility and responsiveness during multi-minute background solver executions without blocking the web application.

```mermaid
flowchart TD
    subgraph PythonLayer ["Python Web Application"]
        FastAPI["FastAPI / Strawberry GraphQL / SQLAlchemy"]
    end

    subgraph FFI ["pybind11 FFI Surface Layer"]
        Module["scheduler_core (Exposes Primitives, Solver & ThreadPool)"]
    end

    subgraph NativeCpp ["Native C++ Engine Core"]
        Engine["C++ Tripartite Optimization Core<br/>(CP-SAT, GA, SA Algorithms)"]
        ThreadPool["Work-Stealing ThreadPool<br/>(Lock-Free Parallel Loops)"]
    end

    FastAPI --> Module
    Module --> Engine
    Module --> ThreadPool
    Engine -->|Parallel Task Execution| ThreadPool
```

---

## 2. Architectural Decision Record (ADR 001)

### Decision: Hybrid Polyglot Architecture

- **Context**: Timetabling optimization involves computationally heavy evolutionary search loops (Genetic Algorithm & Simulated Annealing) and constraint propagation. Pure Python implementations suffer from execution overhead and Global Interpreter Lock (GIL) contention. Pure C++ web frameworks introduce high development friction and boilerplate.
- **Decision**: Implement a **Hybrid Polyglot Architecture**:
  1. **Python Web Layer (FastAPI + SQLAlchemy + Strawberry GraphQL)**: Controls client communication, relational data persistence, schema validation, and API routing.
  2. **C++ Algorithmic Core (`scheduler_core`)**: Implements bare-metal mathematical optimization structures, vector-indexed constraint evaluations, and work-stealing thread parallelism.
  3. **Pybind11 FFI Bridge**: Exposes C++ solver classes and strongly-typed primitives to Python, releasing the GIL during optimization runs.

### Trade-off Analysis Matrix

| Design Choice                      | Benefits                                               | Costs / Risks                                                | Mitigation Strategy                                                       |
| :--------------------------------- | :----------------------------------------------------- | :----------------------------------------------------------- | :------------------------------------------------------------------------ |
| **Hybrid Polyglot (Python + C++)** | Bare-metal search speed; rapid web/DB API development. | Memory safety risk across FFI boundary; complex compilation. | Strict C++ boundary guards (`guard_init`); CMake/devenv build automation. |
| **Pure Python (FastAPI + DEAP)**   | Simple single-language codebase; rapid prototyping.    | Severe GIL lock contention; slow loop evaluation.            | Rejected due to performance limits on large university datasets.          |
| **Pure C++ (Drogon/Crow + C++)**   | Unified single-language executable; zero FFI overhead. | High friction for GraphQL/ORM database integrations.         | Rejected due to high development overhead for web/database features.      |

---

## 3. End-to-End System Data Flow & Guided Rerun Lifecycle

```mermaid
sequenceDiagram
    autonumber
    actor UI as Web UI
    participant API as Python API (FastAPI/SQLAlchemy)
    participant DB as Database (SQLite/Postgres)
    participant FFI as pybind11 FFI Bridge
    participant Cpp as C++ Solver Core (ThreadPool)

    UI->>API: CRUD Master / Term Data via GraphQL
    API->>DB: Persist relational models
    UI->>API: Initiate Schedule Run (POST /api/solvers)
    API->>DB: Query Term Resources
    API->>FFI: Convert DB Models to SolverInput
    FFI->>Cpp: Initialize & Start Async Solver
    loop Progress Polling
        UI->>API: Poll Progress (GET /api/solvers/{id}/progress)
        API->>Cpp: Read SolverProgress metrics
        API-->>UI: Return Progress Telemetry
    end
    Cpp-->>FFI: Return Optimized Timetable
    FFI-->>API: Convert to TimetableAssignment
    API->>DB: Save Timetable & Assignments
```

### Guided Rerun & Human-in-the-Loop Optimization

1. **Initial Generation**: User initiates schedule generation for an active term. The backend queries term data, constructs `SolverInput`, and executes background optimization.
2. **Review & Manual Overrides**: The user reviews the generated timetable on the interactive Gantt UI and can manually move, reassign, or override any class event to a preferred timeslot, room, or instructor.
3. **Assignment Pinning**: The user can explicitly lock ("pin") any assignment (whether generated automatically by the AI solver engine or placed manually by the user) by setting `is_pinned = True`.
4. **Seeded Co-Optimization Rerun**: When re-running the solver:
   - All current assignments are passed as `starting_state` (seeding initial candidate population to preserve human edits).
   - Pinned assignments (`is_pinned = True`) strictly lock domain coordinates in C++, guaranteeing the algorithm will never alter human-pinned decisions.
   - The solver optimizes remaining unpinned events around human-enforced constraints.

---

## 4. The 4 Core Backend Subsystems

The backend functionality is divided into **4 distinct, decoupled subsystems**:

| Subsystem                        | Core Intent & Responsibility                                                                    | Specification Reference                                      |
| :------------------------------- | :---------------------------------------------------------------------------------------------- | :----------------------------------------------------------- |
| **1. API / Web Layer**           | Decouple GraphQL data manipulation from non-blocking REST solver execution controls             | [API Subsystem Spec](api.md)                                 |
| **2. Persistence & Data Models** | Partition master assets from term data; enforce relational validation at database boundary      | [Persistence & Data Models Spec](persistence-data-models.md) |
| **3. FFI Bridge Subsystem**      | Provide zero-overhead, type-safe C++/Python interop with resource-conserving thread hibernation | [FFI Bridge Spec](ffi-bridge.md)                             |
| **4. Algorithmic Solver Core**   | Execute 3-phase hybrid search (CP+GA+SA) with lock-free concurrency and fast-fail pruning       | [Algorithmic Solver Core Spec](algorithmic-solver-core.md)   |

---

### Navigation Map

- 📖 [Subsystem 1: API / Web Layer Specification](api.md)
- 📖 [Subsystem 2: Persistence & Data Models Specification](persistence-data-models.md)
- 📖 [Subsystem 3: FFI Bridge Subsystem Specification](ffi-bridge.md)
- 📖 [Subsystem 4: Algorithmic Solver Core Specification](algorithmic-solver-core.md)
