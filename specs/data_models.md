# Data Models

## 1. Database Schema (PostgreSQL / SQLite)

Foreign keys enforce referential integrity with `ON DELETE CASCADE` where the child entity has no independent meaning without the parent, and `ON DELETE RESTRICT` where deletion should be explicitly blocked until dependent records are cleared.

---

### 1.1 Categories

Shared classification for rooms and subjects. Maps to the formal set K = {"Lab", "Lecture", ...}.

| Column  | Type          | Constraints                 |
|---------|---------------|-----------------------------|
| `id`    | `INTEGER`     | `PRIMARY KEY AUTOINCREMENT` |
| `label` | `VARCHAR(64)` | `NOT NULL UNIQUE`           |

---

### 1.2 Names

Shared name table for all individuals (faculty and students). Centralizes name storage to avoid duplication across entity tables.

| Column        | Type           | Constraints                 |
|---------------|----------------|-----------------------------|
| `id`          | `INTEGER`      | `PRIMARY KEY AUTOINCREMENT` |
| `first_name`  | `VARCHAR(64)`  | `NOT NULL`                  |
| `middle_name` | `VARCHAR(64)`  | `DEFAULT NULL`              |
| `last_name`   | `VARCHAR(64)`  | `NOT NULL`                  |

---

### 1.3 Rooms

Physical spaces where class events are held. The room code/number serves as the primary key (e.g., "R201", "LAB-3"). Capacity is omitted — the formal model assumes Universal Capacity Feasibility (Axiom 2: for all c ∈ C, there exists viable rooms where capacity ≥ cohort size). Category maps to K_R(r) → K.

| Column        | Type          | Constraints                                             |
|---------------|---------------|---------------------------------------------------------|
| `id`          | `VARCHAR(32)` | `PRIMARY KEY`                                           |
| `category_id` | `INTEGER`     | `NOT NULL REFERENCES categories(id) ON DELETE RESTRICT` |

---

### 1.4 Subjects

Academic courses. The subject code serves as the primary key (e.g., "CS101", "MATH201"). Category maps to K_S(s) → K, enforcing the Spatial Capability invariant (K_R(r) = K_S(s)).

| Column        | Type           | Constraints                                             |
|---------------|----------------|---------------------------------------------------------|
| `id`          | `VARCHAR(16)`  | `PRIMARY KEY`                                           |
| `description` | `VARCHAR(128)` | `NOT NULL`                                              |
| `units`       | `INTEGER`      | `NOT NULL CHECK (units > 0)`                            |
| `category_id` | `INTEGER`      | `NOT NULL REFERENCES categories(id) ON DELETE RESTRICT` |

---

### 1.5 Sections (Cohorts)

Student groupings that move through the schedule as a unit. Maps to the formal set C = {0,1,...,C_N-1}. The section code serves as the primary key (e.g., "BSCS-3A", "BSIT-2B").

| Column | Type          | Constraints   |
|--------|---------------|---------------|
| `id`   | `VARCHAR(16)` | `PRIMARY KEY` |

---

### 1.6 Students

Individual students, each belonging to exactly one section. The student ID is institution-provided (e.g., "2023-00142").

| Column       | Type          | Constraints                                              |
|--------------|---------------|----------------------------------------------------------|
| `id`         | `VARCHAR(16)` | `PRIMARY KEY`                                            |
| `name_id`    | `INTEGER`     | `NOT NULL UNIQUE REFERENCES names(id) ON DELETE CASCADE` |
| `email`      | `VARCHAR(128)`| `UNIQUE`                                                 |
| `section_id` | `VARCHAR(16)` | `NOT NULL REFERENCES sections(id) ON DELETE CASCADE`     |

---

### 1.7 Faculty

Instructors who are assigned to teach subjects. Maps to the formal set F = {0,1,...,F_N-1}.

| Column            | Type          | Constraints                                          |
|-------------------|---------------|------------------------------------------------------|
| `id`              | `INTEGER`     | `PRIMARY KEY AUTOINCREMENT`                          |
| `name_id`         | `INTEGER`     | `NOT NULL UNIQUE REFERENCES names(id) ON DELETE CASCADE` |
| `email`           | `VARCHAR(128)`| `UNIQUE`                                             |
| `employment_type` | `VARCHAR(16)` | `NOT NULL CHECK (employment_type IN ('full-time', 'part-time'))` |
| `max_units`       | `INTEGER`     | `NOT NULL CHECK (max_units > 0)`                     |

---

### 1.8 Timeslots

Discrete time windows in the weekly grid. Maps to the formal set T = {0,1,...,T_N-1}. The formal model assumes exactly 3 structural slots per day, with the day extraction function d(t) = ⌊t/3⌋.

| Column       | Type      | Constraints                                    |
|--------------|-----------|------------------------------------------------|
| `id`         | `INTEGER` | `PRIMARY KEY` (the index t from the formal set) |
| `day_of_week`| `INTEGER` | `NOT NULL CHECK (day_of_week BETWEEN 0 AND 6)` |
| `start_time` | `TIME`    | `NOT NULL`                                     |
| `end_time`   | `TIME`    | `NOT NULL CHECK (end_time > start_time)`       |

> The `id` is the positional index into the weekly timeslot grid (e.g., 0–2 = Monday slots, 3–5 = Tuesday slots, etc.). `day_of_week` and the time fields provide human-readable context and can be derived from `id` via `day_of_week = id / 3`. The table is prepopulated once at system setup and should not be modified during a scheduling term. Additionally, timeslots on the same day must not overlap (enforced via trigger in Section 1.18.3).

---

### 1.9 Faculty–Subject Assignment (Junction)

Maps which subjects each faculty member is qualified to teach. Corresponds to the formal function F_S: F × S → {0,1} (Instructor Qualification mask).

| Column       | Type          | Constraints                                          |
|--------------|---------------|------------------------------------------------------|
| `faculty_id` | `INTEGER`     | `NOT NULL REFERENCES faculty(id) ON DELETE CASCADE`  |
| `subject_id` | `VARCHAR(16)` | `NOT NULL REFERENCES subjects(id) ON DELETE CASCADE` |

**Primary key:** `(faculty_id, subject_id)`

---

### 1.10 Faculty Time Availability (Junction)

Per-timeslot availability of each instructor. Corresponds to the formal function F_T: F × T → {0,1} — a pure binary mask. No preference weight here; preferences are stored separately in schedule_preferences.

| Column         | Type      | Constraints                                          |
|----------------|-----------|------------------------------------------------------|
| `faculty_id`   | `INTEGER` | `NOT NULL REFERENCES faculty(id) ON DELETE CASCADE`  |
| `timeslot_id`  | `INTEGER` | `NOT NULL REFERENCES timeslots(id) ON DELETE CASCADE`|
| `is_available` | `BOOLEAN` | `NOT NULL DEFAULT TRUE`                              |

**Primary key:** `(faculty_id, timeslot_id)`

---

### 1.11 Section–Subject Enrollment (Junction)

Maps the base curriculum for each cohort — which subjects the section must take. Corresponds to the formal enrollment mapping E: C → P(S). This defines the **regular** curriculum; irregular students use the addition/drop tables below.

| Column       | Type          | Constraints                                           |
|--------------|---------------|-------------------------------------------------------|
| `section_id` | `VARCHAR(16)` | `NOT NULL REFERENCES sections(id) ON DELETE CASCADE`  |
| `subject_id` | `VARCHAR(16)` | `NOT NULL REFERENCES subjects(id) ON DELETE CASCADE`  |

**Primary key:** `(section_id, subject_id)`

---

### 1.12 Student–Subject Additions (Junction)

Extra subjects an irregular student takes **beyond** their section's base curriculum. These are unioned with the section enrollment to compute the student's effective subject set.

| Column       | Type          | Constraints                                            |
|--------------|---------------|--------------------------------------------------------|
| `student_id` | `VARCHAR(16)` | `NOT NULL REFERENCES students(id) ON DELETE CASCADE`   |
| `subject_id` | `VARCHAR(16)` | `NOT NULL REFERENCES subjects(id) ON DELETE CASCADE`   |

**Primary key:** `(student_id, subject_id)`

---

### 1.13 Student–Subject Drops (Junction)

Subjects an irregular student **removes** from their section's base curriculum. These are subtracted from the section enrollment to compute the student's effective subject set.

| Column       | Type          | Constraints                                            |
|--------------|---------------|--------------------------------------------------------|
| `student_id` | `VARCHAR(16)` | `NOT NULL REFERENCES students(id) ON DELETE CASCADE`   |
| `subject_id` | `VARCHAR(16)` | `NOT NULL REFERENCES subjects(id) ON DELETE CASCADE`   |

**Primary key:** `(student_id, subject_id)`

> **Effective enrollment for student s in section c:**
> `E_effective(s) = (E(c) \ drops(s)) ∪ additions(s)`

---

### 1.14 Room Time Availability (Junction)

Per-timeslot availability of each room (admin-managed, e.g., rooms blocked for maintenance).

| Column         | Type          | Constraints                                          |
|----------------|---------------|------------------------------------------------------|
| `room_id`      | `VARCHAR(32)` | `NOT NULL REFERENCES rooms(id) ON DELETE CASCADE`    |
| `timeslot_id`  | `INTEGER`     | `NOT NULL REFERENCES timeslots(id) ON DELETE CASCADE`|
| `is_available`  | `BOOLEAN`    | `NOT NULL DEFAULT TRUE`                              |

**Primary key:** `(room_id, timeslot_id)`

---

### 1.15 Schedule Preferences

Soft constraint preferences submitted by faculty and students. Stored as structured JSON to accommodate the variable preference categories (work day preference, time-of-day bias, gap minimization). These feed into the soft energy components U_section, U_faculty, U_global.

| Column         | Type         | Constraints                                                     |
|----------------|--------------|-----------------------------------------------------------------|
| `id`           | `INTEGER`    | `PRIMARY KEY AUTOINCREMENT`                                     |
| `entity_type`  | `VARCHAR(8)` | `NOT NULL CHECK (entity_type IN ('faculty', 'student'))`        |
| `entity_id`    | `VARCHAR(16)`| `NOT NULL`                                                      |
| `preferences`  | `JSONB`      | `NOT NULL`                                                      |
| `submitted_at` | `TIMESTAMP`  | `DEFAULT NULL` (NULL = not yet submitted)                       |

**Unique constraint:** `UNIQUE (entity_type, entity_id)`

> **`preferences` JSON schema:**
> ```json
> {
>   "day_preferences": {
>     "0": 10,
>     "1": 8,
>     "2": 5,
>     "3": 0,
>     "4": 2
>   },
>   "slot_preferences": {
>     "0": 10,
>     "1": 6,
>     "2": 1
>   },
>   "gap_minimization": 8,
>   "weights": {
>     "day": 0.4,
>     "slot": 0.35,
>     "gap": 0.25
>   }
> }
> ```
> * **`day_preferences`**: Keys are formal day indices `0` to `4` (computed via $d(t) = \lfloor t/3 \rfloor$). Values are desirability ratings $[0, 10]$.
> * **`slot_preferences`**: Keys are intra-day slot indices `0` (morning), `1` (afternoon), `2` (evening) (computed via $t \pmod 3$). Values are desirability ratings $[0, 10]$.
> * **`gap_minimization`**: Desirability rating $[0, 10]$ for minimizing consecutive class gaps.
> * The `weights` object holds per-category stiffness coefficients $k_n$ that determine relative priority during soft penalty aggregation: $s(a_i, \omega) = \sum k_n \cdot S_n(a_i, \omega)$.

---

### 1.16 Generated Schedules

Stores the active state and output of the current schedule generation task. 

> **Transient Architecture:** The software operates in a strictly transient state and does not archive past schedules, terms, or academic years. There is only ever **at most one** active schedule in the database. Initiating a new generation run (`POST /api/schedule/generate`) completely wipes the previous scheduling state (via truncation/cascade delete) before starting.

| Column         | Type          | Constraints                                                                              |
|----------------|---------------|------------------------------------------------------------------------------------------|
| `id`           | `INTEGER`     | `PRIMARY KEY AUTOINCREMENT`                                                              |
| `task_id`      | `VARCHAR(64)` | `NOT NULL UNIQUE`                                                                        |
| `status`       | `VARCHAR(16)` | `NOT NULL CHECK (status IN ('pending', 'running', 'completed', 'failed'))`               |
| `parameters`   | `JSONB`       | `NOT NULL` (algorithm settings: population size, cooling rate, weights)                  |
| `result`       | `JSONB`       | `DEFAULT NULL` (the full timetable matrix)                                               |
| `energy_score` | `REAL`        | `DEFAULT NULL` (final system energy U(ω*, g))                                            |
| `started_at`   | `TIMESTAMP`   | `DEFAULT NULL`                                                                           |
| `completed_at` | `TIMESTAMP`   | `DEFAULT NULL`                                                                           |

---

### 1.17 Schedule Entries

Denormalized individual assignments from the current completed schedule, enabling direct per-entity queries without JSON parsing. Wiped and repopulated upon the completion of a successful scheduling run.

| Column         | Type          | Constraints                                                     |
|----------------|---------------|-----------------------------------------------------------------|
| `id`           | `INTEGER`     | `PRIMARY KEY AUTOINCREMENT`                                     |
| `schedule_id`  | `INTEGER`     | `NOT NULL REFERENCES generated_schedules(id) ON DELETE CASCADE` |
| `section_id`   | `VARCHAR(16)` | `NOT NULL REFERENCES sections(id) ON DELETE RESTRICT`           |
| `subject_id`   | `VARCHAR(16)` | `NOT NULL REFERENCES subjects(id) ON DELETE RESTRICT`           |
| `faculty_id`   | `INTEGER`     | `NOT NULL REFERENCES faculty(id) ON DELETE RESTRICT`            |
| `room_id`      | `VARCHAR(32)` | `NOT NULL REFERENCES rooms(id) ON DELETE RESTRICT`              |
| `timeslot_id`  | `INTEGER`     | `NOT NULL REFERENCES timeslots(id) ON DELETE RESTRICT`          |

**Unique constraint:** `UNIQUE (schedule_id, section_id, subject_id)` — each cohort-subject pair appears exactly once per schedule.

---

### 1.18 Database Triggers & Role Exclusivity Constraints

To guarantee the strict mutual exclusivity of roles (i.e., a single physical person cannot concurrently hold both student and faculty statuses), the database enforces this constraint using active triggers.

#### 1.18.1 Student Role Exclusivity Trigger
Enforces that a person cannot be added or updated to `students` if they already exist in the `faculty` table.

```sql
CREATE TRIGGER check_student_role_exclusivity
BEFORE INSERT OR UPDATE ON students
FOR EACH ROW
BEGIN
    SELECT CASE
        WHEN EXISTS (SELECT 1 FROM faculty WHERE name_id = NEW.name_id)
        THEN RAISE(ABORT, 'Integrity Error: This person is already registered as a faculty member.')
    END;
END;
```

#### 1.18.2 Faculty Role Exclusivity Trigger
Enforces that a person cannot be added or updated to `faculty` if they already exist in the `students` table.

```sql
CREATE TRIGGER check_faculty_role_exclusivity
BEFORE INSERT OR UPDATE ON faculty
FOR EACH ROW
BEGIN
    SELECT CASE
        WHEN EXISTS (SELECT 1 FROM students WHERE name_id = NEW.name_id)
        THEN RAISE(ABORT, 'Integrity Error: This person is already registered as a student.')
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
categories ──< rooms
categories ──< subjects
names      ──< students
names      ──< faculty
sections   ──< students
sections   >──< subjects        (via section_subject_enrollment)
students   >──< subjects        (via student_subject_additions)
students   >──< subjects        (via student_subject_drops)
faculty    >──< subjects        (via faculty_subject_assignment)
faculty    >──< timeslots       (via faculty_time_availability)
rooms      >──< timeslots       (via room_time_availability)
generated_schedules ──< schedule_entries
schedule_entries ──> sections, subjects, faculty, rooms, timeslots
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

### 3.2 StateCoordinate (State x_i = ⟨t_i, r_i, f_i⟩)

The assignment target for a class event — when, where, and by whom.

```
StateCoordinate {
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
    state       : StateCoordinate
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

### 3.5 FeasibleDomain (D_global and D_ω)

The precomputed domain from Phase 1 (CP). Two levels per the formal spec:

```
FeasibleDomain {
    global  : vector<HashSet<StateCoordinate>>
    // global[event_id] = D_global(p_i)
    // Computed once. Membership check O(1).
    // Enforces H_int(p_i, x_i) = 0

    contextual : vector<HashSet<StateCoordinate>>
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
