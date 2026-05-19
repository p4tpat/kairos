# C++ Engine Function Specifications & Developer Guide

This document defines the formal C++ function specifications for the **AI-Optimized Class Scheduling System's Algorithmic Core**. 

These specifications utilize a **Flexible Functional Approach** tailored specifically for rapid development by a teammate who is new to C++ and programming logic, while ensuring seamless compilation into a persistent, high-performance thread-pool integrated with Python FFI (`pybind11`).

---

## 1. Architectural Principles for the C++ Core

To build a bare-metal fast, concurrent, and crash-proof algorithm, the C++ code must strictly adhere to the following principles:

### 1.1 Read-Only Inputs vs. Mutable In-Place Parameters
We divide C++ parameters into three clear categories to prevent memory duplication and eliminate pointer manipulation:
1. **Read-Only Inputs (`const Type&`):** Large objects (vectors, chromosomes, lookup tables) are passed by **const reference**. Your teammate must only read from these variables. This eliminates copying overhead.
2. **Mutable Parameters (`Type&`):** Pre-allocated structures, active states, or parent entities are passed by **mutable reference**. Your teammate can edit these structures directly without allocating memory.
3. **Direct Return Values (`bool`, `double`, `struct`):** Simple mathematical transformations, logical checks (predicates), and evaluation functions should directly return their results. This keeps the code natural and intuitive to write.

### 1.2 Zero Heap Allocation Rules
* **No `new` or `delete`:** Your teammate should never allocate raw memory on the heap.
* **No Pointers (`*` or `std::shared_ptr`):** Use standard objects and references (`&`) exclusively.
* **Pre-allocated Outputs:** For operations producing large collections (e.g., domain precomputation), the caller pre-allocates the vector capacity and passes it as a reference parameter. Your teammate simply populates the existing slots.

---

## 2. Mathematical-to-C++ Domain Mapping

The following C++ structures represent the "Ubiquitous Language" of the system and correspond directly to the database models and formal mathematical thesis concepts.

```cpp
#include <string>
#include <vector>
#include <unordered_set>
#include <unordered_map>

// 2.1 Class Event (p_i in mathematical model)
struct ClassEvent {
    uint32_t event_id;    // Unique index i of the event demand
    uint32_t section_id;  // Unique cohort identifier (e.g., BSCS-3A)
    uint32_t subject_id;  // Academic course code (e.g., CS101)
};

// 2.2 State Coordinate (x_i = <t_i, r_i, f_i> in mathematical model)
struct StateCoordinate {
    uint32_t timeslot_id; // t_i (discrete weekly slot index, 0 to T_N-1)
    uint32_t room_id;     // r_i (classroom/laboratory identifier)
    uint32_t faculty_id;  // f_i (assigned instructor identifier)

    // Overload comparison operator for set matching
    bool operator==(const StateCoordinate& other) const {
        return timeslot_id == other.timeslot_id &&
               room_id == other.room_id &&
               faculty_id == other.faculty_id;
    }
};

// 2.3 Gene (a_i = <p_i, x_i> in mathematical model)
struct Gene {
    ClassEvent event;          // The demand unit
    StateCoordinate state;     // Assigned time, room, and faculty
    double hard_penalty = 0.0; // Individual collision score h(a_i, w)
    double soft_penalty = 0.0; // Individual preference score s(a_i, w)
    double gene_penalty = 0.0; // Aggregated score in range [0.0, 2.0]
};

// 2.4 Chromosome (Timetable w: P -> X in mathematical model)
struct Chromosome {
    std::vector<Gene> genes;        // Size matches total class events |P|
    double energy = 0.0;            // Unified system energy U(w, g)
    double adjusted_energy = 0.0;   // Energy after niche sharing calculations
    double hard_total = 0.0;        // Sum of all hard violations H(w)
    double soft_total = 0.0;        // Sum of all soft violations S(w)
    uint64_t zobrist_hash = 0;      // Unique digest for structural clone detection
};

// 2.5 Schedule Preferences (Entity-level preferences)
struct SchedulePreferences {
    uint32_t entity_id;
    std::string entity_type; // "faculty" or "student"
    
    // Day rating mapping: day_index (0-4) -> weight rating (0-10)
    std::unordered_map<uint32_t, uint32_t> day_preferences;
    
    // Slot rating mapping: slot_index (0-2) -> weight rating (0-10)
    std::unordered_map<uint32_t, uint32_t> slot_preferences;
    
    uint32_t gap_minimization_desire; // Rating (0-10)
    
    // Coefficients for soft calculations
    double day_weight = 0.0;
    double slot_weight = 0.0;
    double gap_weight = 0.0;
};
```

---

## 3. Core Function Specifications

### 3.1 Phase 1: Constraint-Based Domain Reduction

These functions implement **Phase 1 (Constraint Programming)**. They filter out impossible configurations so that Phase 2 and 3 operate within a safe, valid subset of state combinations.

---

#### 3.1.1 `is_instructor_qualified`
* **Mathematical Concept:** Enforces the structural qualification invariant ($F_S(f, s) = 1$).
* **C++ Signature:**
  ```cpp
  bool is_instructor_qualified(
      const ClassEvent& event, 
      const uint32_t faculty_id,
      const std::unordered_map<uint32_t, std::unordered_set<uint32_t>>& qualification_map
  );
  ```
* **Inputs:**
  * `event`: The active `ClassEvent` containing the `subject_id`.
  * `faculty_id`: The ID of the instructor being checked.
  * `qualification_map`: A precomputed lookup table mapping a `faculty_id` to a set of qualified `subject_id`s.
* **Returns:** `true` if the instructor is qualified to teach the subject; `false` otherwise.
* **Beginner Logic Guide:**
  1. Retrieve the list of qualified subjects for `faculty_id` from the `qualification_map`.
  2. Search for the `event.subject_id` within that list.
  3. If it exists, return `true`. Else, return `false`.

---

#### 3.1.2 `is_room_type_compatible`
* **Mathematical Concept:** Enforces the Spatial Capability invariant ($K_R(r) = K_S(s)$).
* **C++ Signature:**
  ```cpp
  bool is_room_type_compatible(
      const uint32_t subject_category_id,
      const uint32_t room_category_id
  );
  ```
* **Inputs:**
  * `subject_category_id`: The type category of the subject (e.g., Lecture = 1, Computer Lab = 2).
  * `room_category_id`: The type category of the classroom space.
* **Returns:** `true` if the categories match exactly; `false` otherwise.
* **Beginner Logic Guide:**
  1. Return the result of the logical comparison: `subject_category_id == room_category_id`.

---

#### 3.1.3 `has_intrinsic_collision`
* **Mathematical Concept:** Checks single-assignment hard collisions. A single assignment is invalid if it assigns a teacher to a timeslot they are unavailable for, or a room to a timeslot it is blocked for.
* **C++ Signature:**
  ```cpp
  bool has_intrinsic_collision(
      const StateCoordinate& state,
      const std::unordered_map<uint32_t, std::unordered_set<uint32_t>>& faculty_blocked_slots,
      const std::unordered_map<uint32_t, std::unordered_set<uint32_t>>& room_blocked_slots
  );
  ```
* **Inputs:**
  * `state`: The time, room, and teacher assignment being checked.
  * `faculty_blocked_slots`: Precomputed table mapping `faculty_id` to a set of unavailable timeslot IDs.
  * `room_blocked_slots`: Precomputed table mapping `room_id` to a set of unavailable timeslot IDs.
* **Returns:** `true` if there is a collision (invalid assignment); `false` if the slot is clear.
* **Beginner Logic Guide:**
  1. Check if the `state.timeslot_id` is present in the blocked slots for `state.faculty_id`. If yes, return `true`.
  2. Check if the `state.timeslot_id` is present in the blocked slots for `state.room_id`. If yes, return `true`.
  3. Otherwise, return `false`.

---

#### 3.1.4 `filter_viable_domain`
* **Mathematical Concept:** Computes the Global Viable Domain $D_{global}(p_i)$ for a class event.
* **C++ Signature:**
  ```cpp
  void filter_viable_domain(
      const ClassEvent& event,
      const std::vector<StateCoordinate>& all_possible_coordinates,
      const std::unordered_map<uint32_t, std::unordered_set<uint32_t>>& qualification_map,
      const std::unordered_map<uint32_t, uint32_t>& subject_categories,
      const std::unordered_map<uint32_t, uint32_t>& room_categories,
      const std::unordered_map<uint32_t, std::unordered_set<uint32_t>>& faculty_blocked_slots,
      const std::unordered_map<uint32_t, std::unordered_set<uint32_t>>& room_blocked_slots,
      std::vector<StateCoordinate>& viable_domain_output
  );
  ```
* **Inputs:**
  * `event`: The target class event.
  * `all_possible_coordinates`: Complete raw array of all rooms, slots, and instructors combined.
  * `qualification_map`, `subject_categories`, `room_categories`, `faculty_blocked_slots`, `room_blocked_slots`: Setup references.
  * `viable_domain_output`: **Mutable output reference** where valid states are appended.
* **Returns:** `void` (modifies `viable_domain_output` in-place).
* **Beginner Logic Guide:**
  1. Clear the `viable_domain_output` using `.clear()`.
  2. Loop through every `StateCoordinate` inside the `all_possible_coordinates` vector.
  3. For each coordinate, run your helper functions:
     * Check if instructor is qualified: `is_instructor_qualified(event, coordinate.faculty_id, qualification_map)`
     * Check if room is compatible: `is_room_type_compatible(subject_categories.at(event.subject_id), room_categories.at(coordinate.room_id))`
     * Check if timeslot is available: `!has_intrinsic_collision(coordinate, faculty_blocked_slots, room_blocked_slots)`
  4. If **all three conditions** are true, add the coordinate to `viable_domain_output` using `.push_back()`.

---

### 3.2 Phase 2: Evolutionary Population Search (GA)

These functions evaluate active, complete timetables, computing penalties and energy values to drive selection and targeted mutation.

---

#### 3.2.1 `check_overlap_collision`
* **Mathematical Concept:** Enforces structural overlap constraints ($P_{col}(a_i, a_j)$). Two distinct assignments cannot share the same timeslot if they require the same room, faculty, or cohort.
* **C++ Signature:**
  ```cpp
  bool check_overlap_collision(const Gene& gene_a, const Gene& gene_b);
  ```
* **Inputs:**
  * `gene_a`, `gene_b`: The two scheduled assignments being compared.
* **Returns:** `true` if there is a collision; `false` if they are structurally non-overlapping.
* **Beginner Logic Guide:**
  1. If `gene_a.event.event_id == gene_b.event.event_id`, return `false` (cannot collide with itself).
  2. If they do not share the same timeslot (`gene_a.state.timeslot_id != gene_b.state.timeslot_id`), return `false` (no collision possible).
  3. If they share the same timeslot, check for resource clashes:
     * Same Room: `gene_a.state.room_id == gene_b.state.room_id`
     * Same Instructor: `gene_a.state.faculty_id == gene_b.state.faculty_id`
     * Same Student Cohort: `gene_a.event.section_id == gene_b.event.section_id`
  4. If any of those resource clashes are true, return `true` (overlap detected). Otherwise, return `false`.

---

#### 3.2.2 `calculate_hard_penalties_in_place`
* **Mathematical Concept:** Computes individual hard penalties $h(a_i, \omega)$ and updates the genes and chromosome.
* **C++ Signature:**
  ```cpp
  void calculate_hard_penalties_in_place(Chromosome& timetable);
  ```
* **Inputs:**
  * `timetable`: **Mutable reference** to the entire candidate chromosome.
* **Returns:** `void` (modifies genes and updates `timetable.hard_total` directly).
* **Beginner Logic Guide:**
  1. Set `timetable.hard_total` to `0.0`.
  2. For every `Gene& gene_i` in `timetable.genes`:
     * Reset its `gene_i.hard_penalty = 0.0`.
     * Loop through every other `const Gene& gene_j` in `timetable.genes`:
       * If `check_overlap_collision(gene_i, gene_j)` is true, increment `gene_i.hard_penalty` by `1.0`.
     * Add `gene_i.hard_penalty` to the running `timetable.hard_total`.
  3. The final `timetable.hard_total` represents the sum of all structural collisions in the timetable.

---

#### 3.2.3 `calculate_soft_preference_penalty`
* **Mathematical Concept:** Computes the aggregated soft constraint penalty $s(a_i, \omega)$ based on user preferences.
* **C++ Signature:**
  ```cpp
  double calculate_soft_preference_penalty(
      const Gene& gene,
      const SchedulePreferences& preferences
  );
  ```
* **Inputs:**
  * `gene`: The scheduled assignment.
  * `preferences`: The specific preferences submitted by the corresponding student section or instructor.
* **Returns:** A `double` value in range `[0.0, 10.0]` representing the penalty.
* **Beginner Logic Guide:**
  1. Identify the day and intra-day slot index of this class assignment:
     * Day Index: `day = gene.state.timeslot_id / 3` (since there are exactly 3 slots per day).
     * Slot Index: `slot = gene.state.timeslot_id % 3`.
  2. Retrieve preference values (0-10) from the lookups:
     * Day Rating: Find `day` in `preferences.day_preferences` (default to `10` if not found).
     * Slot Rating: Find `slot` in `preferences.slot_preferences` (default to `10` if not found).
  3. Convert desirability ratings (10 is best, 0 is worst) to penalties:
     * Day Penalty: `day_penalty = 10.0 - day_rating`.
     * Slot Penalty: `slot_penalty = 10.0 - slot_rating`.
  4. Aggregate using weights:
     * `total = (day_penalty * preferences.day_weight) + (slot_penalty * preferences.slot_weight)`.
  5. Return `total`.

---

#### 3.2.4 `calculate_section_gaps_penalty`
* **Mathematical Concept:** Measures structural student gaps (idle slots between classes on the same day).
* **C++ Signature:**
  ```cpp
  double calculate_section_gaps_penalty(
      const uint32_t section_id,
      const Chromosome& timetable
  );
  ```
* **Inputs:**
  * `section_id`: The cohort we are evaluating.
  * `timetable`: The active chromosome mapping.
* **Returns:** The gap penalty score (higher value = more gaps).
* **Beginner Logic Guide:**
  1. Create an availability array representing the cohort's weekly grid: `bool active_slots[5][3] = {false}` (5 days, 3 slots per day).
  2. Loop through `timetable.genes` and find all genes where `gene.event.section_id == section_id`.
  3. For each match, set the grid coordinate to true:
     * `day = gene.state.timeslot_id / 3`
     * `slot = gene.state.timeslot_id % 3`
     * `active_slots[day][slot] = true`
  4. Loop through each of the 5 days to count "gaps" (e.g., if slots 0 and 2 are active, but slot 1 is idle, that counts as 1 gap):
     * For each day, if slot 0 is true and slot 2 is true, but slot 1 is false, add `1.0` to your gap counter.
  5. Return the total gap counter value.

---

#### 3.2.5 `calculate_unified_energy`
* **Mathematical Concept:** Computes the unified system energy $U(\omega, g) = \lambda(g) \cdot H(\omega) + \sum k_n \cdot S_n(\omega)$ and updates penalties inside the chromosome.
* **C++ Signature:**
  ```cpp
  void calculate_unified_energy(
      Chromosome& timetable,
      const double lambda_coefficient,
      const std::unordered_map<uint32_t, SchedulePreferences>& faculty_preferences,
      const std::unordered_map<uint32_t, SchedulePreferences>& section_preferences
  );
  ```
* **Inputs:**
  * `timetable`: **Mutable reference** to the chromosome.
  * `lambda_coefficient`: The penalty scale factor $\lambda(g)$ that escalates over generations.
  * `faculty_preferences`, `section_preferences`: Lookup registries.
* **Returns:** `void` (directly updates fields inside `timetable`).
* **Beginner Logic Guide:**
  1. Compute hard penalties: Call `calculate_hard_penalties_in_place(timetable)`.
  2. Reset soft totals: Set `timetable.soft_total = 0.0`.
  3. For every `Gene& gene` in `timetable.genes`:
     * Reset its soft score: `gene.soft_penalty = 0.0`.
     * If the gene's instructor exists in `faculty_preferences`, calculate and add their preference penalty to `gene.soft_penalty`.
     * Calculate cohort preference penalty and add it to `gene.soft_penalty`.
     * Update aggregated score: `gene.gene_penalty = (gene.hard_penalty > 0) ? (1.0 + (gene.hard_penalty / 10.0)) : (gene.soft_penalty / 10.0)`.
     * Add `gene.soft_penalty` to `timetable.soft_total`.
  4. Calculate section gaps: Identify unique `section_id`s in the timetable, compute gap penalties for each, and add them to `timetable.soft_total`.
  5. Compute unified energy:
     * `timetable.energy = (lambda_coefficient * timetable.hard_total) + timetable.soft_total`.

---

#### 3.2.6 `mutate_problematic_gene`
* **Mathematical Concept:** Targeted mutation. Surgical reassignment of the gene with the highest penalty.
* **C++ Signature:**
  ```cpp
  void mutate_problematic_gene(
      Chromosome& timetable,
      const std::unordered_map<uint32_t, std::vector<StateCoordinate>>& global_viable_domains,
      const double temperature,
      const double mutation_threshold
  );
  ```
* **Inputs:**
  * `timetable`: **Mutable reference** to the chromosome.
  * `global_viable_domains`: Lookup mapping `event_id` to its viable state set $D_{global}(p_i)$.
  * `temperature`: Current generation temperature $T(g)$.
  * `mutation_threshold`: Minimum boundary activation threshold $\tau_{\mu}$.
* **Returns:** `void` (mutates one gene inside `timetable`).
* **Beginner Logic Guide:**
  1. Find the gene inside `timetable.genes` that has the highest `gene_penalty`. Let's refer to this gene as the "worst offender" `gene_worst`.
  2. If the `gene_worst.gene_penalty` is less than `mutation_threshold`, exit immediately (the schedule is highly optimized, no mutation needed).
  3. Retrieve the viable state coordinate list for this event: `global_viable_domains.at(gene_worst.event.event_id)`.
  4. Choose a random index from that list.
  5. Reassign the worse gene's state to this new random coordinate: `gene_worst.state = selected_coordinate`.

---

### 3.3 Phase 3: Simulated Annealing Refinement

These functions refine individual solutions using micro-mutations, temperature cooling, and stochastic convergence checks.

---

#### 3.3.1 `metropolis_acceptance`
* **Mathematical Concept:** Probabilistic selection criterion: $P_{acc} = e^{-\Delta U / T}$.
* **C++ Signature:**
  ```cpp
  bool metropolis_acceptance(
      const double energy_current,
      const double energy_proposed,
      const double temperature
  );
  ```
* **Inputs:**
  * `energy_current`: Unified energy of the starting configuration $U(\omega)$.
  * `energy_proposed`: Unified energy of the proposed configuration $U(\omega')$.
  * `temperature`: Current system temperature $T$.
* **Returns:** `true` if the proposed transition is accepted; `false` otherwise.
* **Beginner Logic Guide:**
  1. Compute difference: `delta_energy = energy_proposed - energy_current`.
  2. If `delta_energy < 0.0`, return `true` (always accept greedy improvements).
  3. Otherwise, calculate the probability threshold: `probability = exp(-delta_energy / temperature)`.
  4. Generate a random decimal between `0.0` and `1.0`.
  5. Return `true` if `random_value < probability`; otherwise, return `false`.

---

#### 3.3.2 `cool_temperature`
* **Mathematical Concept:** Geometric cooling schedule $T(g) = T_0 \cdot \gamma^g$.
* **C++ Signature:**
  ```cpp
  double cool_temperature(const double current_temp, const double cooling_rate);
  ```
* **Inputs:**
  * `current_temp`: The active temperature of the current generation.
  * `cooling_rate`: Decay coefficient $\gamma$ (typically in range `[0.95, 0.999]`).
* **Returns:** The updated temperature for the next generation.
* **Beginner Logic Guide:**
  1. Return `current_temp * cooling_rate`.

---

## 4. Beginner C++ Primer & Safety Rules

> [!IMPORTANT]
> **Crash Prevention Safety Alert:**
> Because your code compiled here runs inside the Python process space through FFI, any memory violation will instantly crash the web server. Follow these rules to guarantee safety:
> * **Never use raw pointers (`*`):** Always use standard object instances or references (`&`).
> * **Always use `.at()` for maps:** Never use `map[key]` inside read-only (`const`) functions. `map[key]` will attempt to insert a default element and cause a compilation error on `const` structures. Instead, use `map.at(key)` which is read-only safe.
> * **Check sizes before index access:** Never call `vector[0]` or `.front()` if `vector.empty()` is true. This triggers a segmentation fault.

### 4.1 How to loop through collections safely
To process genes or coordinates without copying large data blocks:

```cpp
// 1. Loop through read-only items (Very Common in evaluation functions)
for (const auto& gene : timetable.genes) {
    if (gene.event.section_id == 5) {
        // Read information safely
        uint32_t slot = gene.state.timeslot_id;
    }
}

// 2. Loop through mutable items to update fields (Very Common in updates)
for (auto& gene : timetable.genes) {
    gene.hard_penalty = 0.0; // Edits the gene directly in the vector
}
```

### 4.2 Handling Map Lookups safely
When querying preferences or domains:

```cpp
// 1. Checking if a key exists before reading
if (qualification_map.find(faculty_id) != qualification_map.end()) {
    // Key exists! We can read safely using .at()
    const auto& subject_set = qualification_map.at(faculty_id);
    if (subject_set.find(target_subject) != subject_set.end()) {
        // Instructor is qualified!
    }
}
```

### 4.3 Generating random numbers in C++
Avoid outdated `rand()` functions. Use modern C++ generators:

```cpp
#include <random>

// Create the generator (we set this up once in our engine)
std::random_device rd;
std::mt19937 gen(rd());

// 1. Get a random integer between min and max (inclusive)
int get_random_int(int min, int max, std::mt19937& generator) {
    std::uniform_int_distribution<int> dist(min, max);
    return dist(generator);
}

// 2. Get a random decimal between 0.0 and 1.0 (for probability checks)
double get_random_double(std::mt19937& generator) {
    std::uniform_real_distribution<double> dist(0.0, 1.0);
    return dist(generator);
}
```
