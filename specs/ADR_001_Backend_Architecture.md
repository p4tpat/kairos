# Architectural Decision Record (ADR) 001

## Title: Hybrid Polyglot Backend Architecture (Python Web + C++ Algorithmic Core)

**Status:** Accepted
**Date:** 2026-05-19

## Context
The AI-Optimized Class Scheduling System relies on a Tripartite Memetic Algorithm (Constraint Programming, Genetic Algorithm, Simulated Annealing) which is computationally intensive due to the NP-Hard nature of timetabling. 

The original thesis specified Python for both the backend algorithms (using DEAP) and the web server. However, the development team is highly proficient in C++, and C++ offers a magnitude of execution speed improvements over Python for heavy mathematical loops. The frontend is built with React.js, which necessitates HTTP API communication. Building the API layer and handling JSON serialization natively in C++ introduces high development friction, boilerplate, and complexity compared to modern Python web frameworks.

## Decision
We will implement a **Hybrid Polyglot Micro-architecture**.

1. **Web & API Layer (Python):** Python (e.g., FastAPI) will be exclusively responsible for handling HTTP requests, JSON serialization, database interaction, and frontend communication with React.js.
2. **Algorithmic Core (C++):** C++ will implement the core optimization engine (Constraint Programming via OR-Tools, Genetic Algorithm, and Simulated Annealing).
3. **Integration (FFI Bridging with Task Keys):** The C++ core will be integrated directly into the Python server via Foreign Function Interface (FFI) bridging (e.g., `pybind11`). The bridge will expose a non-blocking interface. When Python requests a schedule, C++ will instantly return a `task_id` (a key), allowing Python to poll the result and track real-time progress via a separate status endpoint.
4. **Concurrency Model (C++ Thread Pool):** To prevent the C++ execution from blocking the Python web server, the bridge will utilize a native C++ Thread Pool. When Python kicks off an optimization, the task is queued internally in C++. A C++ worker thread picks up the task and executes outside the bounds of the Python Global Interpreter Lock (GIL). This allows the Python web server (e.g., FastAPI) to remain fully responsive to concurrent HTTP requests while the heavy optimization runs in true parallel in the C++ background.

## Consequences

**Positive:**
*   **Maximum Performance:** The NP-Hard optimization loop runs at bare-metal C++ speeds without IPC (Inter-Process Communication) serialization overhead.
*   **Development Velocity:** Python retains control over the web layer, allowing rapid development of REST APIs and database models.
*   **Concurrency:** Releasing the GIL ensures the web server remains responsive during minutes-long scheduling generations.

**Negative / Risks:**
*   **Memory Safety Criticality:** Because the FFI bridge operates within the same memory space as the Python server, any C++ segmentation faults, out-of-bounds array access, or unhandled memory leaks will instantly crash the entire Python web process. The team strictly commits to writing 100% memory-safe C++ code to mitigate this risk.
*   **Build Complexity:** Requires maintaining a CMake build pipeline to compile the C++ algorithms into a shared library module (`.so` / `.pyd`) consumable by Python.

## Alternatives Considered
*   **Full C++ Backend (Crow/Drogon):** Rejected. The complexity of handling HTTP routing and JSON serialization in C++ degrades development velocity unacceptably.
*   **Subprocess Communication:** Rejected. While executing the C++ binary via a subprocess offers total crash isolation and memory safety for the web server, the team opted for the superior speed of FFI bridging based on confidence in C++ memory management.
*   **Rust (FFI):** Rejected. While Rust would inherently solve the memory safety risk of FFI bridging, the team lacks familiarity with the language and ecosystem.
