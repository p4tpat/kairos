# Subsystem 4: Solver Telemetry Dashboard & Guided Rerun Control Specification

## Overview & Subsystem Intent

The **Solver Telemetry Dashboard & Guided Rerun Control Subsystem** provides real-time visibility into the C++ background optimization engine and provides intuitive controls for human-guided co-optimization.

### Core Architectural Intent

- **Zero-Latency Telemetry Streaming**: Ingest 500ms REST progress updates (`GET /api/solvers/{id}/progress`) without locking the main thread or causing UI jank.
- **Interactive Energy Convergence Visualization**: Render live energy curve trends, generation counters, hard violation breakdowns, and stagnation counters using Recharts.
- **Soft Constraint Weight Configuration**: Provide responsive UI sliders allowing users to tune optimization priorities (instructor preferences, cohort gaps, room stability) prior to solver runs.
- **Guided Rerun & Seeded Co-Optimization Engine**: Orchestrate guided schedule re-optimization, seeding initial candidate populations with current schedule states while enforcing pinned assignments (`is_pinned = True`) as immutable domain bounds in C++.

---

## 1. Real-Time Telemetry Dashboard Architecture

```mermaid
flowchart TD
    subgraph ControlPanel ["Solver Configuration & Control Panel"]
        SoftWeightSliders["Soft Weight Sliders<br/>• Instructor Preference<br/>• Cohort Gap<br/>• Room Stability"]
        ExecutionControls["Execution Control Bar<br/>[Start] [Pause] [Resume] [Cancel]"]
    end

    subgraph TelemetryDashboard ["Live Telemetry Monitor"]
        EnergyChart["Energy Convergence Chart<br/>(Recharts Line Chart: Generation vs. Best Energy)"]
        ProgressRing["Generation Counter & Progress Ring<br/>(Gen 145 / 500)"]
        ViolationCounters["Hard Violation & Stagnation Counters"]
    end

    subgraph BackendREST ["REST Telemetry Poller (/api/solvers)"]
        Poller["useSolverTelemetry (500ms Interval)"]
    end

    ControlPanel -->|Dispatch Start/Pause/Cancel| BackendREST
    BackendREST -->|Stream Telemetry Payload| TelemetryDashboard
```

---

## 2. Soft Weight Configuration Interface

Prior to initiating an optimization run, schedule managers configure soft constraint penalty weights:

```mermaid
flowchart LR
    Sliders["Soft Weight Sliders in UI"] -->|Input Values| PayloadBuilder["Build SolverRunRequestSchema"]
    PayloadBuilder -->|POST /api/solvers| BackendInit["Initialize C++ Solver Instance"]
```

### 2.1 Weight Parameter Definitions

| Parameter Name              | Schema Key              | Default Value | Range       | Intent & Optimization Impact                                                     |
| :-------------------------- | :---------------------- | :------------ | :---------- | :------------------------------------------------------------------------------- |
| **Instructor Preference**   | `instructor_preference` | `1.0`         | `0.0 - 5.0` | Penalizes assigning instructors to non-preferred timeslots or days.              |
| **Cohort Gap Minimization** | `cohort_gap`            | `2.0`         | `0.0 - 5.0` | Penalizes dead hours (idle gaps > 1 hour) in student cohort daily schedules.     |
| **Room Stability**          | `room_stability`        | `0.5`         | `0.0 - 5.0` | Penalizes switching room locations for consecutive lectures of the same section. |

---

## 3. Real-Time Telemetry Visualization Specification

During background execution, the dashboard ingests `SolverTelemetryPayload` updates and updates UI visualizations:

```typescript
// Telemetry Component State Contract
export interface TelemetryViewState {
  solverId: string | null;
  status: "idle" | "ready" | "running" | "paused" | "completed" | "failed";
  currentGeneration: number;
  maxGenerations: number;
  bestEnergy: number;
  hardViolations: number;
  stagnationCount: number;
  energyHistory: Array<{
    generation: number;
    energy: number;
    hardViolations: number;
  }>;
}
```

### 3.1 Live Energy Convergence Line Chart

- **X-Axis**: Generation Counter ($0 \dots \text{max\_generations}$).
- **Y-Axis (Left)**: Best Chromosome Energy ($E$).
- **Y-Axis (Right)**: Hard Constraint Violations.
- **Visual Styling**: Neon cyan smooth curve with glassmorphic background container (`backdrop-blur-md bg-slate-900/80`).

---

## 4. Guided Rerun & Seeded Co-Optimization Workflow

The Guided Rerun workflow allows human schedulers to refine generated timetables iteratively.

```mermaid
sequenceDiagram
    autonumber
    actor Admin as Schedule Manager
    participant UI as Telemetry & Canvas UI
    participant REST as REST API (/api/solvers)
    participant Cpp as C++ Tripartite Solver

    Admin->>UI: Pin critical assignments on Canvas (is_pinned = True)
    Admin->>UI: Adjust Soft Weights & Click "Re-Optimize Schedule"
    UI->>REST: POST /api/solvers (Term ID + Config + Current Schedule Seed)
    REST->>Cpp: Solver::init(input, config, starting_state)
    Note over Cpp: CP-SAT precomposition locks pinned coordinates as hard bounds
    REST-->>UI: Return solver_id & status "ready"
    UI->>REST: POST /api/solvers/{id}/start
    loop Live Polling (500ms)
        REST-->>UI: Live Progress Metrics (Unpinned events being optimized around pinned bounds)
    end
    REST-->>UI: Execution Completed
    UI-->>Admin: Render Co-Optimized Timetable (Preserving all human pins)
```

### 4.1 Guided Rerun Execution Invariants

1. **Immutable Pin Guarantee**: Pinned assignments (`is_pinned = True`) are passed to the C++ solver as immutable domain bounds. The solver will **never** alter their timeslot, room, or instructor coordinates.
2. **Population Seeding**: Unpinned assignments from the current schedule are passed as the `starting_state` chromosome seed, preserving good partial layouts and accelerating search convergence.
3. **Adaptive Soft Weight Tuning**: Schedulers can adjust weights between reruns (e.g. increasing `cohort_gap` weight if the draft timetable contains too many student dead hours).
