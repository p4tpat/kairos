# Kairos Backend Architecture & Subsystem Specification

## 1. Executive Summary & System Context

**Kairos** is an AI-Optimized Class Scheduling System engineered to solve complex NP-hard timetabling problems. The backend couples a rapid-development **Python Web Application** with a bare-metal **C++ Algorithmic Core** via a memory-safe `pybind11` Foreign Function Interface (FFI) bridge.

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
2. **Review & Pinning**: User reviews the generated Gantt layout in the UI and can manually lock ("pin") specific assignments (`is_pinned = True`).
3. **Seeded Rerun**: When re-running the solver:
   - Existing assignments are passed as `starting_state` (seeding initial GA candidate population).
   - Pinned assignments are flagged with `is_pinned = True` (strictly locking domain coordinates in C++ bounds).
   - The solver optimizes remaining unpinned events around human-enforced constraints.

---

## 4. The 4 Core Backend Subsystems

The backend functionality is divided into **4 distinct, decoupled subsystems**:

| Subsystem                        | Primary Responsibility                                                     | Specification Reference                                      |
| :------------------------------- | :------------------------------------------------------------------------- | :----------------------------------------------------------- |
| **1. API / Web Layer**           | GraphQL data queries/mutations & REST solver process lifecycle controls    | [API Subsystem Spec](api.md)                                 |
| **2. Persistence & Data Models** | SQLAlchemy ORM entities, master vs. term data, constraints, & cascades     | [Persistence & Data Models Spec](persistence-data-models.md) |
| **3. FFI Bridge Subsystem**      | `pybind11` binding surface, strong ID marshalling, & `SolverManager`       | [FFI Bridge Spec](ffi-bridge.md)                             |
| **4. Algorithmic Solver Core**   | Native C++ Tripartite Memetic Engine, `ThreadPool`, & exception safeguards | [Algorithmic Solver Core Spec](algorithmic-solver-core.md)   |

---

### Navigation Map

- 📖 [Subsystem 1: API / Web Layer Specification](api.md)
- 📖 [Subsystem 2: Persistence & Data Models Specification](persistence-data-models.md)
- 📖 [Subsystem 3: FFI Bridge Subsystem Specification](ffi-bridge.md)
- 📖 [Subsystem 4: Algorithmic Solver Core Specification](algorithmic-solver-core.md)
