# Kairos C++ Solver — Architecture Audit

> Systematic analysis of the scheduling solver's C++ core. Each issue is assigned a proposal ID, severity, and concrete remediation path.

---

## Summary Matrix

| Status | ID          | Issue                                            | Severity    | Effort | Impact on Solution Quality          |
| ------ | ----------- | ------------------------------------------------ | ----------- | ------ | ----------------------------------- |
| [x]    | `SOLVE_001` | O(n²) hard penalty rebuilt every call            | 🔴 Critical | Medium | 10–50× inner loop speedup           |
| [x]    | `SOLVE_002` | Thread pool built but never used for parallelism | 🔴 Critical | Low    | Near-linear speedup with core count |
| [x]    | `SOLVE_003` | No population diversity mechanism                | 🟠 High     | Medium | Prevents premature convergence      |
| [x]    | `SOLVE_004` | `step()` holds mutex for entire generation       | 🟠 High     | Medium | Unblocks live progress API          |
| [x]    | `SOLVE_005` | Single-gene mutation too narrow                  | 🟡 Medium   | Low    | Faster escape from local optima     |
| [x]    | `SOLVE_006` | Gap penalty scans full chromosome per section    | 🟡 Medium   | Low    | Reduces energy evaluation cost      |
| [x]    | `SOLVE_007` | Crossover ignores constraint feasibility         | 🟡 Medium   | Medium | Fewer wasted generations            |
| [x]    | `SOLVE_008` | All hyperparameters hardcoded                    | 🟢 Low      | Low    | Enables tuning without recompile    |

---

## SOLVE_001 — Quadratic Hard Penalty Reconstruction

**Severity**: 🔴 Critical
**Affected Code**: [solver.cpp:19–120](file:///home/tsukuyomi/dev/school/kairos/backend/src/cpp/solver.cpp#L19-L120)

### Problem

`calculate_hard_penalties_in_place()` rebuilds the timeslot assignment buckets from scratch on **every single invocation**. This function is called:

```
50 chromosomes × 1000 generations × (1 initial + 5 SA micro-iterations) = 300,000 calls
```

Each call:

1. Iterates all genes to build the timeslot buckets
2. Does pairwise comparison within each timeslot bucket
3. Iterates all genes again to sum `hard_total`

This rebuild cost is O(N) where N is the total number of class events. It is stateless and does not take advantage of the fact that during mutations and SA local search, only 1 gene changes per step.

### Solution — Incremental Delta Evaluation

Maintain a persistent **collision cache** directly in each `Timetable`:

```cpp
struct Timetable {
  std::vector<Assignment> assignments;
  // ...
  std::vector<std::vector<size_t>> slot_assignments; // pre-allocated timeslot buckets
  bool hard_penalties_valid = false;
};
```

And update it incrementally using:

```cpp
static void update_timetable_assignment(Timetable &timetable, size_t gene_idx,
                                        const StateCoord &new_state,
                                        size_t num_timeslots);
```

**Delta update logic**:

1. If the timetable's hard penalty cache is not yet valid, perform a one-time O(N) full calculation to populate `slot_assignments`.
2. Subtract overlaps in the old timeslot: decrement the `hard_penalty` of all other assignments that shared the old timeslot and clashed with the old state, decrement the current gene's `hard_penalty`, and subtract the difference from `hard_total`. Remove the gene index from the old timeslot bucket.
3. Apply the new state.
4. Add overlaps in the new timeslot: check resource overlaps with other assignments already present in the new timeslot bucket, increment `hard_penalty` for each collision, and update `hard_total` accordingly. Add the gene index to the new timeslot bucket.

This reduces the per-mutation evaluation cost from O(N) to O(k) where k is the average number of assignments in a single timeslot.

During crossover, which alters many genes at once, we simply invalidate the cache (`hard_penalties_valid = false`), letting the first subsequent evaluation lazily rebuild it.

### Tradeoff

| Approach            | Time per Eval  | Memory          | Complexity                         |
| ------------------- | -------------- | --------------- | ---------------------------------- |
| Rebuild (previous)  | O(n + Σk²)     | O(n) transient  | Simple                             |
| Delta (incremental) | O(k) amortized | O(n) persistent | Moderate — must keep index in sync |

> [!IMPORTANT]
> This is the single highest-impact optimization. It touches the innermost loop of the solver and compounds across every generation and SA iteration.

---

## SOLVE_002 — Thread Pool Exists but Is Never Used for Parallel Work

**Severity**: 🔴 Critical
**Affected Code**: [solver.cpp:388–549](file:///home/tsukuyomi/dev/school/kairos/backend/src/cpp/solver.cpp#L388-L549) (the `step()` method)
**Related**: [thread-pool.hpp](file:///home/tsukuyomi/dev/school/kairos/backend/src/cpp/thread-pool.hpp) — `parallel_for` is defined but never called

### Problem

The `ThreadPool` with work-stealing queues, `parallel_for`, and `join` primitives is fully implemented but the actual GA generation loop inside `step()` runs **entirely single-threaded**. The pool is only used to submit the `run_background_loop()` wrapper itself — a single task.

The following operations inside `step()` are embarrassingly parallel but run sequentially:

1. **Fitness evaluation** of 50 chromosomes (lines 481–498) — each chromosome's energy is independent
2. **Tournament selection** (lines 440–450) — read-only, trivially parallel
3. **Uniform crossover** (lines 457–478) — each pair is independent
4. **SA micro-iterations** (lines 489–498) — each offspring's refinement is independent

### Proposed Fix — Parallel Fitness Evaluation

The lowest-hanging fruit is parallelizing the fitness evaluation + SA loop:

```cpp
// Instead of:
for (auto& child : offspring) {
    calculate_unified_energy(child, lambda, ...);
    mutate_problematic_gene(child, ...);
    for (int sa_iter = 0; sa_iter < 5; ++sa_iter) { ... }
}

// Use:
pool_.parallel_for<size_t>(0, offspring.size(), [&](size_t i) {
    auto& child = offspring[i];
    // Thread-local RNG required — can't share rng_ across threads
    thread_local std::mt19937 local_rng(std::random_device{}());

    calculate_unified_energy(child, lambda, ...);
    mutate_problematic_gene(child, state_.global_viable_domains, T, 0.1, local_rng);
    for (int sa_iter = 0; sa_iter < 5; ++sa_iter) {
        Chromosome proposed = child;
        mutate_problematic_gene(proposed, state_.global_viable_domains, T, 0.0, local_rng);
        calculate_unified_energy(proposed, lambda, ...);
        if (metropolis_acceptance(child.energy, proposed.energy, T, local_rng)) {
            child = std::move(proposed);
        }
    }
});
```

### Caveats

- `rng_` is currently a single `std::mt19937` shared across the solver. Parallel mutation requires **per-thread RNGs** (either `thread_local` or indexed by `worker_index`).
- `input_` and `state_.global_viable_domains` are read-only during `step()`, so they're safe to share without locks.
- `population_` elements are accessed by disjoint indices — no data races.

### Expected Speedup

On an 8-core machine: ~5–7× for the fitness+SA phase, which is the dominant cost per generation.

---

## SOLVE_003 — No Population Diversity Preservation

**Severity**: 🟠 High
**Affected Code**: [data-model.hpp:107–114](file:///home/tsukuyomi/dev/school/kairos/backend/src/cpp/data-model.hpp#L107-L114) and [solver.cpp:500–518](file:///home/tsukuyomi/dev/school/kairos/backend/src/cpp/solver.cpp#L500-L518)

### Problem

The `Chromosome` struct declares two diversity-related fields that are **never computed or used**:

```cpp
double adjusted_energy = 0.0;   // Energy after niche sharing calculations  ← NEVER SET
uint64_t zobrist_hash = 0;      // Unique digest for structural clone detection  ← NEVER SET
```

Without any diversity mechanism, the population converges to near-identical chromosomes within ~100–200 generations. Tournament selection + elitism accelerates this collapse because:

1. The best individual is always preserved (elitism)
2. Tournament selection biases toward the best individuals
3. Uniform crossover between similar parents produces similar offspring
4. The only diversification force is random mutation of a single gene

Once the population is homogeneous, the GA degenerates into a random walk on a single solution — you lose the entire benefit of maintaining a population.

### Proposed Fix — Zobrist Hashing + Fitness Sharing

**Phase A: Zobrist Hashing** (detect structural clones)

```cpp
// Precompute a Zobrist table at Solver::init()
// Dimensions: [event_count][max_state_coord_hash]
std::vector<std::vector<uint64_t>> zobrist_table_;

void compute_zobrist_hash(Chromosome& chrom) {
    uint64_t hash = 0;
    for (size_t i = 0; i < chrom.genes.size(); ++i) {
        const auto& state = chrom.genes[i].state;
        // Combine timeslot, room, faculty into a single index
        uint64_t state_key = /* hash of state */;
        hash ^= zobrist_table_[i][state_key % TABLE_SIZE];
    }
    chrom.zobrist_hash = hash;
}
```

**Phase B: Fitness Sharing** (penalize crowding)

After computing raw energy for all chromosomes in the population:

```cpp
for (size_t i = 0; i < population_.size(); ++i) {
    double niche_count = 0.0;
    for (size_t j = 0; j < population_.size(); ++j) {
        if (i == j) continue;
        double distance = hamming_distance(population_[i], population_[j]);
        if (distance < sigma_share) {
            niche_count += 1.0 - (distance / sigma_share);
        }
    }
    population_[i].adjusted_energy = population_[i].energy * std::max(1.0, niche_count);
}
```

Then use `adjusted_energy` for selection instead of raw `energy`.

### Tradeoff

| Mechanism                         | Pros                                        | Cons                                                                   |
| --------------------------------- | ------------------------------------------- | ---------------------------------------------------------------------- |
| Zobrist hash only                 | O(1) clone detection, can reject duplicates | Doesn't handle near-clones                                             |
| Fitness sharing                   | Smooth diversity pressure                   | O(pop²) per generation — but pop=50, so 2500 comparisons is negligible |
| Crowding distance (NSGA-II style) | Works well for multi-objective              | More complex, may be overkill for single-objective                     |

> [!TIP]
> Start with Zobrist duplicate rejection (Phase A) — it's cheap and prevents the worst degeneration. Add fitness sharing (Phase B) if convergence is still too fast.

---

## SOLVE_004 — `step()` Mutex Blocks Live Progress

**Severity**: 🟠 High
**Affected Code**: [solver.cpp:388–549](file:///home/tsukuyomi/dev/school/kairos/backend/src/cpp/solver.cpp#L388-L549) — `std::lock_guard` on line 392
**Related**: [solver.cpp:621–631](file:///home/tsukuyomi/dev/school/kairos/backend/src/cpp/solver.cpp#L621-L631) — `get_progress()` also acquires `state_mutex_`

### Problem

`step()` acquires `state_mutex_` at the very top and holds it for the **entire generation** — selection, crossover, mutation, 5× SA iterations per offspring, and survivor selection. During this time, `get_progress()` blocks because it needs the same mutex.

The Python API exposes `GET /solvers/{id}/progress` specifically for live monitoring, but in practice any call during a generation step will hang until the step completes. For a large problem, a single step could take seconds.

### Proposed Fix — Narrow the Critical Section

The mutex only needs to protect reads/writes to `state_` and `input_`. The actual GA computation can operate on local copies:

```cpp
SolverOutput Solver::step() {
    // 1. Snapshot inputs under lock
    SolverInput local_input;
    SolverState local_state;
    std::vector<Chromosome> local_pop;
    {
        std::lock_guard<std::mutex> lock(state_mutex_);
        // Status validation
        if (state_.status == SolverStatus::Uninitialized) { /* ... */ }
        local_input = input_;          // Copy (read-only during step)
        local_state = state_;          // Copy generation counter, domains, etc.
        local_pop = population_;       // Move or copy the population
    }
    // state_mutex_ is now RELEASED — get_progress() can respond

    // 2. Run the entire GA generation on local copies (no lock held)
    /* ... selection, crossover, mutation, SA, elitism ... */

    // 3. Commit results under lock
    {
        std::lock_guard<std::mutex> lock(state_mutex_);
        population_ = std::move(local_pop);
        state_.current_generation = local_state.current_generation + 1;
        state_.best_schedule = /* new best */;
        state_.best_energy = /* ... */;
        state_.hard_violations = /* ... */;
    }

    return output;
}
```

### Tradeoff

- **Pro**: `get_progress()` now returns near-instantly with the last committed snapshot.
- **Con**: The progress is one generation stale during computation. This is acceptable — it's a monitoring API, not a synchronization primitive.
- **Con**: Copying `input_` and `population_` has a cost. For `input_`, consider using `std::shared_ptr<const SolverInput>` to make the copy a pointer bump. Population is 50 chromosomes — the copy cost is real but bounded.

> [!WARNING]
> If `SOLVE_002` (parallel fitness) is implemented, the mutex narrowing becomes **mandatory** — you cannot hold a mutex while dispatching work to the thread pool without risking deadlock.

---

## SOLVE_005 — Single-Gene Mutation Is Too Narrow

**Severity**: 🟡 Medium
**Affected Code**: [solver.cpp:210–247](file:///home/tsukuyomi/dev/school/kairos/backend/src/cpp/solver.cpp#L210-L247)

### Problem

`mutate_problematic_gene()` identifies the single gene with the highest `gene_penalty` and reassigns it to a random viable coordinate. This is a greedy local search with two failure modes:

1. **Plateau stagnation**: When many genes have similar penalties, always fixing the worst one doesn't make global progress. The next-worst gene becomes the new worst, and they cycle.

2. **Coupled conflicts**: Two genes may be in conflict _with each other_ (e.g., same room, same timeslot). Moving only one may not resolve the conflict — the other gene may re-collide with a third gene.

### Proposed Fix — Adaptive Multi-Gene Mutation

```cpp
static void mutate_chromosome(
    Chromosome& timetable,
    const std::unordered_map<EventId, std::vector<StateCoord>>& domains,
    const double temperature,
    const double mutation_rate,   // Fraction of genes to consider mutating
    std::mt19937& rng
) {
    // Sort genes by penalty (descending) — mutate the worst k genes
    size_t num_to_mutate = std::max<size_t>(
        1, static_cast<size_t>(timetable.genes.size() * mutation_rate)
    );

    // Build index of genes sorted by penalty
    std::vector<size_t> indices(timetable.genes.size());
    std::iota(indices.begin(), indices.end(), 0);
    std::partial_sort(indices.begin(), indices.begin() + num_to_mutate, indices.end(),
        [&](size_t a, size_t b) {
            return timetable.genes[a].gene_penalty > timetable.genes[b].gene_penalty;
        });

    // Mutate top-k worst genes
    for (size_t i = 0; i < num_to_mutate; ++i) {
        auto& gene = timetable.genes[indices[i]];
        if (gene.gene_penalty < 0.01) break;  // Stop if remaining genes are clean

        auto it = domains.find(gene.event.event_id);
        if (it != domains.end() && !it->second.empty()) {
            std::uniform_int_distribution<size_t> dist(0, it->second.size() - 1);
            gene.state = it->second[dist(rng)];
        }
    }
}
```

The `mutation_rate` can be adaptive — higher when `hard_violations > 0`, lower when only soft penalties remain.

---

## SOLVE_006 — Gap Penalty Does Redundant Full Scans

**Severity**: 🟡 Medium
**Affected Code**: [solver.cpp:116–142](file:///home/tsukuyomi/dev/school/kairos/backend/src/cpp/solver.cpp#L116-L142) and [solver.cpp:190–201](file:///home/tsukuyomi/dev/school/kairos/backend/src/cpp/solver.cpp#L190-L201)

### Problem

`calculate_section_gaps_penalty()` takes a `section_id` and scans **all genes** to find which timeslots belong to that section:

```cpp
for (const auto& gene : timetable.genes) {
    if (gene.event.section_id.value == section_id) { ... }
}
```

This is called once per unique section inside `calculate_unified_energy()`. With S sections and N genes, the total cost is O(S × N). For a university with 40 sections and 200 events, that's 8,000 iterations per energy call — multiplied by ~300,000 energy calls.

### Proposed Fix — Pre-Index by Section

Build the section → timeslots mapping once at the start of `calculate_unified_energy()`:

```cpp
// Build section grid once
std::unordered_map<uint32_t, bool[5][3]> section_grids;
for (const auto& gene : timetable.genes) {
    uint32_t sec = gene.event.section_id.value;
    uint32_t ts = gene.state.timeslot_id.value;
    section_grids[sec][ts / 3][ts % 3] = true;
}

// Evaluate gaps from pre-built grids
for (auto& [sec_id, grid] : section_grids) {
    double gap_counter = 0.0;
    for (int day = 0; day < 5; ++day) {
        if (grid[day][0] && grid[day][2] && !grid[day][1]) {
            gap_counter += 1.0;
        }
    }
    // ... apply gap_scale ...
}
```

This reduces the total cost from O(S × N) to O(N + S), a single pass.

---

## SOLVE_007 — Crossover Produces Infeasible Offspring

**Severity**: 🟡 Medium
**Affected Code**: [solver.cpp:452–478](file:///home/tsukuyomi/dev/school/kairos/backend/src/cpp/solver.cpp#L452-L478)

### Problem

Uniform crossover swaps `StateCoord` values between parents at each gene position with probability 0.5:

```cpp
if (coin(rng_) < 0.5) {
    child1.genes[j].state = p2.genes[j].state;
    child2.genes[j].state = p1.genes[j].state;
}
```

This operates on individual genes in isolation. A `StateCoord` that was valid in parent 2's context (no resource collisions with parent 2's other genes) can create new collisions in child 1's context. The result: offspring are born with hard violations that mutation and SA then spend iterations fixing.

### Proposed Fix — Conflict-Aware Crossover

After crossover, run a lightweight repair pass:

```cpp
// After uniform crossover produces child:
for (auto& gene : child.genes) {
    // Check if this gene collides with any already-placed gene
    bool has_conflict = false;
    for (const auto& other : child.genes) {
        if (&gene == &other) continue;
        if (check_overlap_collision(gene, other)) {
            has_conflict = true;
            break;
        }
    }
    if (has_conflict) {
        // Reassign from viable domain
        auto it = domains.find(gene.event.event_id);
        if (it != domains.end() && !it->second.empty()) {
            std::uniform_int_distribution<size_t> dist(0, it->second.size() - 1);
            gene.state = it->second[dist(rng)];
        }
    }
}
```

> [!NOTE]
> A full repair is O(n²) per child. A cheaper alternative is to only repair genes that changed during crossover (track which indices were swapped).

---

## SOLVE_008 — Hardcoded Hyperparameters

**Severity**: 🟢 Low
**Affected Code**: [solver.cpp:297–316](file:///home/tsukuyomi/dev/school/kairos/backend/src/cpp/solver.cpp#L297-L316) and [solver.cpp:420–433](file:///home/tsukuyomi/dev/school/kairos/backend/src/cpp/solver.cpp#L420-L433)

### Problem

All GA/SA parameters are hardcoded inside function bodies:

| Parameter                 | Value     | Location               |
| ------------------------- | --------- | ---------------------- |
| Population size           | `50`      | `init()` line 299      |
| Max generations           | `1000`    | `step()` line 541      |
| Lambda initial (M_0)      | `100.0`   | `step()` line 423      |
| Lambda max (M_max)        | `10000.0` | `step()` line 424      |
| Theta exponent            | `2.0`     | `step()` line 425      |
| Initial temperature (T_0) | `100.0`   | `step()` line 431      |
| Cooling rate (gamma)      | `0.95`    | `step()` line 432      |
| Tournament size           | `3`       | `step()` lines 441–447 |
| SA micro-iterations       | `5`       | `step()` line 489      |
| Mutation threshold        | `0.1`     | `step()` line 486      |
| Initial lambda for init   | `100.0`   | `init()` line 316      |

### Proposed Fix — `SolverConfig` Struct

```cpp
struct SolverConfig {
    size_t population_size = 50;
    uint32_t max_generations = 1000;

    // Penalty escalation
    double lambda_initial = 100.0;
    double lambda_max = 10000.0;
    double lambda_exponent = 2.0;

    // Simulated Annealing
    double temperature_initial = 100.0;
    double cooling_rate = 0.95;
    uint32_t sa_micro_iterations = 5;

    // GA operators
    uint32_t tournament_size = 3;
    double mutation_threshold = 0.1;
    double mutation_rate = 0.05;       // For SOLVE_005
    double crossover_probability = 0.5;
};
```

Pass it through `Solver::init()` and expose via pybind11. The Python API can then accept tuning parameters from the frontend without recompiling.

---

## Dependency Graph

Some fixes depend on or interact with others. Recommended execution order:

```mermaid
graph TD
    S008["SOLVE_008<br/>SolverConfig struct"] --> S005["SOLVE_005<br/>Adaptive mutation"]
    S008 --> S002["SOLVE_002<br/>Parallel fitness"]
    S004["SOLVE_004<br/>Narrow mutex"] --> S002
    S006["SOLVE_006<br/>Section gap index"] --> S001["SOLVE_001<br/>Incremental delta eval"]
    S003["SOLVE_003<br/>Diversity preservation"] --> S002
    S007["SOLVE_007<br/>Crossover repair"] -.-> S005

    style S001 fill:#dc3545,color:#fff
    style S002 fill:#dc3545,color:#fff
    style S003 fill:#fd7e14,color:#fff
    style S004 fill:#fd7e14,color:#fff
    style S005 fill:#ffc107,color:#000
    style S006 fill:#ffc107,color:#000
    style S007 fill:#ffc107,color:#000
    style S008 fill:#28a745,color:#fff
```

> [!IMPORTANT]
> **Recommended execution order**: `SOLVE_008` → `SOLVE_004` → `SOLVE_006` → `SOLVE_002` → `SOLVE_001` → `SOLVE_005` → `SOLVE_003` → `SOLVE_007`
>
> Start with `SOLVE_008` (config struct) because multiple other fixes need configurable parameters. Then `SOLVE_004` (mutex narrowing) because `SOLVE_002` (parallelism) requires it. `SOLVE_006` before `SOLVE_001` because both touch energy evaluation and the section indexing pattern informs the collision index design.
