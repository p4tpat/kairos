# Subsystem 4: Algorithmic Solver Core Specification

## Overview & Subsystem Intent

The **Algorithmic Solver Core Subsystem** is a high-performance, native C++ optimization engine (`namespace kairos`).

### Core Intent & Design Objectives

- **Maximum Search Efficiency**: Solve NP-hard timetabling optimization problems by coupling global population-level exploration with intensive local micro-refinement in a **Tripartite Memetic Algorithm (CP + GA + SA)**.
- **Multi-Year Term Scope Ingestion**: Ingest all student cohorts across all year levels (1st Year through 4th Year) in a single optimization pass for active term $T$. Resolves global resource contention (faculty, room capacities, lab modalities, timeslot blackouts) across the entire institution simultaneously.
- **Fast-Fail Constraint Pruning**: Prune impossible domain coordinates early (`Solver::init`) using CP-SAT unary constraint filtering. Throw `SolvabilityConflictError` immediately if an event has 0 valid domain choices, preventing wasted computation on unresolvable tasks.
- **Cache-Optimized Memory Locality**: Replaced $O(N^2)$ dynamic map allocations with contiguous pre-allocated vector-indexed buckets (`slot_assignments`) and incremental $O(k)$ delta updates (`update_timetable_assignment`) for $O(1)$ collision detection.
- **Lock-Free Thread Concurrency**: Scale optimization across all CPU cores using a custom work-stealing `ThreadPool` with thread-local deterministic RNG seeding (`std::mt19937`) to eliminate mutex locks during parallel loop steps.

---

## 1. Tripartite Memetic Optimization Loop

```mermaid
flowchart TD
    subgraph Init ["Initialization (Solver::init)"]
        Precomp["CP-SAT Unary Precomposition<br/>• Filters resource blocks & qualifications<br/>• Computes global_viable_domains<br/>• Throws SolvabilityConflictError if domain choices = 0"]
        Seed["Population Seeding & Setup<br/>• Seeds initial candidate population<br/>• Precomputes Zobrist hash table"]
    end

    subgraph IterationLoop ["Per-Generation Loop (Solver::step_internal)"]
        Tournament["1. Tournament Selection<br/>Biased by niche fitness sharing scores"]
        Crossover["2. Uniform Crossover<br/>Exchanges assignments, preserving pinned bounds"]
        ParallelRefine["3. Parallel Memetic Refinement (ThreadPool)<br/>• repair_conflicts(): Patches hard collisions<br/>• mutate_problematic_genes(): Adaptive mutation<br/>• SA Micro-iterations: Metropolis acceptance (ΔE)"]
        Elitism["4. Elitism & State Update<br/>• Preserves overall best candidate<br/>• Escalates penalty weight λ(g) & cools temperature T(g)"]
    end

    Init --> IterationLoop
    IterationLoop -->|Repeat until Max Gens or Stagnation| IterationLoop
```

### 1.1 Phase 1: CP-SAT Unary Precomposition (`Solver::init`)

- Executed synchronously during `Solver::init(input, config)`.
- **Constraint Domain Pruning**: Computes valid spatial coordinates $\langle t_i, r_i, f_i \rangle$ for each class event by checking qualified resources against room modalities and availability blocks (`global_viable_domains`).
- **Solvability Validation**: If any event has 0 viable coordinate choices, `exceptions::SolvabilityConflictError` is thrown immediately before allocating population memory.
- **Population Seeding**: Initializes `population_` (seeding starting states if provided) and builds the Zobrist hashing table.

### 1.2 Phase 2: Evolutionary Search Phase (`Solver::step_internal` - GA Operators)

- **Fitness Sharing (`apply_fitness_sharing`)**: Calculates niche sharing distance ($\sigma_{\text{share}}$) to adjust chromosome energy and preserve population diversity.
- **Tournament Selection**: Selects parent chromosomes (`tournament_size`) based on sharing-adjusted energy.
- **Uniform Crossover**: Swaps event assignments between parent pairs while strictly preserving pinned domain coordinates (`is_pinned = True`).

### 1.3 Phase 3: Memetic Refinement & SA Micro-iterations (`Solver::step_internal` - C++ ThreadPool)

- **Conflict Repair (`repair_conflicts`)**: Scans offspring for hard penalty collisions (room double-booking, instructor overlap) and samples alternative viable domain slots to repair collisions resulting from crossover.
- **Targeted Mutation (`mutate_problematic_genes`)**: Selectively mutates genes contributing to high penalty scores rather than uniform random flipping.
- **Simulated Annealing ($\Delta E$)**: Executes `sa_micro_iterations` per offspring using Metropolis acceptance criterion ($P = e^{-\Delta E / T}$) under geometric cooling ($T_{g+1} = T_g \cdot \text{cooling\_rate}$) and dynamic penalty escalation ($\lambda_g$).
- **Elitism**: Preserves the global best candidate across generations.

---

## 2. Work-Stealing Concurrency Engine (`ThreadPool`)

The C++ core provisions a lock-free parallel execution framework (`backend/src/cpp/thread-pool.hpp`):

```mermaid
flowchart TD
    Pool["ThreadPool"] --> Worker0["Worker Thread 0<br/>WorkStealingQueue (LIFO Push)"]
    Pool --> Worker1["Worker Thread 1<br/>WorkStealingQueue (LIFO Push)"]
    Pool --> WorkerN["Worker Thread N<br/>WorkStealingQueue (FIFO Steal)"]
```

### 2.1 Thread-Local Deterministic RNG Pattern

To prevent mutex contention across worker threads, parallel loops use thread-local `std::mt19937` instances:

```cpp
void process_parallel_mutations(std::vector<Timetable>& population, ThreadPool& pool) {
    pool.parallel_for(size_t(0), population.size(), [&](size_t i) {
        thread_local std::mt19937 thread_rng(std::random_device{}() + static_cast<uint32_t>(i));
        mutate_problematic_genes(population[i], global_domains, 0.5, thread_rng);
    });
}
```

---

## 3. C++ Exception Safeguards (`kairos::exceptions`)

Errors raised during validation, initialization, or execution inherit from distinct base exception classes in `backend/src/cpp/exceptions.hpp`:

```mermaid
classDiagram
    class std_exception["std::exception"]
    class InvalidSolverInputError ["InvalidSolverInputError"]
    class SolverError ["SolverError"]

    std_exception <|-- InvalidSolverInputError
    std_exception <|-- SolverError

    InvalidSolverInputError <|-- EmptyEventsError
    InvalidSolverInputError <|-- EmptyRoomsError
    InvalidSolverInputError <|-- MissingSubjectModalityError

    SolverError <|-- SolvabilityConflictError
    SolverError <|-- SolverUninitializedError
    SolverError <|-- SolverRunningError
```

### Exception Mapping Matrix

| Exception Class               | Base Type                 | HTTP Code | Trigger Description                                  |
| :---------------------------- | :------------------------ | :-------- | :--------------------------------------------------- |
| `EmptyEventsError`            | `InvalidSolverInputError` | `400`     | Event list in solver input is empty.                 |
| `MissingSubjectModalityError` | `InvalidSolverInputError` | `400`     | Modality mapping missing for class event.            |
| `SolvabilityConflictError`    | `SolverError`             | `422`     | Unary constraints eliminated all domain choices.     |
| `SolverUninitializedError`    | `SolverError`             | `400`     | `step()` or `start()` called before `init()`.        |
| `SolverNotReadyError`         | `SolverError`             | `409`     | Attempted start when solver not in `ready`/`paused`. |
| `SolverRunningError`          | `SolverError`             | `409`     | Attempted re-init while background loop is active.   |
