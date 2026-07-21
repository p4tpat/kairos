# C++ Engine Function Specifications & Developer Guide

This document defines the formal C++ function specifications and developer guidelines for the **Kairos Algorithmic Core** (`kairos` namespace).

These specifications align the mathematical thesis models with the actual C++ implementation codebase (`data-model.hpp/cpp`, `exceptions.hpp`, `solver-io.hpp/cpp`, `solver.hpp/cpp`, and `thread-pool.hpp`), utilizing strongly-typed identifiers, zero-heap memory management, and thread-safe parallel abstractions.

---

## 1. Architectural Principles for the C++ Core

To maintain bare-metal execution speed, thread safety, and prevent Python runtime crashes across the `pybind11` FFI boundary, all C++ code in the core must strictly adhere to the following memory and typing rules:

### 1.1 Read-Only Inputs vs. Mutable In-Place Parameters

1. **Read-Only Inputs (`const Type&`):** Large collections, domain lookup tables, and candidate parent chromosomes are passed by **const reference**. Functions must only read from these instances without copying memory.
2. **Mutable Parameters (`Type&`):** Pre-allocated structures, active chromosome states, and output vectors are passed by **mutable reference**. Functions mutate these objects directly in-place to avoid heap allocations.
3. **Direct Return Values (`bool`, `double`, `enum`):** Lightweight scalar values, evaluation metrics, and logical predicate checks are returned directly by value.

### 1.2 Type Safety via Zero-Overhead Strong Identifiers

Raw integers (e.g., raw `uint32_t`) are forbidden for entity identification to prevent accidental domain scalar mixing (e.g., passing a `RoomId` as a `TimeslotId`). All domain entities utilize the `StrongId<Tag>` template wrapper.

### 1.3 Memory & Thread Safety Rules

- **No Raw Pointers or Heap Allocations:** Never use `new`/`delete` or raw pointers (`*`). Standard stack objects, `std::vector`, and reference semantics (`&`) are used exclusively.
- **No GIL Access inside C++ Heavy Loops:** All algorithmic loops execute outside the Python Global Interpreter Lock (GIL).
- **Deterministic Thread-Local Randomness:** Parallel operations must never share global random engines. Each worker thread uses an isolated `std::mt19937` instance seeded deterministically.

---

## 2. Domain Data Models (`kairos` Namespace)

The C++ core types are encapsulated within the `kairos` namespace and map directly to database entities and mathematical scheduling variables.

```cpp
namespace kairos {

// 2.1 Strong Id Template Wrapper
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

// 2.2 Class Event (Demand Unit p_i)
struct ClassEvent {
    EventId id;             // Unique demand identifier i
    CohortId cohort_id;     // Student cohort/section (e.g., BSCS-3A)
    SubjectId subject_id;   // Course subject identifier
    ModalityId modality_id; // Teaching modality (e.g., Lecture vs Lab)
    uint32_t duration_slots{1}; // Duration in discrete timeslots
};

// 2.3 State Coordinate (Tuple x_i = <t_i, r_i, f_i>)
struct StateCoord {
    TimeslotId timeslot;    // Discrete weekly timeslot index
    RoomId room;            // Classroom or laboratory space
    InstructorId instructor;// Assigned faculty member

    bool operator==(const StateCoord& other) const = default;
};

// 2.4 Assignment / Gene (Scheduled Unit a_i = <p_i, x_i>)
struct Assignment {
    ClassEvent event;          // Scheduled demand unit
    StateCoord state;          // Location & resource assignment
    double hard_penalty{0.0};  // Structural collision score h(a_i, w)
    double soft_penalty{0.0};  // Preference violation score s(a_i, w)
    double gene_penalty{0.0};  // Aggregated gene score in range [0.0, 2.0]
};

// 2.5 Timetable / Chromosome (Full Mapping w: P -> X)
struct Timetable {
    std::vector<Assignment> assignments; // Complete set of scheduled events
    double energy{0.0};                  // Unified energy U(w, g)
    double adjusted_energy{0.0};         // Energy after niche sharing
    double hard_total{0.0};              // Sum of hard constraint violations H(w)
    double soft_total{0.0};              // Sum of soft constraint violations S(w)
    uint64_t zobrist_hash{0};            // Structural hash digest for clone detection
    std::vector<std::vector<size_t>> slot_assignments; // Fast spatial layout index cache
};

// 2.6 Entity Preference Model
struct SchedulePreferences {
    uint32_t entity_id;
    std::string entity_type; // "instructor" or "cohort"

    // Day preference map: Day Index (0-4) -> Desirability Rating (0-10)
    std::unordered_map<uint32_t, uint32_t> day_preferences;

    // Slot preference map: Slot Index (0-2) -> Desirability Rating (0-10)
    std::unordered_map<uint32_t, uint32_t> slot_preferences;

    uint32_t gap_minimization_desire{0}; // Desirability score (0-10)

    double day_weight{0.0};
    double slot_weight{0.0};
    double gap_weight{0.0};
};

} // namespace kairos
```

---

## 3. Exception Boundaries & Input Validation

The core validates incoming data and manages operational errors using strong, hierarchical exception types defined in `exceptions.hpp`.

```
                ┌──────────────────────────┐
                │    std::runtime_error    │
                └────────────┬─────────────┘
                             │
            ┌────────────────┴────────────────┐
            ▼                                 ▼
┌───────────────────────┐         ┌───────────────────────┐
│ InvalidSolverInputError│         │      SolverError      │
└───────────┬───────────┘         └───────────┬───────────┘
            │                                 │
            ├─► EmptyEventsError              ├─► SolvabilityConflictError
            ├─► PreferenceDayOutOfBoundsError ├─► SolverRunningError
            └─► MissingSubjectModalityError   └─► SolverUninitializedError
```

### 3.1 Input Validation Contracts (`solver-io.hpp`)

Before algorithm execution, `SolverInput::validate()` enforces data invariants:

- **Non-Empty Demands:** Throws `EmptyEventsError` if `events` array is empty.
- **Referential Integrity:** Verifies that all `SubjectId`s and `ModalityId`s referenced inside `ClassEvent` instances exist in domain definitions.
- **Range Checks:** Ensures preference days ($0 \le \text{day} \le 4$), slots ($0 \le \text{slot} \le 2$), and scores ($0 \le \text{score} \le 10$) remain strictly within valid bounds.

---

## 4. Core Algorithmic Function Specifications

### 4.1 Phase 1: Constraint Programming & Domain Filtering

These functions prune the assignment search space down to a valid, collision-free global domain vector $D_{\text{global}}(p_i)$ for each class event.

---

#### 4.1.1 `is_instructor_qualified`

- **Mathematical Concept:** Enforces structural qualification invariant $F_S(f, s) = 1$.
- **C++ Signature:**
  ```cpp
  bool is_instructor_qualified(
      const ClassEvent& event,
      const InstructorId faculty_id,
      const std::unordered_map<InstructorId, std::unordered_set<SubjectId>>& qualification_map
  );
  ```
- **Inputs:**
  - `event`: Target class event demand.
  - `faculty_id`: Identifier of the candidate instructor.
  - `qualification_map`: Precomputed lookup mapping instructor IDs to qualified subject ID sets.
- **Returns:** `true` if instructor is qualified; `false` otherwise.
- **Logic:**
  1. Look up `faculty_id` in `qualification_map`.
  2. If found, call `.contains(event.subject_id)` on the qualified subject set.
  3. Return result of lookup.

---

#### 4.1.2 `is_room_type_compatible`

- **Mathematical Concept:** Enforces Spatial Capability invariant $K_R(r) = K_S(s)$.
- **C++ Signature:**
  ```cpp
  bool is_room_type_compatible(
      const ModalityId subject_modality,
      const ModalityId room_modality
  );
  ```
- **Inputs:**
  - `subject_modality`: Required room/teaching modality ID for the subject.
  - `room_modality`: Capability modality ID of the target classroom.
- **Returns:** `true` if modalities match; `false` otherwise.
- **Logic:**
  1. Return `subject_modality == room_modality`.

---

#### 4.1.3 `has_intrinsic_collision`

- **Mathematical Concept:** Detects unary, single-assignment hard collisions against static unavailability windows.
- **C++ Signature:**
  ```cpp
  bool has_intrinsic_collision(
      const StateCoord& state,
      const std::unordered_map<InstructorId, std::unordered_set<TimeslotId>>& faculty_blocked_slots,
      const std::unordered_map<RoomId, std::unordered_set<TimeslotId>>& room_blocked_slots
  );
  ```
- **Inputs:**
  - `state`: Target assignment coordinate tuple $\langle t_i, r_i, f_i \rangle$.
  - `faculty_blocked_slots`: Lookup map of instructor unavailable timeslots.
  - `room_blocked_slots`: Lookup map of room blocked timeslots.
- **Returns:** `true` if the state violates static availability; `false` if clear.
- **Logic:**
  1. If `faculty_blocked_slots.at(state.instructor)` contains `state.timeslot`, return `true`.
  2. If `room_blocked_slots.at(state.room)` contains `state.timeslot`, return `true`.
  3. Return `false`.

---

#### 4.1.4 `filter_viable_domain`

- **Mathematical Concept:** Constructs global viable state domain $D_{\text{global}}(p_i)$ for event $p_i$.
- **C++ Signature:**
  ```cpp
  void filter_viable_domain(
      const ClassEvent& event,
      const std::vector<StateCoord>& all_coordinates,
      const std::unordered_map<InstructorId, std::unordered_set<SubjectId>>& qualification_map,
      const std::unordered_map<SubjectId, ModalityId>& subject_modalities,
      const std::unordered_map<RoomId, ModalityId>& room_modalities,
      const std::unordered_map<InstructorId, std::unordered_set<TimeslotId>>& faculty_blocked_slots,
      const std::unordered_map<RoomId, std::unordered_set<TimeslotId>>& room_blocked_slots,
      std::vector<StateCoord>& viable_domain_output
  );
  ```
- **Inputs:**
  - `event`: Target class event demand.
  - `all_coordinates`: Full Cartesian domain space vector containing all candidate state coordinates.
  - `qualification_map`: Precomputed lookup mapping instructor IDs to qualified subject ID sets.
  - `subject_modalities`: Lookup mapping subject IDs to required room/teaching modality IDs.
  - `room_modalities`: Lookup mapping room IDs to room capability modality IDs.
  - `faculty_blocked_slots`: Lookup mapping instructor IDs to unavailable timeslot ID sets.
  - `room_blocked_slots`: Lookup mapping room IDs to blocked timeslot ID sets.
  - `viable_domain_output`: **Mutable vector reference** where valid state coordinates are appended.
- **Returns:** `void` (modifies `viable_domain_output` in-place).
- **Logic:**
  1. Call `viable_domain_output.clear()`.
  2. Iterate through every `StateCoord coord` in `all_coordinates`:
     - Check qualification: `is_instructor_qualified(event, coord.instructor, qualification_map)`
     - Check modality: `is_room_type_compatible(subject_modalities.at(event.subject_id), room_modalities.at(coord.room))`
     - Check static availability: `!has_intrinsic_collision(coord, faculty_blocked_slots, room_blocked_slots)`
  3. If all criteria evaluate to `true`, append `coord` into `viable_domain_output`.
  4. If `viable_domain_output` is empty after checking, throw `SolvabilityConflictError`.

---

### 4.2 Phase 2: Evolutionary Population Search (GA)

These functions evaluate candidate schedules, score violations, compute unified energies, and apply targeted operations.

---

#### 4.2.1 `check_overlap_collision`

- **Mathematical Concept:** Enforces pairwise resource overlap constraint $P_{\text{col}}(a_i, a_j)$.
- **C++ Signature:**
  ```cpp
  bool check_overlap_collision(const Assignment& gene_a, const Assignment& gene_b);
  ```
- **Inputs:**
  - `gene_a`: First scheduled assignment within a timetable.
  - `gene_b`: Second scheduled assignment within a timetable.
- **Returns:** `true` if a hard resource collision exists; `false` otherwise.
- **Logic:**
  1. If `gene_a.event.id == gene_b.event.id`, return `false` (same event).
  2. If `gene_a.state.timeslot != gene_b.state.timeslot`, return `false` (no temporal overlap).
  3. Check resource overlap:
     - Same room: `gene_a.state.room == gene_b.state.room`
     - Same instructor: `gene_a.state.instructor == gene_b.state.instructor`
     - Same student cohort: `gene_a.event.cohort_id == gene_b.event.cohort_id`
  4. If any resource condition is met, return `true`; else return `false`.

---

#### 4.2.2 `calculate_hard_penalties_in_place`

- **Mathematical Concept:** Evaluates total hard collisions $H(\omega)$ and updates per-gene collision scores $h(a_i, \omega)$.
- **C++ Signature:**
  ```cpp
  void calculate_hard_penalties_in_place(Timetable& timetable);
  ```
- **Inputs:**
  - `timetable`: **Mutable reference** to target chromosome.
- **Returns:** `void` (updates `assignments` and `hard_total` directly).
- **Logic:**
  1. Reset `timetable.hard_total = 0.0`.
  2. Utilizing `timetable.slot_assignments` layout cache, iterate over assignments sharing timeslots.
  3. For each overlapping pair $(a_i, a_j)$, if `check_overlap_collision(a_i, a_j)` is `true`, increment $h(a_i, \omega)$ and $h(a_j, \omega)$.
  4. Sum total hard violations into `timetable.hard_total`.

---

#### 4.2.3 `calculate_soft_preference_penalty`

- **Mathematical Concept:** Evaluates weighted preference violation score $s(a_i, \omega)$.
- **C++ Signature:**
  ```cpp
  double calculate_soft_preference_penalty(
      const Assignment& gene,
      const SchedulePreferences& preferences
  );
  ```
- **Inputs:**
  - `gene`: Active assignment being evaluated.
  - `preferences`: Entity preference mapping.
- **Returns:** Scalar penalty score ($\ge 0.0$).
- **Logic:**
  1. Convert `gene.state.timeslot.value` to day index ($t / 3$) and slot index ($t \pmod 3$).
  2. Extract desirability ratings $R_{\text{day}}$ and $R_{\text{slot}}$ (defaulting to 10 if unassigned).
  3. Compute unit penalties: $P_{\text{day}} = 10.0 - R_{\text{day}}$, $P_{\text{slot}} = 10.0 - R_{\text{slot}}$.
  4. Return $(P_{\text{day}} \cdot w_{\text{day}}) + (P_{\text{slot}} \cdot w_{\text{slot}})$.

---

#### 4.2.4 `calculate_section_gaps_penalty`

- **Mathematical Concept:** Measures student cohort idle gap frequencies across daily schedules.
- **C++ Signature:**
  ```cpp
  double calculate_section_gaps_penalty(
      const CohortId cohort_id,
      const Timetable& timetable
  );
  ```
- **Inputs:**
  - `cohort_id`: Target student section identifier.
  - `timetable`: Active candidate timetable.
- **Returns:** Scalar gap penalty value.
- **Logic:**
  1. Construct daily boolean grid `bool active_slots[5][3] = {false}`.
  2. Populate grid from `timetable.assignments` matching `cohort_id`.
  3. For each day ($0..4$), if slot 0 is active and slot 2 is active, but slot 1 is idle, increment gap counter by $1.0$.
  4. Return accumulated gap score.

---

#### 4.2.5 `calculate_unified_energy`

- **Mathematical Concept:** Computes overall system energy $U(\omega, g) = \lambda(g) \cdot H(\omega) + \sum k_n \cdot S_n(\omega)$.
- **C++ Signature:**
  ```cpp
  void calculate_unified_energy(
      Timetable& timetable,
      const double lambda_coefficient,
      const std::unordered_map<InstructorId, SchedulePreferences>& faculty_preferences,
      const std::unordered_map<CohortId, SchedulePreferences>& cohort_preferences
  );
  ```
- **Inputs:**
  - `timetable`: **Mutable reference** to candidate schedule.
  - `lambda_coefficient`: Escalating penalty scale factor $\lambda(g)$.
  - `faculty_preferences`: Lookup map of instructor preference rules.
  - `cohort_preferences`: Lookup map of cohort preference rules.
- **Returns:** `void` (updates `energy`, `soft_total`, `hard_total`, and gene score fields).
- **Logic:**
  1. Call `calculate_hard_penalties_in_place(timetable)`.
  2. Reset `timetable.soft_total = 0.0`.
  3. For each assignment in `timetable.assignments`, calculate instructor and cohort preference penalties and update `gene_penalty`.
  4. Compute total cohort gap penalties across unique cohort IDs and add to `soft_total`.
  5. Compute unified energy: `timetable.energy = (lambda_coefficient * timetable.hard_total) + timetable.soft_total`.

---

#### 4.2.6 `mutate_problematic_gene`

- **Mathematical Concept:** Targeted mutation operating on genes with highest penalty contributions.
- **C++ Signature:**
  ```cpp
  void mutate_problematic_gene(
      Timetable& timetable,
      const std::unordered_map<EventId, std::vector<StateCoord>>& global_viable_domains,
      const double mutation_threshold,
      std::mt19937& rng
  );
  ```
- **Inputs:**
  - `timetable`: **Mutable reference** to schedule chromosome.
  - `global_viable_domains`: Lookup mapping event IDs to valid $D_{\text{global}}(p_i)$ state arrays.
  - `mutation_threshold`: Minimum violation score threshold $\tau_{\mu}$ to trigger mutation.
  - `rng`: Thread-local random number generator reference.
- **Returns:** `void` (mutates gene assignment state in-place).
- **Logic:**
  1. Identify gene $a_{\text{worst}}$ inside `timetable.assignments` with maximum `gene_penalty`.
  2. If $a_{\text{worst}}.\text{gene\_penalty} < \text{mutation\_threshold}$, return immediately without editing.
  3. Retrieve domain list $D_{\text{global}}(a_{\text{worst}}.\text{event.id})$.
  4. Select a random coordinate from the list using `rng` and assign it to $a_{\text{worst}}.\text{state}$.

---

#### 4.2.7 `repair_conflicts`

- **Mathematical Concept:** Context-aware local repair pass scanning colliding assignments and moving them to alternative clear domains.
- **C++ Signature:**
  ```cpp
  size_t repair_conflicts(
      Timetable& timetable,
      const std::unordered_map<EventId, std::vector<StateCoord>>& global_viable_domains,
      std::mt19937& rng
  );
  ```
- **Inputs:**
  - `timetable`: **Mutable reference** to candidate timetable.
  - `global_viable_domains`: Lookup mapping event IDs to valid $D_{\text{global}}(p_i)$ state arrays.
  - `rng`: Thread-local random number generator reference.
- **Returns:** Count of resolved hard conflicts (`size_t`).
- **Logic:**
  1. Scan `timetable.assignments` for items where `hard_penalty > 0.0`.
  2. For each colliding gene, sample candidate coordinates from its viable domain.
  3. Perform trial replacement; if candidate coordinate reduces hard collisions without adding new conflicts, keep change.
  4. Return total count of successfully repaired genes.

---

### 4.3 Phase 3: Simulated Annealing Micro-Refinements

---

#### 4.3.1 `metropolis_acceptance`

- **Mathematical Concept:** Stochastic acceptance threshold $P_{\text{acc}} = e^{-\Delta U / T}$.
- **C++ Signature:**
  ```cpp
  bool metropolis_acceptance(
      const double energy_current,
      const double energy_proposed,
      const double temperature,
      std::mt19937& rng
  );
  ```
- **Inputs:**
  - `energy_current`: Base energy $U(\omega)$.
  - `energy_proposed`: Trial energy $U(\omega')$.
  - `temperature`: Active system temperature $T$.
  - `rng`: Thread-local random generator reference.
- **Returns:** `true` if proposed state transition is accepted; `false` otherwise.
- **Logic:**
  1. Compute $\Delta U = \text{energy\_proposed} - \text{energy\_current}$.
  2. If $\Delta U < 0.0$, return `true` (greedy acceptance).
  3. Compute probability $P = \exp(-\Delta U / T)$.
  4. Generate random double $r \in [0.0, 1.0)$ using `rng`.
  5. Return $r < P$.

---

#### 4.3.2 `cool_temperature`

- **Mathematical Concept:** Geometric annealing schedule $T(g) = T_0 \cdot \gamma^g$.
- **C++ Signature:**
  ```cpp
  double cool_temperature(const double current_temp, const double cooling_rate);
  ```
- **Inputs:**
  - `current_temp`: Current generation temperature $T$.
  - `cooling_rate`: Decay rate factor $\gamma \in (0.0, 1.0)$.
- **Returns:** Updated temperature scalar.
- **Logic:**
  1. Return `current_temp * cooling_rate`.

---

### 4.4 Phase 4: Async Solver Controller & Parallel Execution Engine

#### 4.4.1 Stateful `Solver` Lifecycle Interface (`solver.hpp`)

The `Solver` class manages solver state transitions, async background execution, and telemetry tracking.

```cpp
namespace kairos {

enum class SolverStatus { Uninitialized, Ready, Running, Paused, Completed, Failed, Cancelled };

struct SolverProgress {
    uint32_t current_generation{0};
    uint32_t max_generations{0};
    double best_energy{0.0};
    double current_temperature{0.0};
    double hard_violations{0.0};
    double soft_violations{0.0};
    SolverStatus status{SolverStatus::Uninitialized};
};

class Solver {
public:
    Solver();
    ~Solver();

    void init(const SolverInput& input, const SolverConfig& config);
    void start();
    void pause();
    void cancel();

    SolverProgress get_progress() const;
    SolverOutput get_output() const;

private:
    void run_loop(); // Asynchronous thread loop executing GA + SA
};

} // namespace kairos
```

---

#### 4.4.2 Work-Stealing Parallel Loop Engine (`thread-pool.hpp`)

The native work-stealing pool uses Rayon-style dynamic range chunking to evaluate populations without lock contention:

```cpp
namespace kairos {

class ThreadPool {
public:
    explicit ThreadPool(size_t num_threads = std::thread::hardware_concurrency());
    ~ThreadPool();

    // Parallel range-based iteration loop
    template <typename IndexType, typename Function>
    void parallel_for(IndexType start, IndexType end, Function&& func);

    size_t get_worker_count() const;
};

} // namespace kairos
```

---

## 5. Developer C++ Primer & Safety Rules

> [!CAUTION]
> **Memory & Safety Guardrails:**
> Native code compiled through `pybind11` shares memory with the Python interpreter. A segmentation fault or out-of-bounds access inside C++ **will terminate the web server process immediately without throwing a Python exception**.

### 5.1 Map Lookups inside `const` Functions

Never use `operator[]` on a `const std::unordered_map`. `map[key]` attempts to insert a default-constructed value if the key does not exist, which causes a compilation failure on `const` structures. Use `.at(key)` or `.find(key)`:

```cpp
// INCORRECT: Will fail compilation or mutate const map
const auto& pref = preferences[faculty_id];

// CORRECT: Safe read-only access
if (preferences.contains(faculty_id)) {
    const auto& pref = preferences.at(faculty_id);
    // Process preference
}
```

### 5.2 Safe Vector Indexing

Never call `.front()`, `.back()`, or `vector[0]` without checking `.empty()` first:

```cpp
// INCORRECT: Triggers segmentation fault if empty
StateCoord target = viable_domain[0];

// CORRECT: Bounds guard
if (!viable_domain.empty()) {
    StateCoord target = viable_domain.front();
} else {
    throw SolvabilityConflictError("Empty domain vector encountered.");
}
```

### 5.3 Deterministic Thread-Local RNG Pattern

Never share a single `std::mt19937` generator across threads without expensive mutex locks. Instead, pass thread-local generators:

```cpp
// Thread-safe pattern for parallel generation loops
void process_parallel_mutations(std::vector<Timetable>& population, ThreadPool& pool) {
    pool.parallel_for(size_t(0), population.size(), [&](size_t i) {
        // Create thread-local RNG instance
        thread_local std::mt19937 thread_rng(std::random_device{}() + static_cast<uint32_t>(i));

        // Safely mutate individual chromosome
        mutate_problematic_gene(population[i], global_domains, 0.5, thread_rng);
    });
}
```
