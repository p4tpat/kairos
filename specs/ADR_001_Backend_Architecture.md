# Architectural Decision Record (ADR) 001

## Title: Hybrid Polyglot Backend Architecture (Python Web + C++ Algorithmic Core)

**Status:** Accepted
**Date:** 2026-05-19

## Context

The AI-Optimized Class Scheduling System relies on a Tripartite Memetic Algorithm (Constraint Programming, Genetic Algorithm, Simulated Annealing) which is computationally intensive due to the NP-Hard nature of timetabling.

The original thesis specified Python for both the backend algorithms (using DEAP) and the web server. However, the development team is highly proficient in C++, and C++ offers a magnitude of execution speed improvements over Python for heavy mathematical loops and evolutionary evaluations. The frontend is built with React.js, which necessitates HTTP API communication. Building the API layer and handling JSON serialization natively in C++ introduces high development friction, boilerplate, and complexity compared to modern Python web frameworks.

## Decision

We will implement a **Hybrid Polyglot Micro-architecture**.

┌────────────────────────────────────────────────────────┐
│ Python Web Layer │
│ (FastAPI, Uvicorn, SQLAlchemy Database Models) │
└───────────────────────────┬────────────────────────────┘
│
pybind11 FFI Bridge Surface
┌──────────────────────────▼────────────────────────────┐
│ bindings.cpp │
│ (Exposes scheduler_core Primitives & Solver Object) │
└──────────────────────────┬────────────────────────────┘
│
┌───────────────────────┴───────────────────────┐
▼ ▼
┌──────────────────────────────┐ ┌──────────────────────────────┐
│ solver-io.hpp │ │ data-model.hpp │
│ (SolverInput / SolverOutput) │ │ (StrongId, StateCoord, etc.) │
└──────────────┬───────────────┘ └──────────────┬───────────────┘
│ │
├───────────────────────────────────────┤
▼ ▼
┌──────────────────────────────┐ ┌──────────────────────────────┐
│ solver.cpp │ │ thread-pool.hpp │
│ (Tripartite Optimization) ├───────►│ (Work-Stealing Concurrency) │
└──────────────┬───────────────┘ └──────────────────────────────┘
│
▼
┌──────────────────────────────┐
│ exceptions.hpp │
│ (Strict Boundary Invariants)│
└──────────────────────────────┘

1. The FFI Surface Layer
   Integration between the runtimes is achieved by compiling the C++ engine into a native shared library module named scheduler_core via pybind11.

- **Primitive Marshalling:** Zero-overhead domain identifiers are registered as explicit Python classes (EventId, CohortId, SubjectId, TimeslotId, RoomId, InstructorId, ModalityId) to block raw integer type-mixing across the FFI boundary.

- **Domain Model Exposure:** Primitives such as ClassEvent, StateCoord, Timeslot, Assignment, and Timetable are bound directly, allowing Python to natively pass and inspect complete schedules.

- **Control Binding:** The asynchronous lifecycle surface of the stateful Solver class along with SolverConfig, SolverStatus enums, and SolverProgress tracking telemetry are exposed to allow real-time pipeline visibility from the Python web server.

2. Domain Data Modeling & Resource Semantic
   The engine guarantees mathematical layout compliance and type safety at compile time.

- **Strongly-Typed IDs:** Implemented using a custom, zero-overhead StrongId<IdType Type> template wrapper encapsulating a uint32_t value. Custom std::hash specializations are injected directly into the std namespace to permit these IDs to act as direct keys within fast std::unordered_map and std::unordered_set collections

- **State Coordinates:** The core mathematical assignment state space is represented by StateCoord, defining a structural matrix tuple of $\langle t_i, r_i, f_i \rangle$ representing a unique TimeslotId, RoomId, and InstructorId. C++20 default member-wise comparisons (operator== = default) are used for spatial match checks.

- **Entity Invariants:** Instructor and Room models encapsulate local requirement validation logic (e.g., is_qualified, is_compatible, is_available) using fast set-lookup checks (.contains()).

- **Timetable Representation:** Chromosomes are encapsulated within a Timetable structure, storing an array of active assignments, tracking metrics (energy, hard_total, soft_total), structural clone detection data via a zobrist_hash, and a pre-allocated vector-of-vectors (slot_assignments) caching schedule layouts to optimize neighborhood scans.

3. Strict Boundary Validation & Exceptional Flows
   Before triggering heavy optimization loops, the system guarantees domain integrity using a two-tier validation approach

- **Structural Validation:** The SolverInput::validate() method executes sequential referential integrity checks, catching empty data matrices and checking that entity availabilities point to existing timeslots.

- **Bounds and Range Guardrails:** Preference entities are inspected to confirm day indices( 0-4 for Monday-Friday), slot indices (0-2 for Morning/Afternoon/Evening), and utility ratings (0-10) stay strictly inside safe algorithmic envelopes.

- **Hierarchical Error Architecture:** Custom Exceptions inherit from distinct functional bases

- - **InvalidSolverInputError:** Handles compile time structural configuration issues. (e.g., EmptyEventsError, MissingSubjectModalityError, PreferenceDayOutOfBoundsError).

- - **SolverError:** Handles active runtime operational state faults (e.g., SolverRunningError, SolverUninitializedError, SolvabilityConflictError).

4. Algorithmic Optimization Pipeline
   The stateful Solver class controls execution across a robust multi-phase loop

- **Phase 1: Domain Constraint Precomposition(init):** Instantiates problem spaces, maps out a multi-dimensional constraint space via an immutable SolverInput packet, and computes global_viable_domains by checking qualified resources against constraints. If an event evaluates to zero valid target locations, a high-agency SolvabilityConflictError is thrown immediately to avoid entering unresolvable loops.

- **Phase 2: Evolutionary Population Search(step_internal):** Manages populations through a Genetic Algorithm step using tournament selection biased by niche fitness sharing scores, alongside uniform crossover points.

- **Phase 3: Local Refinement & Repair:** Offspring are pushed through a context-aware conflict repair loop (repair_conflicts) that samples alternative viable domains to patch hard resource collisions. This is paired with an adaptive targeted mutation step (mutate_problematic_genes) and Simulated Annealing micro-iterations running Metropolis acceptance logic (ΔE) to break free from local optima.

5. Concurrent Execution Engine
   Parallel loops bypass the Python Global Interpreter Lock(GIL) completely via a thread-safe implementation.

- **Work Stealing Architecture:** The core provisions a native ThreadPool managing a sequence of WorkStealingQueue instances. Workers interact with their local queue in a LIFO pattern to maximize CPU cache locality, switching to a FIFO stealing behavior on external queues when idling to balance structural loads evenly.

- **Thread Local Safeties:** Worker allocations are tracked across an isolated worker_index variable. To ensure thread safety during parallel steps, execution structures copy thread-local std::mt19937 engines seeded from the master random generator to maintain deterministic results without introducing execution bottlenecks.

- **Rayon Style Data Parallelism:** A custom parallel_for loop divides massive optimization index spaces into distinct ranges using dynamic chunking (targeting approximately 4 blocks per worker thread), blocking until all concurrent operations resolve safely.

## Consequences

**Positive:**

- **Bare Metal Performance Velocities:** Core scheduling loops achieve optimal processing speeds by leveraging specialized pre-allocated neighborhood structures and single-pass O(S) cohort gap grids instead of relying on slow O(S x N) full-chromosome scans.

- **Total Concurrency Isolation:** Offspring evaluation, mutation passes, and Simulated Annealing steps run across parallel work-stealing pathways, ensuring the primary web engine remains free to stream real-time telemetry updates.

- **Strict Memory and Type Predictability:** Enforcing zero-overhead typing wrappers prevents object mixing across the FFI, while automated lifecycle management via std::jthread and shared pointers helps eliminate leaks.

**Negative / Risks:**

- **FFI Boundary Crash Vulnerability:** Memory faults inside the native C++ space (like indexing errors or out-of-memory states) bypass the Python interpreter and can drop the entire application instance instantly. This risk is addressed by putting the solver state variables behind explicit state transition guards (guard_init, guard_start, etc.) and enforcing complete structural validation prior to execution.

- **Complex Compilation Pipelines:** Changes to domain data models necessitate clean multi-stage compilation steps through tools like CMake to keep the scheduler_core shared library (.so / .pyd) aligned with the Python web models.

## Alternatives Considered

- **Full C++ Backend (Crow/Drogon):** Rejected. The complexity of handling HTTP routing and JSON serialization in C++ degrades development velocity unacceptably.
- **Subprocess Communication:** Rejected. While executing the C++ binary via a subprocess offers total crash isolation and memory safety for the web server, the team opted for the superior speed of FFI bridging based on confidence in C++ memory management.
- **Rust (FFI):** Rejected. While Rust would inherently solve the memory safety risk of FFI bridging, the team lacks familiarity with the language and ecosystem.
