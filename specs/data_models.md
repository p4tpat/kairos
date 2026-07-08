# Data Models

## 1. Database Schema (PostgreSQL / SQLite)

Foreign keys enforce referential integrity with `ON DELETE CASCADE` where the child entity has no independent meaning without the parent, and `ON DELETE RESTRICT` where deletion should be explicitly blocked until dependent records are cleared.

---

### 1.1 Modalities

Shared instructional modality for rooms and subjects. Maps to the formal set K = {"Lab", "Lecture", ...}.

| Column  | Type          | Constraints                        |
| ------- | ------------- | ---------------------------------- |
| `id`    | `VARCHAR(36)` | `PRIMARY KEY` (UUIDv7 primary key) |
| `label` | `VARCHAR(64)` | `NOT NULL UNIQUE`                  |

---

### 1.2 Rooms

Physical spaces where class events are held (e.g., "R201", "LAB-3"). Capacity is omitted — the formal model assumes Universal Capacity Feasibility (Axiom 2: for all c ∈ C, there exists viable rooms where capacity ≥ cohort size). Modality maps to K_R(r) → K.

| Column        | Type          | Constraints                                             |
| ------------- | ------------- | ------------------------------------------------------- |
| `id`          | `VARCHAR(36)` | `PRIMARY KEY` (UUIDv7 primary key)                      |
| `code`        | `VARCHAR(32)` | `NOT NULL UNIQUE`                                       |
| `modality_id` | `VARCHAR(36)` | `NOT NULL REFERENCES modalities(id) ON DELETE RESTRICT` |

---

### 1.3 Subjects

Academic courses. Modality maps to K_S(s) → K, enforcing the Spatial Capability invariant (K_R(r) = K_S(s)).

| Column        | Type           | Constraints                                             |
| ------------- | -------------- | ------------------------------------------------------- |
| `id`          | `VARCHAR(36)`  | `PRIMARY KEY` (UUIDv7 primary key)                      |
| `code`        | `VARCHAR(16)`  | `NOT NULL UNIQUE`                                       |
| `description` | `VARCHAR(128)` | `NOT NULL`                                              |
| `units`       | `INTEGER`      | `NOT NULL CHECK (units > 0)`                            |
| `modality_id` | `VARCHAR(36)`  | `NOT NULL REFERENCES modalities(id) ON DELETE RESTRICT` |

---

### 1.4 Cohorts

Student groupings that move through the schedule as a unit. Maps to the formal set C = {0,1,...,C_N-1}.

| Column | Type          | Constraints                        |
| ------ | ------------- | ---------------------------------- |
| `id`   | `VARCHAR(36)` | `PRIMARY KEY` (UUIDv7 primary key) |
| `code` | `VARCHAR(16)` | `NOT NULL UNIQUE`                  |

---

### 1.5 Students

Individual students in the institution. The student ID is institution-provided (e.g., "2023-00142").

| Column        | Type           | Constraints    |
| ------------- | -------------- | -------------- |
| `id`          | `VARCHAR(16)`  | `PRIMARY KEY`  |
| `first_name`  | `VARCHAR(64)`  | `NOT NULL`     |
| `middle_name` | `VARCHAR(64)`  | `DEFAULT NULL` |
| `last_name`   | `VARCHAR(64)`  | `NOT NULL`     |
| `suffix`      | `VARCHAR(16)`  | `DEFAULT NULL` |
| `email`       | `VARCHAR(128)` | `UNIQUE`       |

---

### 1.6 Cohort Assignments (Junction)

Maps student memberships to specific cohorts per academic term. Enforces that a student belongs to at most one cohort per term.

| Column       | Type          | Constraints                                          |
| ------------ | ------------- | ---------------------------------------------------- |
| `student_id` | `VARCHAR(16)` | `NOT NULL REFERENCES students(id) ON DELETE CASCADE` |
| `cohort_id`  | `VARCHAR(36)` | `NOT NULL REFERENCES cohorts(id) ON DELETE CASCADE`  |
| `term_id`    | `VARCHAR(36)` | `NOT NULL REFERENCES terms(id) ON DELETE CASCADE`    |

**Primary key:** `(student_id, cohort_id, term_id)`
**Unique constraint:** `UNIQUE (student_id, term_id)`

---

### 1.7 Instructors

Instructors who are assigned to teach subjects. Maps to the formal set F = {0,1,...,F_N-1}.

| Column            | Type           | Constraints                                                      |
| ----------------- | -------------- | ---------------------------------------------------------------- |
| `id`              | `VARCHAR(36)`  | `PRIMARY KEY` (UUIDv7 primary key)                               |
| `first_name`      | `VARCHAR(64)`  | `NOT NULL`                                                       |
| `middle_name`     | `VARCHAR(64)`  | `DEFAULT NULL`                                                   |
| `last_name`       | `VARCHAR(64)`  | `NOT NULL`                                                       |
| `suffix`          | `VARCHAR(16)`  | `DEFAULT NULL`                                                   |
| `email`           | `VARCHAR(128)` | `UNIQUE`                                                         |
| `employment_type` | `VARCHAR(16)`  | `NOT NULL CHECK (employment_type IN ('full-time', 'part-time'))` |
| `max_units`       | `INTEGER`      | `NOT NULL CHECK (max_units > 0)`                                 |

---

### 1.8 Terms

Academic terms / semesters.

| Column       | Type          | Constraints                              |
| ------------ | ------------- | ---------------------------------------- |
| `id`         | `VARCHAR(36)` | `PRIMARY KEY` (UUIDv7 primary key)       |
| `name`       | `VARCHAR(32)` | `NOT NULL UNIQUE`                        |
| `start_date` | `DATE`        | `NOT NULL`                               |
| `end_date`   | `DATE`        | `NOT NULL CHECK (end_date > start_date)` |

---

### 1.9 Timeslots

Discrete time windows in the weekly grid. Maps to the formal set T = {0,1,...,T_N-1}. The formal model assumes exactly 3 structural slots per day, with the day extraction function d(t) = ⌊t/3⌋.

| Column        | Type      | Constraints                                     |
| ------------- | --------- | ----------------------------------------------- |
| `id`          | `INTEGER` | `PRIMARY KEY` (the index t from the formal set) |
| `day_of_week` | `INTEGER` | `NOT NULL CHECK (day_of_week BETWEEN 0 AND 6)`  |
| `start_time`  | `TIME`    | `NOT NULL`                                      |
| `end_time`    | `TIME`    | `NOT NULL CHECK (end_time > start_time)`        |

> The `id` is the positional index into the weekly timeslot grid (e.g., 0–2 = Monday slots, 3–5 = Tuesday slots, etc.). `day_of_week` and the time fields provide human-readable context and can be derived from `id` via `day_of_week = id / 3`. The table is prepopulated once at system setup and should not be modified during a scheduling term. Additionally, timeslots on the same day must not overlap (enforced via trigger in Section 1.18.3).

---

### 1.10 Instructor–Subject Assignment (Junction)

Maps which subjects each instructor is qualified to teach. Corresponds to the formal function F_S: F × S → {0,1} (Instructor Qualification mask).

| Column          | Type          | Constraints                                             |
| --------------- | ------------- | ------------------------------------------------------- |
| `instructor_id` | `VARCHAR(36)` | `NOT NULL REFERENCES instructors(id) ON DELETE CASCADE` |
| `subject_id`    | `VARCHAR(36)` | `NOT NULL REFERENCES subjects(id) ON DELETE CASCADE`    |

**Primary key:** `(instructor_id, subject_id)`

---

### 1.11 Instructor Blocked Timeslots (Junction)

Blacklist of timeslots in which an instructor is unavailable to teach for a specific term (e.g. administrative meetings or external duties). If a timeslot is not listed in this table for an instructor and term, they are assumed **available by default**.

| Column          | Type          | Constraints                                             |
| --------------- | ------------- | ------------------------------------------------------- |
| `instructor_id` | `VARCHAR(36)` | `NOT NULL REFERENCES instructors(id) ON DELETE CASCADE` |
| `timeslot_id`   | `INTEGER`     | `NOT NULL REFERENCES timeslots(id) ON DELETE CASCADE`   |
| `term_id`       | `VARCHAR(36)` | `NOT NULL REFERENCES terms(id) ON DELETE CASCADE`       |

**Primary key:** `(instructor_id, timeslot_id, term_id)`

---

### 1.12 Cohort–Subject Enrollment (Junction)

Maps the base curriculum for each cohort — which subjects the cohort must take in a specific academic term. Corresponds to the formal enrollment mapping E: C × Term → P(S). This defines the **regular** curriculum; irregular students use the adjustments table.

| Column       | Type          | Constraints                                          |
| ------------ | ------------- | ---------------------------------------------------- |
| `cohort_id`  | `VARCHAR(36)` | `NOT NULL REFERENCES cohorts(id) ON DELETE CASCADE`  |
| `subject_id` | `VARCHAR(36)` | `NOT NULL REFERENCES subjects(id) ON DELETE CASCADE` |
| `term_id`    | `VARCHAR(36)` | `NOT NULL REFERENCES terms(id) ON DELETE CASCADE`    |

**Primary key:** `(cohort_id, subject_id, term_id)`

---

### 1.13 Student–Subject Adjustments (Junction)

Tracks irregular student curriculum adjustments (adds and drops) for a specific academic term. These are applied to the student's base cohort curriculum to calculate their effective enrollment:
`E_effective(s) = (E(cohort(s)) \ drops(s)) ∪ additions(s)`

| Column        | Type           | Constraints                                          |
| ------------- | -------------- | ---------------------------------------------------- |
| `student_id`  | `VARCHAR(16)`  | `NOT NULL REFERENCES students(id) ON DELETE CASCADE` |
| `subject_id`  | `VARCHAR(36)`  | `NOT NULL REFERENCES subjects(id) ON DELETE CASCADE` |
| `term_id`     | `VARCHAR(36)`  | `NOT NULL REFERENCES terms(id) ON DELETE CASCADE`    |
| `is_addition` | `BOOLEAN`      | `NOT NULL`                                           |
| `reason`      | `VARCHAR(256)` | `DEFAULT NULL`                                       |

**Primary key:** `(student_id, subject_id, term_id)`

---

### 1.14 Room Blocked Timeslots (Junction)

Blacklist of timeslots in which a room is unavailable/blocked in for a specific term (e.g. maintenance or other facility bookings). If a timeslot is not listed in this table for a room and term, the room is assumed **available by default**.

| Column        | Type          | Constraints                                           |
| ------------- | ------------- | ----------------------------------------------------- |
| `room_id`     | `VARCHAR(36)` | `NOT NULL REFERENCES rooms(id) ON DELETE CASCADE`     |
| `timeslot_id` | `INTEGER`     | `NOT NULL REFERENCES timeslots(id) ON DELETE CASCADE` |
| `term_id`     | `VARCHAR(36)` | `NOT NULL REFERENCES terms(id) ON DELETE CASCADE`     |

**Primary key:** `(room_id, timeslot_id, term_id)`

---

### 1.15 Timetable Preferences

Soft constraint preferences submitted by instructors and students. Stored as structured JSON to accommodate the variable preference categories (work day preference, time-of-day bias, gap minimization). These feed into the soft energy components U_cohort, U_instructor, U_global.

| Column         | Type          | Constraints                                                 |
| -------------- | ------------- | ----------------------------------------------------------- |
| `id`           | `VARCHAR(36)` | `PRIMARY KEY` (UUIDv7 primary key)                          |
| `entity_type`  | `VARCHAR(16)` | `NOT NULL CHECK (entity_type IN ('instructor', 'student'))` |
| `entity_id`    | `VARCHAR(36)` | `NOT NULL`                                                  |
| `term_id`      | `VARCHAR(36)` | `NOT NULL REFERENCES terms(id) ON DELETE CASCADE`           |
| `preferences`  | `JSONB`       | `NOT NULL`                                                  |
| `submitted_at` | `TIMESTAMP`   | `DEFAULT NULL` (NULL = not yet submitted)                   |

**Unique constraint:** `UNIQUE (entity_type, entity_id, term_id)`

> **`preferences` JSON schema:**
>
> ```json
> {
>   "day_preferences": [
>     { "day": 0, "score": 10 },
>     { "day": 1, "score": 8 }
>   ],
>   "slot_preferences": [
>     { "slot_id": 0, "score": 10 },
>     { "slot_id": 1, "score": 6 }
>   ],
>   "gap_minimization": 8
> }
> ```
>
> - **`day_preferences`**: List of day indices (0-6) with rating scores [0, 10].
> - **`slot_preferences`**: List of slot indices with rating scores [0, 10].
> - **`gap_minimization`**: Desirability rating [0, 10] for minimizing consecutive class gaps.

---

### 1.16 Timetables

Stores the active state of timetables per term, agnostic to whether they were automatically generated or manually created.

> **Archiving:** Timetables are stored per Term. Multiple draft runs can exist for a term, but only one timetable is marked as `is_active = TRUE` (published) at any given time for that term.

| Column          | Type          | Constraints                                               |
| --------------- | ------------- | --------------------------------------------------------- |
| `id`            | `VARCHAR(36)` | `PRIMARY KEY` (UUIDv7 primary key)                        |
| `term_id`       | `VARCHAR(36)` | `NOT NULL REFERENCES terms(id) ON DELETE CASCADE`         |
| `created_at`    | `TIMESTAMP`   | `NOT NULL DEFAULT CURRENT_TIMESTAMP`                      |
| `is_active`     | `BOOLEAN`     | `NOT NULL DEFAULT FALSE`                                  |
| `solver_run_id` | `VARCHAR(36)` | `REFERENCES timetable_solver_runs(id) ON DELETE SET NULL` |

---

### 1.17 Timetable Assignments

Denormalized individual class assignments for a timetable. Wiped and repopulated upon the completion of a run.

| Column          | Type          | Constraints                                              |
| --------------- | ------------- | -------------------------------------------------------- |
| `id`            | `VARCHAR(36)` | `PRIMARY KEY` (UUIDv7 primary key)                       |
| `timetable_id`  | `VARCHAR(36)` | `NOT NULL REFERENCES timetables(id) ON DELETE CASCADE`   |
| `cohort_id`     | `VARCHAR(36)` | `NOT NULL REFERENCES cohorts(id) ON DELETE RESTRICT`     |
| `subject_id`    | `VARCHAR(36)` | `NOT NULL REFERENCES subjects(id) ON DELETE RESTRICT`    |
| `instructor_id` | `VARCHAR(36)` | `NOT NULL REFERENCES instructors(id) ON DELETE RESTRICT` |
| `room_id`       | `VARCHAR(36)` | `NOT NULL REFERENCES rooms(id) ON DELETE RESTRICT`       |
| `timeslot_id`   | `INTEGER`     | `NOT NULL REFERENCES timeslots(id) ON DELETE RESTRICT`   |
| `is_pinned`     | `BOOLEAN`     | `NOT NULL DEFAULT FALSE`                                 |

**Unique constraints:**

- `UNIQUE (timetable_id, cohort_id, subject_id)` — cohort takes a subject once per timetable
- `UNIQUE (timetable_id, cohort_id, timeslot_id)` — cohort cannot be double-booked
- `UNIQUE (timetable_id, instructor_id, timeslot_id)` — instructor cannot be double-booked
- `UNIQUE (timetable_id, room_id, timeslot_id)` — room cannot be double-booked

---

### 1.18 Timetable Solver Runs

Tracks execution status, input settings, energy metrics, and progress of the automatic timetabling solver runs.

| Column         | Type          | Constraints                                                                |
| -------------- | ------------- | -------------------------------------------------------------------------- |
| `id`           | `VARCHAR(36)` | `PRIMARY KEY` (UUIDv7 primary key)                                         |
| `status`       | `VARCHAR(16)` | `NOT NULL CHECK (status IN ('pending', 'running', 'completed', 'failed'))` |
| `parameters`   | `JSONB`       | `DEFAULT NULL` (GA/annealing cooling parameters, constraints, etc.)        |
| `result`       | `JSONB`       | `DEFAULT NULL` (output metrics or summary stats of the run)                |
| `energy_score` | `REAL`        | `DEFAULT NULL` (final energy/penalty score of the solution)                |
| `started_at`   | `TIMESTAMP`   | `DEFAULT NULL`                                                             |
| `completed_at` | `TIMESTAMP`   | `DEFAULT NULL`                                                             |

---

### 1.19 Database Triggers & Role Exclusivity Constraints

To guarantee the strict mutual exclusivity of roles (i.e., a single physical person cannot concurrently hold both student and instructor statuses), the database enforces this constraint using active triggers checking for email collisions.

#### 1.18.1 Student Role Exclusivity Trigger

Enforces that a person cannot be added or updated to `students` if they already exist in the `instructors` table.

```sql
CREATE TRIGGER check_student_role_exclusivity
BEFORE INSERT OR UPDATE ON students
FOR EACH ROW
WHEN NEW.email IS NOT NULL
BEGIN
    SELECT CASE
        WHEN EXISTS (SELECT 1 FROM instructors WHERE email = NEW.email)
        THEN RAISE(ABORT, 'Integrity Error: This email is already registered to an instructor.')
    END;
END;
```

#### 1.18.2 Instructor Role Exclusivity Trigger

Enforces that a person cannot be added or updated to `instructors` if they already exist in the `students` table.

```sql
CREATE TRIGGER check_instructor_role_exclusivity
BEFORE INSERT OR UPDATE ON instructors
FOR EACH ROW
WHEN NEW.email IS NOT NULL
BEGIN
    SELECT CASE
        WHEN EXISTS (SELECT 1 FROM students WHERE email = NEW.email)
        THEN RAISE(ABORT, 'Integrity Error: This email is already registered to a student.')
    END;
END;
```

#### 1.18.3 Timeslot Non-Overlapping Trigger

Enforces that timeslots defined on the same day cannot overlap in time.

```sql
CREATE TRIGGER check_timeslot_no_overlap
BEFORE INSERT OR UPDATE ON timeslots
FOR EACH ROW
BEGIN
    SELECT CASE
        WHEN EXISTS (
            SELECT 1 FROM timeslots
            WHERE day_of_week = NEW.day_of_week
              AND id != NEW.id
              AND NEW.start_time < end_time
              AND start_time < NEW.end_time
        )
        THEN RAISE(ABORT, 'Integrity Error: Timeslot overlaps with an existing slot on the same day.')
    END;
END;
```

---

## 2. Entity-Relationship Summary

```
modalities ──< rooms
modalities ──< subjects
cohorts    ──< students
cohorts    >──< subjects        (via cohort_subject_enrollment)
students   >──< subjects        (via student_subject_adjustments)
instructors >──< subjects       (via instructor_subject_assignment)
instructors >──< timeslots      (via instructor_blocked_timeslots)
rooms      >──< timeslots       (via room_blocked_timeslots)
timetables ──< timetable_assignments
timetables ──< timetable_solver_runs
timetable_assignments ──> cohorts, subjects, instructors, rooms, timeslots
```

---

## 3. In-Memory Algorithmic Structures (C++ Engine)

These structures exist only at runtime within the C++ thread pool. They are populated from the database via the Python FFI bridge at the start of a generation task and are never persisted directly. Notation aligns with the formal specification (formal/main.typ).

---

### 3.1 ClassEvent (Event Variable p_i)

The atomic unit of scheduling demand. One class event = one cohort must attend one subject.

```
ClassEvent {
    event_id    : uint32          // Index i into P
    section_id  : uint32          // FK → sections (c_j)
    subject_id  : uint32          // FK → subjects (s_j)
}
```

Derived from enrollment mapping: `P = { p_i | s_j ∈ E(c_j) }`

> **Irregular students**: At population time, the FFI bridge computes effective enrollment per student via `E_eff(s) = (E(c) \ drops(s)) ∪ additions(s)`. For scheduling purposes, class events are still section-level (the cohort attends), but irregular students may generate additional per-student events for their added subjects that aren't shared by the full section.

---

### 3.2 StateCoord (State x_i = ⟨t_i, r_i, f_i⟩)

The assignment target for a class event — when, where, and by whom.

```
StateCoord {
    timeslot_id : uint32          // t_i ∈ T
    room_id     : uint32          // r_i ∈ R
    faculty_id  : uint32          // f_i ∈ F
}
```

The state space X = { x_i | F_T(f_i, t_i) = 1 } is availability-filtered but not yet validity-pruned.

---

### 3.3 Gene (Assignment a_i = ⟨p_i, x_i⟩)

A single solidified schedule entry: a class event bound to a state coordinate.

```
Gene {
    event       : ClassEvent
    state       : StateCoord
    hard_penalty: float64         // h(a_i, ω)  — per-gene hard penalty
    soft_penalty: float64         // s(a_i, ω)  — per-gene soft penalty
    gene_penalty: float64         // P_gene(a_i, ω) ∈ [0, 2]
}
```

`gene_penalty` follows the split-range scoring: [0,1] for soft-only, (1,2] for hard violations.

---

### 3.4 Chromosome (Timetable ω: P → X)

A complete schedule. The chromosome is a vector of genes — one per class event.

```
Chromosome {
    genes         : vector<Gene>    // |genes| == |P| (total class events)
    energy        : float64         // U(ω, g) — unified system energy
    adjusted_energy: float64        // U_adj(ω, g) — after niche sharing
    hard_total    : float64         // H(ω) — aggregate hard penalty
    soft_total    : float64         // S(ω) — aggregate soft penalty
    zobrist_hash  : uint64          // H(ω) — Zobrist digest for clone detection
}
```

The mapping `ω: P → X` is realized by index correspondence: `genes[i].event.event_id == i`.

---

### 3.5 FeasibleDomain (D*global and D*ω)

The precomputed domain from Phase 1 (CP). Two levels per the formal spec:

```
FeasibleDomain {
    global  : vector<HashSet<StateCoord>>
    // global[event_id] = D_global(p_i)
    // Computed once. Membership check O(1).
    // Enforces H_int(p_i, x_i) = 0

    contextual : vector<HashSet<StateCoord>>
    // contextual[event_id] = D_ω(p_i)
    // Cloned from global per offspring assembly.
    // Mutated by Ψ (reduction operator) during repair.
}
```

---

### 3.6 Population (Π)

The evolutionary pool managed across generations.

```
Population {
    individuals    : vector<Chromosome>   // Π = {ω_1, ..., ω_N}
    generation     : uint32               // Current generation g
    temperature    : float64              // T(g) = T₀ · γ^g
    lambda         : float64              // λ(g) — dynamic penalty coefficient
    best_energy    : float64              // Lowest U(ω, g) seen so far
    stagnation_ctr : uint32               // Consecutive gens without improvement
    nogood_table   : HashMap<uint64, uint32>  // Probabilistic Conflict Hash: K
    zobrist_table  : Array<Array<uint64>>     // Z(p_i, x_i) random keys
}
```

---

### 3.7 GenerationConfig

Hyperparameters passed from Python at task kick-off. Maps directly to the formal Optimization Parameters (§2.1.4).

```
GenerationConfig {
    population_size     : uint32     // |Π| — number of individuals
    max_generations     : uint32     // G_max
    initial_temperature : float64    // T₀
    cooling_rate        : float64    // γ ∈ [0.95, 0.999]
    lambda_initial      : float64    // M₀
    lambda_max          : float64    // M_max
    lambda_exponent     : float64    // θ — constraint convergence exponent
    mutation_threshold  : float64    // τ_μ — mutation activation threshold
    stagnation_limit    : uint32     // n_stag
    convergence_eps     : float64    // ε_target
    sa_iterations       : uint32     // K_SA — micro-mutations per offspring
    parent_pool_size    : uint32     // N_parents
    fallback_probability: float64    // ε — stochastic fallback factor
    niche_competition   : float64    // α — niche competition factor
    speciation_radius   : uint32     // σ_share — Hamming distance threshold
    soft_weights        : map<string, float64>  // k_n per soft constraint
}
```

---

### 3.8 TaskStatus

Shared state between the C++ worker thread and the Python polling endpoint.

```
TaskStatus {
    task_id         : string          // Unique key returned to Python
    state           : enum { Pending, Running, Completed, Failed }
    current_gen     : uint32          // Real-time progress
    max_gen         : uint32          // G_max
    best_energy     : float64         // Current best U(ω*, g)
    hard_violations : uint32          // Remaining collisions in best individual
    error_message   : string          // Populated on failure
}
```

Accessed via `GET /api/schedule/status` through the FFI bridge.
