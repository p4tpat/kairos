# Data Models Specification (Part 1: Database Schema)

This document defines the physical database schema for the **Kairos** automated scheduling system.

---

## 1. Database Schema (PostgreSQL / SQLite)

Foreign keys enforce referential integrity with `ON DELETE CASCADE` where child entities have no independent existence without parent entities, and `ON DELETE RESTRICT` where deletion must be explicitly blocked until dependent records are resolved.

---

### 1.1 Modalities

Shared instructional modality for rooms and subjects. Maps to the formal set $K = \{\text{"Lab"}, \text{"Lecture"}, \dots\}$.

| Column  | Type          | Constraints            |
| :------ | :------------ | :--------------------- |
| `id`    | `VARCHAR(36)` | `PRIMARY KEY` (UUIDv7) |
| `label` | `VARCHAR(64)` | `NOT NULL UNIQUE`      |

---

### 1.2 Rooms

Physical spaces where class events take place (e.g., "R201", "LAB-3"). Modality maps to $K_R(r) \to K$.

| Column        | Type          | Constraints                                             |
| :------------ | :------------ | :------------------------------------------------------ |
| `id`          | `VARCHAR(36)` | `PRIMARY KEY` (UUIDv7)                                  |
| `code`        | `VARCHAR(32)` | `NOT NULL UNIQUE`                                       |
| `modality_id` | `VARCHAR(36)` | `NOT NULL REFERENCES modalities(id) ON DELETE RESTRICT` |

---

### 1.3 Subjects

Academic courses. Modality maps to $K_S(s) \to K$, enforcing spatial capability compatibility ($K_R(r) = K_S(s)$).

| Column        | Type           | Constraints                                             |
| :------------ | :------------- | :------------------------------------------------------ |
| `id`          | `VARCHAR(36)`  | `PRIMARY KEY` (UUIDv7)                                  |
| `code`        | `VARCHAR(16)`  | `NOT NULL UNIQUE`                                       |
| `description` | `VARCHAR(128)` | `NOT NULL`                                              |
| `units`       | `INTEGER`      | `NOT NULL CHECK (units > 0)`                            |
| `modality_id` | `VARCHAR(36)`  | `NOT NULL REFERENCES modalities(id) ON DELETE RESTRICT` |

---

### 1.4 Cohorts

Student groupings that move through the schedule as a unit. Maps to the formal set $C = \{0, 1, \dots, C_N-1\}$.

| Column | Type          | Constraints            |
| :----- | :------------ | :--------------------- |
| `id`   | `VARCHAR(36)` | `PRIMARY KEY` (UUIDv7) |
| `code` | `VARCHAR(16)` | `NOT NULL UNIQUE`      |

---

### 1.5 Students

Individual students registered in the institution.

| Column        | Type           | Constraints    |
| :------------ | :------------- | :------------- |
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
| :----------- | :------------ | :--------------------------------------------------- |
| `student_id` | `VARCHAR(16)` | `NOT NULL REFERENCES students(id) ON DELETE CASCADE` |
| `cohort_id`  | `VARCHAR(36)` | `NOT NULL REFERENCES cohorts(id) ON DELETE CASCADE`  |
| `term_id`    | `VARCHAR(36)` | `NOT NULL REFERENCES terms(id) ON DELETE CASCADE`    |

- **Primary Key:** `(student_id, cohort_id, term_id)`
- **Unique Constraint:** `UNIQUE (student_id, term_id)`

---

### 1.7 Instructors

Faculty members assigned to teach subjects. Maps to the formal set $F = \{0, 1, \dots, F_N-1\}$.

| Column            | Type           | Constraints                                                      |
| :---------------- | :------------- | :--------------------------------------------------------------- |
| `id`              | `VARCHAR(36)`  | `PRIMARY KEY` (UUIDv7)                                           |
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
| :----------- | :------------ | :--------------------------------------- |
| `id`         | `VARCHAR(36)` | `PRIMARY KEY` (UUIDv7)                   |
| `name`       | `VARCHAR(32)` | `NOT NULL UNIQUE`                        |
| `start_date` | `DATE`        | `NOT NULL`                               |
| `end_date`   | `DATE`        | `NOT NULL CHECK (end_date > start_date)` |

---

### 1.9 Timeslots

Discrete time windows in the weekly grid. Maps to the formal set $T = \{0, 1, \dots, T_N-1\}$. The system assumes 3 structural slots per day ($t \in [0, 14]$ for a 5-day week), with the day extraction function $d(t) = \lfloor t/3 \rfloor$.

| Column        | Type      | Constraints                                    |
| :------------ | :-------- | :--------------------------------------------- |
| `id`          | `INTEGER` | `PRIMARY KEY` (Index $t$)                      |
| `day_of_week` | `INTEGER` | `NOT NULL CHECK (day_of_week BETWEEN 0 AND 6)` |
| `start_time`  | `TIME`    | `NOT NULL`                                     |
| `end_time`    | `TIME`    | `NOT NULL CHECK (end_time > start_time)`       |

> **Note:** The `id` column is the zero-indexed integer key into the weekly timeslot grid (0–2 = Monday, 3–5 = Tuesday, etc.). Timeslots on the same day must not overlap in time duration.

---

### 1.10 Instructor–Subject Qualification (Junction)

Maps which subjects each instructor is qualified to teach. Corresponds to the formal qualification matrix $F_S: F \times S \to \{0, 1\}$.

| Column          | Type          | Constraints                                             |
| :-------------- | :------------ | :------------------------------------------------------ |
| `instructor_id` | `VARCHAR(36)` | `NOT NULL REFERENCES instructors(id) ON DELETE CASCADE` |
| `subject_id`    | `VARCHAR(36)` | `NOT NULL REFERENCES subjects(id) ON DELETE CASCADE`    |

- **Primary Key:** `(instructor_id, subject_id)`

---

### 1.11 Instructor Blocked Timeslots (Junction)

Blacklist of timeslots in which an instructor is unavailable to teach during a specific term. If unlisted, the instructor is treated as **available by default**.

| Column          | Type          | Constraints                                             |
| :-------------- | :------------ | :------------------------------------------------------ |
| `instructor_id` | `VARCHAR(36)` | `NOT NULL REFERENCES instructors(id) ON DELETE CASCADE` |
| `timeslot_id`   | `INTEGER`     | `NOT NULL REFERENCES timeslots(id) ON DELETE CASCADE`   |
| `term_id`       | `VARCHAR(36)` | `NOT NULL REFERENCES terms(id) ON DELETE CASCADE`       |

- **Primary Key:** `(instructor_id, timeslot_id, term_id)`

---

### 1.12 Cohort–Subject Enrollment (Junction)

Maps base curriculum requirements per cohort for an academic term ($E: C \times \text{Term} \to \mathcal{P}(S)$).

| Column       | Type          | Constraints                                          |
| :----------- | :------------ | :--------------------------------------------------- |
| `cohort_id`  | `VARCHAR(36)` | `NOT NULL REFERENCES cohorts(id) ON DELETE CASCADE`  |
| `subject_id` | `VARCHAR(36)` | `NOT NULL REFERENCES subjects(id) ON DELETE CASCADE` |
| `term_id`    | `VARCHAR(36)` | `NOT NULL REFERENCES terms(id) ON DELETE CASCADE`    |

- **Primary Key:** `(cohort_id, subject_id, term_id)`

---

### 1.13 Student–Subject Adjustments (Junction)

Tracks individual course additions and drops for irregular students during a term:

$$E_{\text{effective}}(s) = (E(\text{cohort}(s)) \setminus \text{drops}(s)) \cup \text{additions}(s)$$

| Column        | Type           | Constraints                                          |
| :------------ | :------------- | :--------------------------------------------------- |
| `student_id`  | `VARCHAR(16)`  | `NOT NULL REFERENCES students(id) ON DELETE CASCADE` |
| `subject_id`  | `VARCHAR(36)`  | `NOT NULL REFERENCES subjects(id) ON DELETE CASCADE` |
| `term_id`     | `VARCHAR(36)`  | `NOT NULL REFERENCES terms(id) ON DELETE CASCADE`    |
| `is_addition` | `BOOLEAN`      | `NOT NULL`                                           |
| `reason`      | `VARCHAR(256)` | `DEFAULT NULL`                                       |

- **Primary Key:** `(student_id, subject_id, term_id)`

---

### 1.14 Room Blocked Timeslots (Junction)

Blacklist of timeslots in which a room is unavailable for assignment during a term. If unlisted, the room is treated as **available by default**.

| Column        | Type          | Constraints                                           |
| :------------ | :------------ | :---------------------------------------------------- |
| `room_id`     | `VARCHAR(36)` | `NOT NULL REFERENCES rooms(id) ON DELETE CASCADE`     |
| `timeslot_id` | `INTEGER`     | `NOT NULL REFERENCES timeslots(id) ON DELETE CASCADE` |
| `term_id`     | `VARCHAR(36)` | `NOT NULL REFERENCES terms(id) ON DELETE CASCADE`     |

- **Primary Key:** `(room_id, timeslot_id, term_id)`

---

### 1.15 Timetable Preferences

Soft constraint preferences submitted by instructors or student cohorts, formatted as structured JSON.

| Column         | Type          | Constraints                                                |
| :------------- | :------------ | :--------------------------------------------------------- |
| `id`           | `VARCHAR(36)` | `PRIMARY KEY` (UUIDv7)                                     |
| `entity_type`  | `VARCHAR(16)` | `NOT NULL CHECK (entity_type IN ('instructor', 'cohort'))` |
| `entity_id`    | `VARCHAR(36)` | `NOT NULL`                                                 |
| `term_id`      | `VARCHAR(36)` | `NOT NULL REFERENCES terms(id) ON DELETE CASCADE`          |
| `preferences`  | `JSONB`       | `NOT NULL`                                                 |
| `submitted_at` | `TIMESTAMP`   | `DEFAULT NULL`                                             |

- **Unique Constraint:** `UNIQUE (entity_type, entity_id, term_id)`

#### JSON Preference Schema Example

````json
{
  "day_preferences": [
    { "day": 0, "score": 10 },
    { "day": 1, "score": 8 }
  ],
  "slot_preferences": [
    { "slot_id": 0, "score": 10 },
    { "slot_id": 1, "score": 6 }
  ],
  "gap_minimization": 8
}

---

### 1.16 Timetables

Stores parent timetable headers per term.

> **Archiving:** Timetables are stored per Term. Multiple draft runs can exist for a term, but only one timetable is marked as `is_active = TRUE` (published) at any given time for that term.

| Column | Type | Constraints |
| :--- | :--- | :--- |
| `id` | `VARCHAR(36)` | `PRIMARY KEY` (UUIDv7) |
| `term_id` | `VARCHAR(36)` | `NOT NULL REFERENCES terms(id) ON DELETE CASCADE` |
| `created_at` | `TIMESTAMP` | `NOT NULL DEFAULT CURRENT_TIMESTAMP` |
| `is_active` | `BOOLEAN` | `NOT NULL DEFAULT FALSE` |
| `solver_run_id` | `VARCHAR(36)` | `REFERENCES timetable_solver_runs(id) ON DELETE SET NULL` |

---

### 1.17 Timetable Assignments

Individual scheduled assignments linked to a timetable solution. Wiped and repopulated upon the completion of a solver run.

| Column | Type | Constraints |
| :--- | :--- | :--- |
| `id` | `VARCHAR(36)` | `PRIMARY KEY` (UUIDv7) |
| `timetable_id` | `VARCHAR(36)` | `NOT NULL REFERENCES timetables(id) ON DELETE CASCADE` |
| `cohort_id` | `VARCHAR(36)` | `NOT NULL REFERENCES cohorts(id) ON DELETE RESTRICT` |
| `subject_id` | `VARCHAR(36)` | `NOT NULL REFERENCES subjects(id) ON DELETE RESTRICT` |
| `instructor_id` | `VARCHAR(36)` | `NOT NULL REFERENCES instructors(id) ON DELETE RESTRICT` |
| `room_id` | `VARCHAR(36)` | `NOT NULL REFERENCES rooms(id) ON DELETE RESTRICT` |
| `timeslot_id` | `INTEGER` | `NOT NULL REFERENCES timeslots(id) ON DELETE RESTRICT` |
| `is_pinned` | `BOOLEAN` | `NOT NULL DEFAULT FALSE` |

* **Unique Constraints:**
  * `UNIQUE (timetable_id, cohort_id, subject_id)` — cohort takes a subject once per timetable
  * `UNIQUE (timetable_id, cohort_id, timeslot_id)` — cohort cannot be double-booked
  * `UNIQUE (timetable_id, instructor_id, timeslot_id)` — instructor cannot be double-booked
  * `UNIQUE (timetable_id, room_id, timeslot_id)` — room cannot be double-booked

---

### 1.18 Timetable Solver Runs

Execution logs, status tracking, and hyperparameter settings for automated solver runs.

| Column | Type | Constraints |
| :--- | :--- | :--- |
| `id` | `VARCHAR(36)` | `PRIMARY KEY` (UUIDv7) |
| `status` | `VARCHAR(16)` | `NOT NULL CHECK (status IN ('pending', 'running', 'completed', 'failed', 'cancelled'))` |
| `parameters` | `JSONB` | `DEFAULT NULL` (GA/annealing cooling parameters, weights, etc.) |
| `result` | `JSONB` | `DEFAULT NULL` (output metrics or summary stats of the run) |
| `energy_score` | `REAL` | `DEFAULT NULL` (final energy/penalty score of the solution) |
| `started_at` | `TIMESTAMP` | `DEFAULT NULL` |
| `completed_at` | `TIMESTAMP` | `DEFAULT NULL` |

---

### 1.19 Database Triggers & Role Exclusivity Constraints

To guarantee strict mutual exclusivity of roles (i.e., a single physical person cannot concurrently hold both student and instructor statuses), the database enforces this constraint using triggers checking for email collisions.

#### 1.19.1 Student Role Exclusivity Trigger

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



---

#### 1.19.2 Instructor Role Exclusivity Trigger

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

#### 1.19.3 Timeslot Non-Overlapping Trigger

Enforces that timeslots defined on the same day cannot overlap in time duration.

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

## 2. Entity-Relationship Diagram

````

modalities ──< rooms
modalities ──< subjects
cohorts ──< students
cohorts >──< subjects (via cohort_subject_enrollment)
students >──< subjects (via student_subject_adjustments)
instructors >──< subjects (via instructor_subject_assignment)
instructors >──< timeslots (via instructor_blocked_timeslots)
rooms >──< timeslots (via room_blocked_timeslots)
timetables ──< timetable_assignments
timetables ──< timetable_solver_runs
timetable_assignments ──> cohorts, subjects, instructors, rooms, timeslots

````

## 3. In-Memory C++ Algorithmic Structures (`kairos` Namespace)

These native C++ structures (`data-model.hpp`, `solver-io.hpp`, `solver.hpp`, `thread-pool.hpp`) exist in memory during engine execution. They are populated from the PostgreSQL database via Python FFI bindings at solver initialization.

---

### 3.1 Type-Safe Strong Identifiers (`StrongId<Tag>`)

To prevent accidental integer domain scalar mixing (e.g., passing a `RoomId` as a `TimeslotId`), all domain entity keys utilize explicit strong identifier template wrappers.

```cpp
namespace kairos {

template <typename Tag>
struct StrongId {
    uint32_t value{0};

    constexpr explicit StrongId(uint32_t val = 0) : value(val) {}
    constexpr auto operator<=>(const StrongId&) const = default;
    constexpr explicit operator uint32_t() const { return value; }
};

// Distinct Domain Identifier Tags
struct EventTag {};
struct CohortTag {};
struct SubjectTag {};
struct TimeslotTag {};
struct RoomTag {};
struct InstructorTag {};
struct ModalityTag {};

using EventId      = StrongId<EventTag>;
using CohortId     = StrongId<CohortTag>;
using SubjectId    = StrongId<SubjectTag>;
using TimeslotId   = StrongId<TimeslotTag>;
using RoomId       = StrongId<RoomTag>;
using InstructorId = StrongId<InstructorTag>;
using ModalityId   = StrongId<ModalityTag>;

} // namespace kairos

### 3.2 Demand Class Event (`ClassEvent`)

The atomic unit of scheduling demand $p_i \in P$. Represents a single required cohort-subject delivery unit.

```cpp
namespace kairos {

struct ClassEvent {
    EventId id;                 // Unique demand identifier i
    CohortId cohort_id;         // Student cohort/section (e.g., BSCS-3A)
    SubjectId subject_id;       // Course subject identifier
    ModalityId modality_id;     // Teaching modality (e.g., Lecture vs Lab)
    uint32_t duration_slots{1}; // Continuous duration in discrete slots
};

} // namespace kairos

### 3.3 State Coordinate (`StateCoord`)

The target coordinate tuple $x_i = \langle t_i, r_i, f_i \rangle$ within the spatial-temporal space $X$.

```cpp
namespace kairos {

struct StateCoord {
    TimeslotId timeslot;     // Discrete weekly timeslot index t_i
    RoomId room;             // Classroom or laboratory space r_i
    InstructorId instructor; // Assigned faculty member f_i

    bool operator==(const StateCoord& other) const = default;
};

} // namespace kairos

### 3.4 Assignment Gene (`Assignment`)

A single solidified schedule gene entry $a_i = \langle p_i, x_i \rangle$, binding a class demand event to a state coordinate.

```cpp
namespace kairos {

struct Assignment {
    ClassEvent event;          // Scheduled demand unit p_i
    StateCoord state;          // Assigned location & resource coordinate x_i
    double hard_penalty{0.0};  // Structural collision score h(a_i, w)
    double soft_penalty{0.0};  // Preference violation score s(a_i, w)
    double gene_penalty{0.0};  // Combined gene violation score in range [0.0, 2.0]
};

} // namespace kairos

### 3.5 Timetable Chromosome (`Timetable`)

A complete candidate schedule chromosome $\omega: P \to X$, represented as a contiguous array of assignment genes with cached spatial layout indexing and structural digests.

```cpp
namespace kairos {

struct Timetable {
    std::vector<Assignment> assignments; // Complete vector of assigned events
    double energy{0.0};                  // Unified system energy score U(w, g)
    double adjusted_energy{0.0};         // Energy score post niche-sharing penalty
    double hard_total{0.0};              // Sum of hard constraint violations H(w)
    double soft_total{0.0};              // Sum of soft preference violations S(w)
    uint64_t zobrist_hash{0};            // Structural Hash Digest for clone detection

    // Fast spatial layout index cache: slot_assignments[timeslot_id] -> vector of assignment indices
    std::vector<std::vector<size_t>> slot_assignments;
};

} // namespace kairos

### 3.6 Feasible Domain (`GlobalViableDomains`)

Precomputed viable coordinate domains $D_{\text{global}}(p_i)$ constructed during Phase 1 Constraint Programming pruning.

```cpp
namespace kairos {

// Mapping from EventId to valid StateCoord search vectors
using GlobalViableDomains = std::unordered_map<EventId, std::vector<StateCoord>>;

} // namespace kairos

### 3.7 Population Pool & State Management (`Population`)

The evolutionary population container managing individuals across search generations.

```cpp
namespace kairos {

struct Population {
    std::vector<Timetable> individuals;             // Population pool \Pi = {\omega_1, ..., \omega_N}
    uint32_t generation{0};                         // Current generation index g
    double temperature{100.0};                      // Active annealing temperature T(g)
    double lambda{10.0};                            // Escalating penalty scale factor \lambda(g)
    double best_energy{0.0};                        // Lowest energy observed
    uint32_t stagnation_counter{0};                 // Consecutive generations without improvement
    std::unordered_map<uint64_t, uint32_t> tabu_map; // Digest hash map for clone prevention
};

} // namespace kairos

### 3.8 Entity Preference Model (`SchedulePreferences`)

Structured numerical preference weights submitted by instructors and student cohorts, driving soft constraint minimization.

```cpp
namespace kairos {

struct SchedulePreferences {
    uint32_t entity_id;
    std::string entity_type; // "instructor" or "cohort"

    // Day preference map: Day Index (0-4) -> Desirability Rating (0-10)
    std::unordered_map<uint32_t, uint32_t> day_preferences;

    // Slot preference map: Slot Index (0-2) -> Desirability Rating (0-10)
    std::unordered_map<uint32_t, uint32_t> slot_preferences;

    uint32_t gap_minimization_desire{0}; // Desirability rating (0-10)

    double day_weight{0.0};
    double slot_weight{0.0};
    double gap_weight{0.0};
};

} // namespace kairos

### 3.9 Solver Configuration (`SolverConfig`)

Configuration parameters supplied via FFI at task execution start.

```cpp
namespace kairos {

struct SolverConfig {
    uint32_t population_size{100};
    uint32_t max_generations{500};
    double initial_temperature{100.0};
    double cooling_rate{0.98};
    double lambda_initial{10.0};
    double lambda_max{1000.0};
    double lambda_exponent{2.0};
    double mutation_threshold{0.5};
    uint32_t stagnation_limit{50};
    double convergence_eps{1e-4};
    uint32_t sa_iterations{10};
    uint32_t parent_pool_size{20};
    double fallback_probability{0.1};
    double niche_competition{0.5};
    uint32_t speciation_radius{3};

    std::unordered_map<std::string, double> soft_weights{
        {"instructor_day", 1.0},
        {"instructor_slot", 1.0},
        {"cohort_gap", 2.0}
    };
};

} // namespace kairos

### 3.10 Solver Telemetry & State API (`SolverProgress` & `SolverOutput`)

Real-time progress telemetry and execution containers queried through the Python FFI boundary.

```cpp
namespace kairos {

enum class SolverStatus {
    Uninitialized,
    Ready,
    Running,
    Paused,
    Completed,
    Failed,
    Cancelled
};

struct SolverProgress {
    uint32_t current_generation{0};
    uint32_t max_generations{0};
    double best_energy{0.0};
    double current_temperature{0.0};
    double hard_violations{0.0};
    double soft_violations{0.0};
    SolverStatus status{SolverStatus::Uninitialized};
};

struct SolverOutput {
    Timetable best_timetable;
    SolverProgress final_progress;
    double execution_time_seconds{0.0};
    std::string error_message;
};

} // namespace kairos

# 4. Algorithmic Architecture & Execution

---

### 4.1 Phase 1: Constraint Programming (CP) Domain Pruning

Phase 1 reduces the search space by constructing the restricted viable domain $D_{\text{global}}(p_i)$ for each class event demand $p_i \in P$. This eliminates hard-constraint invalid tuples $\langle t, r, f \rangle$ prior to evolutionary search.

```cpp
namespace kairos {

// Phase 1 Domain Pruner Function Interface
GlobalViableDomains prune_search_space(
    const std::vector<ClassEvent>& events,
    const std::vector<TimeslotId>& timeslots,
    const std::vector<RoomId>& rooms,
    const std::vector<InstructorId>& instructors,
    const ConstraintsMatrix& hard_constraints
);

} // namespace kairos

### 4.2 Phase 2: Evolutionary Population Search (Genetic Algorithm)

Phase 2 executes the memetic population loop, utilizing crossover, mutation, and penalty escalation to evolve the population pool toward feasible, low-energy state configurations.

```cpp
namespace kairos {

// Unified energy calculation function signature
void calculate_unified_energy(
    Timetable& timetable,
    double lambda_coefficient,
    const std::unordered_map<InstructorId, SchedulePreferences>& faculty_preferences,
    const std::unordered_map<CohortId, SchedulePreferences>& cohort_preferences
);

// Problematic gene mutation operator signature
void mutate_problematic_gene(
    Timetable& timetable,
    const GlobalViableDomains& global_viable_domains,
    double mutation_threshold,
    std::mt19937& rng
);

} // namespace kairos

### 4.3 Phase 3: Simulated Annealing Micro-Refinement Engine

Phase 3 applies Simulated Annealing micro-refinements to escape local minima in candidate schedules, utilizing the Metropolis acceptance criterion over the unified energy landscape.

```cpp
namespace kairos {

// Metropolis acceptance evaluation function signature
bool metropolis_acceptance(
    double energy_current,
    double energy_proposed,
    double temperature,
    std::mt19937& rng
);

// Temperature cooling schedule function signature
double cool_temperature(
    double current_temp,
    double cooling_rate
);

} // namespace kairos

### 4.4 Phase 4: End-to-End Orchestration & Solver Engine (`Solver`)

The core orchestration class managing the tripartite optimization pipeline across evolutionary epochs and thread pool worker tasks.

```cpp
namespace kairos {

class Solver {
public:
    explicit Solver(const SolverConfig& config);
    ~Solver();

    void initialize(
        const std::vector<ClassEvent>& events,
        const GlobalViableDomains& viable_domains,
        const std::vector<TimeslotId>& timeslots,
        const std::vector<RoomId>& rooms,
        const std::vector<InstructorId>& instructors
    );

    void start();
    void pause();
    void resume();
    void cancel();

    SolverProgress get_progress() const;
    SolverOutput get_output() const;

private:
    void run_optimization_loop();
};

} // namespace kairos

# 5. Asynchronous Thread Pool & Execution Controller

---

### 5.1 Native Thread Pool & Work-Stealing Abstraction (`ThreadPool`)

A zero-allocation, lock-free work-stealing thread pool designed to distribute population evaluation tasks across hardware threads outside the Python Global Interpreter Lock (GIL).

```cpp
namespace kairos {

class ThreadPool {
public:
    explicit ThreadPool(size_t num_threads = 0);
    ~ThreadPool();

    template <typename IndexType, typename Function>
    void parallel_for(IndexType start, IndexType end, Function&& func);

    size_t get_thread_count() const noexcept;
    void shutdown() noexcept;

private:
    struct Impl;
    std::unique_ptr<Impl> pimpl;
};

} // namespace kairos

### 5.2 Python FFI Boundary & Interoperability Layer (`PYBIND11_MODULE`)

The Pybind11 binding interface exposing the high-performance C++ engine and core data structures directly to the Python control plane without crossing the global interpreter lock bottleneck.

```cpp
#include <pybind11/pybind11.h>
#include <pybind11/stl.h>
#include <pybind11/functional.h>

namespace py = pybind11;

PYBIND11_MODULE(kairos_engine, m) {
    m.doc() = "High-performance hybrid memetic class scheduling engine core";

    // Bind SolverStatus enum
    py::enum_<kairos::SolverStatus>(m, "SolverStatus")
        .value("Uninitialized", kairos::SolverStatus::Uninitialized)
        .value("Ready", kairos::SolverStatus::Ready)
        .value("Running", kairos::SolverStatus::Running)
        .value("Paused", kairos::SolverStatus::Paused)
        .value("Completed", kairos::SolverStatus::Completed)
        .value("Failed", kairos::SolverStatus::Failed)
        .value("Cancelled", kairos::SolverStatus::Cancelled)
        .export_values();

    // Bind SolverConfig struct
    py::class_<kairos::SolverConfig>(m, "SolverConfig")
        .def(py::init<>())
        .def_readwrite("population_size", &kairos::SolverConfig::population_size)
        .def_readwrite("max_generations", &kairos::SolverConfig::max_generations)
        .def_readwrite("initial_temperature", &kairos::SolverConfig::initial_temperature)
        .def_readwrite("cooling_rate", &kairos::SolverConfig::cooling_rate)
        .def_readwrite("soft_weights", &kairos::SolverConfig::soft_weights);

    // Bind SolverProgress struct
    py::class_<kairos::SolverProgress>(m, "SolverProgress")
        .def_readonly("current_generation", &kairos::SolverProgress::current_generation)
        .def_readonly("max_generations", &kairos::SolverProgress::max_generations)
        .def_readonly("best_energy", &kairos::SolverProgress::best_energy)
        .def_readonly("current_temperature", &kairos::SolverProgress::current_temperature)
        .def_readonly("status", &kairos::SolverProgress::status);

    // Bind main Solver class
    py::class_<kairos::Solver>(m, "Solver")
        .def(py::init<const kairos::SolverConfig&>())
        .def("start", &kairos::Solver::start)
        .def("pause", &kairos::Solver::pause)
        .def("resume", &kairos::Solver::resume)
        .def("cancel", &kairos::Solver::cancel)
        .def("get_progress", &kairos::Solver::get_progress);
}
````
