#include "solver.hpp"
#include "exceptions.hpp"
#include <algorithm>
#include <cmath>
#include <mutex>
#include <random>

namespace kairos {

// -----------------------------------------------------------------------------
// 1. Standalone Algorithmic Helper Functions (Translation Unit Encapsulated)
// -----------------------------------------------------------------------------

/**
 * @brief Checks if two scheduled genes overlap on the same timeslot and share
 * the same resource (room, instructor, or student cohort).
 */
static bool check_overlap_collision(const Gene &gene_a, const Gene &gene_b) {
  if (gene_a.event.event_id == gene_b.event.event_id) {
    return false;
  }
  if (gene_a.state.timeslot_id != gene_b.state.timeslot_id) {
    return false;
  }
  // Resource clashes
  if (gene_a.state.room_id == gene_b.state.room_id) {
    return true;
  }
  if (gene_a.state.faculty_id == gene_b.state.faculty_id) {
    return true;
  }
  if (gene_a.event.section_id == gene_b.event.section_id) {
    return true;
  }
  return false;
}

/**
 * @brief Computes hard overlap collisions for each gene in-place and aggregates
 * the total. SOLVE_001: Uses pre-allocated timeslot mapping vectors to avoid
 * O(n²) hash map allocations.
 */
static void calculate_hard_penalties_in_place(
    Chromosome &timetable,
    const std::unordered_map<TimeslotId, size_t> &timeslot_to_idx) {
  timetable.hard_total = 0.0;

  // Reset all hard penalties
  for (auto &gene : timetable.genes) {
    gene.hard_penalty = 0.0;
  }

  // Pre-allocate slot index using contiguous vectors
  std::vector<std::vector<size_t>> slot_index(timeslot_to_idx.size());
  for (size_t i = 0; i < timetable.genes.size(); ++i) {
    auto it = timeslot_to_idx.find(timetable.genes[i].state.timeslot_id);
    if (it != timeslot_to_idx.end()) {
      slot_index[it->second].push_back(i);
    }
  }

  // Only compare genes within the same timeslot
  for (const auto &indices : slot_index) {
    for (size_t a = 0; a < indices.size(); ++a) {
      for (size_t b = a + 1; b < indices.size(); ++b) {
        auto &gene_a = timetable.genes[indices[a]];
        auto &gene_b = timetable.genes[indices[b]];
        // Skip self-collision (same event_id) — already guaranteed by index a
        // != b, but check event identity for multi-instance events
        if (gene_a.event.event_id == gene_b.event.event_id)
          continue;
        // Resource clash check (timeslot already known to match)
        bool collision = (gene_a.state.room_id == gene_b.state.room_id) ||
                         (gene_a.state.faculty_id == gene_b.state.faculty_id) ||
                         (gene_a.event.section_id == gene_b.event.section_id);
        if (collision) {
          gene_a.hard_penalty += 1.0;
          gene_b.hard_penalty += 1.0;
        }
      }
    }
  }

  for (const auto &gene : timetable.genes) {
    timetable.hard_total += gene.hard_penalty;
  }
}

/**
 * @brief Computes soft preference penalty for a single gene assignment.
 */
static double
calculate_soft_preference_penalty(const Gene &gene,
                                  const SchedulePreferences &preferences) {
  uint32_t timeslot = gene.state.timeslot_id.value;
  // Discrete weekly slot structure: 5 days, 3 slots per day
  uint32_t day = timeslot / 3;
  uint32_t slot = timeslot % 3;

  uint32_t day_rating = 10; // Default to neutral/most preferred if not found
  auto day_it = preferences.day_preferences.find(day);
  if (day_it != preferences.day_preferences.end()) {
    day_rating = day_it->second;
  }

  uint32_t slot_rating = 10;
  auto slot_it = preferences.slot_preferences.find(slot);
  if (slot_it != preferences.slot_preferences.end()) {
    slot_rating = slot_it->second;
  }

  double day_penalty = 10.0 - static_cast<double>(day_rating);
  double slot_penalty = 10.0 - static_cast<double>(slot_rating);

  // Weighted soft aggregation
  return (day_penalty * preferences.day_weight) +
         (slot_penalty * preferences.slot_weight);
}

/**
 * @brief Computes unified energy U(w, g) = lambda(g)*H(w) + Sum(k_n * S_n(w))
 *
 * SOLVE_006: Gap penalties are computed inline via a single-pass section grid
 * rather than scanning the full chromosome per section.
 */
static void calculate_unified_energy(
    Chromosome &timetable, const double lambda_coefficient,
    const std::unordered_map<FacultyId, SchedulePreferences>
        &faculty_preferences,
    const std::unordered_map<SectionId, SchedulePreferences>
        &section_preferences,
    const std::unordered_map<TimeslotId, size_t> &timeslot_to_idx) {
  // 1. Compute hard overlap penalties
  calculate_hard_penalties_in_place(timetable, timeslot_to_idx);

  // 2. Reset soft totals
  timetable.soft_total = 0.0;

  // 3. Build section grids AND compute soft penalties in a single pass
  // Each section maps to a 5×3 boolean grid (days × slots)
  struct SectionGrid {
    bool slots[5][3] = {};
  };
  std::unordered_map<uint32_t, SectionGrid> section_grids;

  for (auto &gene : timetable.genes) {
    gene.soft_penalty = 0.0;

    // Populate section grid for gap calculation
    uint32_t sec_val = gene.event.section_id.value;
    uint32_t timeslot = gene.state.timeslot_id.value;
    uint32_t day = timeslot / 3;
    uint32_t slot = timeslot % 3;
    if (day < 5 && slot < 3) {
      section_grids[sec_val].slots[day][slot] = true;
    }

    // Instructor soft preferences
    auto fac_it = faculty_preferences.find(gene.state.faculty_id);
    if (fac_it != faculty_preferences.end()) {
      gene.soft_penalty +=
          calculate_soft_preference_penalty(gene, fac_it->second);
    }

    // Cohort/Section soft preferences
    auto sec_it = section_preferences.find(gene.event.section_id);
    if (sec_it != section_preferences.end()) {
      gene.soft_penalty +=
          calculate_soft_preference_penalty(gene, sec_it->second);
    }

    // Dynamic aggregated score mapping:
    // If hard violation exists: score is 1.0 + hard_penalty/10.0
    // Otherwise: score is soft_penalty/10.0
    if (gene.hard_penalty > 0.0) {
      gene.gene_penalty = 1.0 + (gene.hard_penalty / 10.0);
    } else {
      gene.gene_penalty = gene.soft_penalty / 10.0;
    }

    timetable.soft_total += gene.soft_penalty;
  }

  // 4. Evaluate cohort idle gaps from pre-built grids (O(S) not O(S×N))
  for (const auto &[sec_id, grid] : section_grids) {
    double gap_counter = 0.0;
    for (int day = 0; day < 5; ++day) {
      // Gap check: if slot 0 and slot 2 are scheduled, but slot 1 is idle
      if (grid.slots[day][0] && grid.slots[day][2] && !grid.slots[day][1]) {
        gap_counter += 1.0;
      }
    }

    // Scale gap penalty by cohort's preference coefficients
    double gap_scale = 1.0;
    auto sec_it = section_preferences.find(SectionId(sec_id));
    if (sec_it != section_preferences.end()) {
      gap_scale = sec_it->second.gap_weight *
                  static_cast<double>(sec_it->second.gap_minimization_desire);
    }

    timetable.soft_total += gap_counter * gap_scale;
  }

  // 5. Unified energy calculation
  timetable.energy =
      (lambda_coefficient * timetable.hard_total) + timetable.soft_total;
}

/**
 * @brief Surgical mutation targeting the worst-offending genes.
 * SOLVE_005: Mutate the top-k worst genes dynamically based on penalty and
 * adaptive rate.
 */
static void mutate_problematic_genes(
    Chromosome &timetable,
    const std::unordered_map<EventId, std::vector<StateCoord>>
        &global_viable_domains,
    const double temperature, const double mutation_threshold,
    const double base_mutation_rate, std::mt19937 &rng) {
  if (timetable.genes.empty()) {
    return;
  }

  // 1. Sort gene indices by penalty descending
  std::vector<size_t> indices(timetable.genes.size());
  std::iota(indices.begin(), indices.end(), 0);
  std::sort(indices.begin(), indices.end(), [&](size_t a, size_t b) {
    return timetable.genes[a].gene_penalty > timetable.genes[b].gene_penalty;
  });

  // 2. Adaptive rate scaling: double the rate if we have hard violations to
  // escape local optima aggressively
  double adaptive_rate = base_mutation_rate;
  if (timetable.hard_total > 0.0) {
    adaptive_rate *= 2.0;
  }

  size_t k = std::max<size_t>(
      1, static_cast<size_t>(timetable.genes.size() * adaptive_rate));

  // 3. Mutate top-k worst genes that exceed threshold
  for (size_t i = 0; i < k; ++i) {
    size_t idx = indices[i];
    auto &gene = timetable.genes[idx];
    if (gene.gene_penalty < mutation_threshold) {
      break;
    }

    auto domain_it = global_viable_domains.find(gene.event.event_id);
    if (domain_it != global_viable_domains.end() &&
        !domain_it->second.empty()) {
      std::uniform_int_distribution<size_t> dist(0,
                                                 domain_it->second.size() - 1);
      size_t random_idx = dist(rng);
      gene.state = domain_it->second[random_idx];
    }
  }
}

/**
 * @brief Metropolis acceptance criterion for Simulated Annealing.
 */
static bool metropolis_acceptance(const double energy_current,
                                  const double energy_proposed,
                                  const double temperature, std::mt19937 &rng) {
  double delta_energy = energy_proposed - energy_current;
  if (delta_energy < 0.0) {
    return true; // Always accept improvements
  }
  if (temperature <= 0.0) {
    return false;
  }
  double probability = std::exp(-delta_energy / temperature);
  std::uniform_real_distribution<double> dist(0.0, 1.0);
  return dist(rng) < probability;
}

/**
 * @brief Computes the Zobrist hash of a chromosome for structural clone
 * detection.
 */
static uint64_t compute_zobrist_hash(
    const Chromosome &chrom,
    const std::unordered_map<EventId, std::vector<StateCoord>> &viable_domains,
    const std::vector<std::vector<uint64_t>> &zobrist_table,
    const std::unordered_map<EventId, size_t> &event_to_idx) {
  uint64_t hash = 0;
  for (size_t i = 0; i < chrom.genes.size(); ++i) {
    const auto &gene = chrom.genes[i];
    auto it_idx = event_to_idx.find(gene.event.event_id);
    if (it_idx == event_to_idx.end())
      continue;
    size_t event_idx = it_idx->second;

    auto it_domain = viable_domains.find(gene.event.event_id);
    if (it_domain == viable_domains.end())
      continue;
    const auto &domain = it_domain->second;

    size_t state_idx = 0;
    for (size_t d = 0; d < domain.size(); ++d) {
      if (domain[d] == gene.state) {
        state_idx = d;
        break;
      }
    }
    if (event_idx < zobrist_table.size() &&
        state_idx < zobrist_table[event_idx].size()) {
      hash ^= zobrist_table[event_idx][state_idx];
    }
  }
  return hash;
}

/**
 * @brief Computes Hamming distance (number of structural mismatches) between
 * two chromosomes.
 */
static double hamming_distance(const Chromosome &a, const Chromosome &b) {
  double dist = 0.0;
  for (size_t i = 0; i < a.genes.size() && i < b.genes.size(); ++i) {
    if (a.genes[i].state != b.genes[i].state) {
      dist += 1.0;
    }
  }
  return dist;
}

/**
 * @brief Applies niche-sharing penalty to compress fitness scores of similar
 * chromosomes.
 */
static void apply_fitness_sharing(std::vector<Chromosome> &population,
                                  const double sigma_share) {
  if (sigma_share <= 0.0)
    return;
  for (size_t i = 0; i < population.size(); ++i) {
    double niche_count = 1.0; // Self sharing
    for (size_t j = 0; j < population.size(); ++j) {
      if (i == j)
        continue;
      double dist = hamming_distance(population[i], population[j]);
      if (dist < sigma_share) {
        niche_count += 1.0 - (dist / sigma_share);
      }
    }
    population[i].adjusted_energy = population[i].energy * niche_count;
  }
}

/**
 * @brief Context-aware constraint solver/repairer for crossover children.
 * SOLVE_007: Checks genes with hard violations and samples alternative domain
 * choices to reduce/eliminate collisions.
 */
static void repair_conflicts(
    Chromosome &child,
    const std::unordered_map<EventId, std::vector<StateCoord>> &viable_domains,
    const std::unordered_map<TimeslotId, size_t> &timeslot_to_idx,
    std::mt19937 &rng) {
  // 1. Calculate initial hard penalties for the child
  calculate_hard_penalties_in_place(child, timeslot_to_idx);

  // 2. Iterate and resolve genes with hard violations
  for (auto &gene : child.genes) {
    if (gene.hard_penalty > 0.0) {
      auto it_domain = viable_domains.find(gene.event.event_id);
      if (it_domain == viable_domains.end() || it_domain->second.empty())
        continue;
      const auto &domain = it_domain->second;

      // Sample up to 5 alternative candidate states randomly from the domain
      size_t attempts = std::min<size_t>(5, domain.size());
      std::uniform_int_distribution<size_t> dist(0, domain.size() - 1);

      StateCoord best_state = gene.state;
      double best_penalty = gene.hard_penalty;

      for (size_t a = 0; a < attempts; ++a) {
        StateCoord candidate = domain[dist(rng)];
        if (candidate == gene.state)
          continue;

        // Calculate potential collisions for this candidate state
        double collisions = 0.0;
        for (const auto &other : child.genes) {
          if (other.event.event_id == gene.event.event_id)
            continue;
          if (other.state.timeslot_id == candidate.timeslot_id) {
            bool clash = (other.state.room_id == candidate.room_id) ||
                         (other.state.faculty_id == candidate.faculty_id) ||
                         (other.event.section_id == gene.event.section_id);
            if (clash) {
              collisions += 1.0;
            }
          }
        }

        if (collisions < best_penalty) {
          best_penalty = collisions;
          best_state = candidate;
          if (best_penalty == 0.0)
            break; // Perfect resolve
        }
      }

      if (best_state != gene.state) {
        gene.state = best_state;
        // Recalculate hard penalties in-place for subsequent checks
        calculate_hard_penalties_in_place(child, timeslot_to_idx);
      }
    }
  }
}

// -----------------------------------------------------------------------------
// 2. Solver Lifecycle Member Implementations
// -----------------------------------------------------------------------------

void Solver::init(const SolverInput &input, const SolverConfig &config) {
  std::lock_guard<std::mutex> lock(state_mutex_);

  // Guard: Reject re-initialization while actively running to prevent
  // data races with the narrowed mutex in step()
  if (state_.status == SolverStatus::Running) {
    throw exceptions::SolverRunningError(
        "Cannot re-initialize while solver is running. Cancel first.");
  }

  // 1. Reset state completely to guarantee reusability
  state_ = SolverState{};
  input_ = input;
  config_ = config;

  // 2. Perform FFI input validation
  try {
    input.validate();
  } catch (const exceptions::InvalidSolverInputError &e) {
    state_.status = SolverStatus::Failed;
    state_.error_message = e.what();
    throw;
  }

  // 3. Precompute global viable domains (Constraint Programming Phase 1)
  try {
    generate_viable_domains(input);
  } catch (const exceptions::SolvabilityConflictError &e) {
    state_.status = SolverStatus::Failed;
    state_.error_message = e.what();
    throw;
  }

  // Precompute timeslot mapping for O(1) vector lookups in energy calculation
  state_.timeslot_to_idx.clear();
  for (size_t i = 0; i < input.timeslots.size(); ++i) {
    state_.timeslot_to_idx[input.timeslots[i]] = i;
  }

  // Precompute Zobrist table and event_to_idx mapping for clone detection
  state_.zobrist_table.clear();
  state_.event_to_idx.clear();
  std::mt19937_64 rng_64(std::random_device{}());
  for (size_t i = 0; i < input.events.size(); ++i) {
    const auto &event = input.events[i];
    state_.event_to_idx[event.event_id] = i;

    const auto &domain = state_.global_viable_domains.at(event.event_id);
    std::vector<uint64_t> event_states(domain.size());
    for (size_t d = 0; d < domain.size(); ++d) {
      event_states[d] = rng_64();
    }
    state_.zobrist_table.push_back(std::move(event_states));
  }

  // 5. Initialize evolutionary population
  population_.clear();
  population_.resize(config_.population_size);

  for (auto &chrom : population_) {
    chrom.genes.clear();
    chrom.genes.reserve(input_.events.size());
    for (const auto &event : input_.events) {
      Gene gene;
      gene.event = event;

      // Assign a random viable starting coordinate
      const auto &domain = state_.global_viable_domains.at(event.event_id);
      std::uniform_int_distribution<size_t> dist(0, domain.size() - 1);
      gene.state = domain[dist(rng_)];

      chrom.genes.push_back(std::move(gene));
    }
    // Calculate initial energy with starting lambda
    calculate_unified_energy(
        chrom, config_.lambda_initial, input_.faculty_preferences,
        input_.section_preferences, state_.timeslot_to_idx);
    // Compute initial Zobrist hash
    chrom.zobrist_hash =
        compute_zobrist_hash(chrom, state_.global_viable_domains,
                             state_.zobrist_table, state_.event_to_idx);
  }

  // Apply initial fitness sharing
  double sigma_share = static_cast<double>(input_.events.size()) *
                       config_.diversity_sharing_radius;
  apply_fitness_sharing(population_, sigma_share);

  // Set initial best schedule (using sharing-adjusted energy for selection
  // bias)
  size_t best_idx = 0;
  double min_energy = population_[0].energy;
  for (size_t i = 1; i < population_.size(); ++i) {
    if (population_[i].energy < min_energy) {
      min_energy = population_[i].energy;
      best_idx = i;
    }
  }
  state_.best_schedule = population_[best_idx];
  state_.best_energy = population_[best_idx].energy;
  state_.hard_violations =
      static_cast<uint32_t>(population_[best_idx].hard_total);

  // Transition to Ready state
  state_.status = SolverStatus::Ready;
}

void Solver::generate_viable_domains(const SolverInput &input) {
  // 1. Generate all_possible_coordinates (Cartesian product) using
  // input.timeslots directly
  state_.all_possible_coordinates.reserve(
      input.timeslots.size() * input.rooms.size() * input.faculty.size());
  for (TimeslotId tid : input.timeslots) {
    for (const auto &[rid, _] : input.rooms) {
      for (const auto &[fid, _] : input.faculty) {
        state_.all_possible_coordinates.push_back(StateCoord{tid, rid, fid});
      }
    }
  }

  // 2. Precompute global_viable_domains using direct filtered construction
  state_.global_viable_domains.reserve(input.events.size());
  for (const auto &event : input.events) {
    std::vector<StateCoord> viable;
    CategoryId cat_id = input.subject_categories.at(event.subject_id);

    // Filter by Qualified Faculty
    for (const auto &[fid, fac] : input.faculty) {
      if (!fac.is_qualified(event.subject_id)) {
        continue;
      }

      // Filter by Faculty Availability
      for (TimeslotId tid : fac.availabilities) {

        // Filter by Room Compatibility and Availability
        for (const auto &[rid, rm] : input.rooms) {
          if (rm.is_compatible(cat_id) && rm.is_available(tid)) {
            viable.push_back(StateCoord{tid, rid, fid});
          }
        }
      }
    }

    // High-Agency Solvability Check: Fail-fast if an event has 0 viable options
    if (viable.empty()) {
      throw exceptions::SolvabilityConflictError(
          "Solvability conflict: Event ID " +
          std::to_string(event.event_id.value) +
          " (Subject: " + std::to_string(event.subject_id.value) +
          ") has 0 viable timeslot/room/faculty combinations due to strict "
          "unary constraints.");
    }

    state_.global_viable_domains[event.event_id] = std::move(viable);
  }
}

SolverOutput Solver::step() {
  {
    std::lock_guard<std::mutex> lock(state_mutex_);
    if (state_.status == SolverStatus::Uninitialized) {
      throw exceptions::SolverUninitializedError(
          "API usage error: Solver is uninitialized. Please call init() before "
          "step().");
    }
    if (state_.status == SolverStatus::Failed) {
      throw exceptions::SolvabilityConflictError(state_.error_message);
    }
    if (state_.status == SolverStatus::Running) {
      throw exceptions::SolverRunningError(
          "Cannot call step() while solver is running in the background.");
    }
  }
  return step_internal();
}

SolverOutput Solver::step_internal() {
  SolverOutput output;

  // ---------------------------------------------------------------------------
  // Phase 1: Snapshot state under lock (minimal critical section)
  // ---------------------------------------------------------------------------
  std::vector<Chromosome> local_pop;
  uint32_t gen;
  {
    std::lock_guard<std::mutex> lock(state_mutex_);

    // Status validation under lock — no TOCTOU
    if (state_.status == SolverStatus::Uninitialized) {
      output.status = "failed";
      output.error_message = "API usage error: Solver is uninitialized. Please "
                             "call init() before step().";
      return output;
    }

    if (state_.status == SolverStatus::Failed) {
      output.status = "failed";
      output.error_message = state_.error_message;
      return output;
    }

    if (state_.status == SolverStatus::Completed) {
      output.status = "completed";
      output.schedule = state_.best_schedule;
      return output;
    }

    gen = state_.current_generation;
    local_pop = std::move(population_);
  }
  // state_mutex_ is now RELEASED — get_progress() can respond immediately

  // ---------------------------------------------------------------------------
  // Phase 2: Evolutionary Population Search (GA Step) — no lock held
  // ---------------------------------------------------------------------------
  // SAFETY: input_ and state_.global_viable_domains are immutable after init().
  // init() rejects calls while status == Running, preventing concurrent
  // mutation.

  // 1. Dynamic Parameter Computation (from SolverConfig)
  double g = static_cast<double>(gen);
  double G_max = static_cast<double>(config_.max_generations);

  // Escalating hard violations penalty
  double lambda =
      config_.lambda_initial + (config_.lambda_max - config_.lambda_initial) *
                                   std::pow(g / G_max, config_.lambda_exponent);

  // Geometric cooling temperature
  double T = config_.temperature_initial * std::pow(config_.cooling_rate, g);

  // 2. Tournament Selection (configurable size, using sharing-adjusted energy)
  std::vector<Chromosome> parents;
  parents.reserve(local_pop.size());

  std::uniform_int_distribution<size_t> pop_dist(0, local_pop.size() - 1);
  for (size_t i = 0; i < local_pop.size(); ++i) {
    size_t best = pop_dist(rng_);
    for (uint32_t t = 1; t < config_.tournament_size; ++t) {
      size_t candidate = pop_dist(rng_);
      if (local_pop[candidate].adjusted_energy <
          local_pop[best].adjusted_energy) {
        best = candidate;
      }
    }
    parents.push_back(local_pop[best]);
  }

  // 3. Uniform Crossover
  std::vector<Chromosome> offspring;
  offspring.reserve(local_pop.size());
  std::uniform_real_distribution<double> coin(0.0, 1.0);

  for (size_t i = 0; i < parents.size(); i += 2) {
    size_t idx1 = i;
    size_t idx2 = (i + 1 < parents.size()) ? (i + 1) : i;

    const auto &p1 = parents[idx1];
    const auto &p2 = parents[idx2];

    Chromosome child1 = p1;
    Chromosome child2 = p2;

    for (size_t j = 0; j < p1.genes.size(); ++j) {
      if (coin(rng_) < config_.crossover_probability) {
        child1.genes[j].state = p2.genes[j].state;
        child2.genes[j].state = p1.genes[j].state;
      }
    }

    offspring.push_back(std::move(child1));
    if (i + 1 < parents.size()) {
      offspring.push_back(std::move(child2));
    }
  }

  // 4. Targeted Mutation & Simulated Annealing Local Refinement
  //    SOLVE_002: Parallelize across the thread pool. Each offspring's
  //    evaluation + mutation + SA is independent. Per-thread RNGs avoid
  //    contention on the shared rng_.
  //
  //    Seed per-thread RNGs deterministically from the main RNG to avoid
  //    correlation while preserving reproducibility when the main seed is
  //    fixed.
  std::vector<std::mt19937> thread_rngs(offspring.size());
  for (size_t i = 0; i < offspring.size(); ++i) {
    thread_rngs[i].seed(rng_());
  }

  // Capture read-only references for the parallel lambda
  const auto &fac_prefs = input_.faculty_preferences;
  const auto &sec_prefs = input_.section_preferences;
  const auto &viable_domains = state_.global_viable_domains;
  const auto &timeslot_to_idx = state_.timeslot_to_idx;
  const auto &zobrist_table = state_.zobrist_table;
  const auto &event_to_idx = state_.event_to_idx;
  const double mut_threshold = config_.mutation_threshold;
  const double mut_rate = config_.mutation_rate;
  const uint32_t sa_iters = config_.sa_micro_iterations;

  pool_.parallel_for<size_t>(0, offspring.size(), [&](size_t i) {
    auto &child = offspring[i];
    auto &rng = thread_rngs[i];

    // SOLVE_007: Crossover conflict repair pass before SA refinement
    repair_conflicts(child, viable_domains, timeslot_to_idx, rng);

    // 4.1 Initial energy evaluation
    calculate_unified_energy(child, lambda, fac_prefs, sec_prefs,
                             timeslot_to_idx);

    // 4.2 Targeted Mutation
    mutate_problematic_genes(child, viable_domains, T, mut_threshold, mut_rate,
                             rng);

    // 4.3 Simulated Annealing micro-iterations (Phase 3)
    for (uint32_t sa_iter = 0; sa_iter < sa_iters; ++sa_iter) {
      Chromosome proposed = child;
      mutate_problematic_genes(proposed, viable_domains, T, 0.0, mut_rate, rng);

      calculate_unified_energy(proposed, lambda, fac_prefs, sec_prefs,
                               timeslot_to_idx);

      if (metropolis_acceptance(child.energy, proposed.energy, T, rng)) {
        child = std::move(proposed);
      }
    }

    // SOLVE_003: Compute final Zobrist hash for clone detection
    child.zobrist_hash = compute_zobrist_hash(child, viable_domains,
                                              zobrist_table, event_to_idx);
  });

  // 5. Elitism Survivor Selection (using sharing-adjusted energy)
  size_t best_old_idx = 0;
  for (size_t i = 1; i < local_pop.size(); ++i) {
    if (local_pop[i].adjusted_energy <
        local_pop[best_old_idx].adjusted_energy) {
      best_old_idx = i;
    }
  }
  Chromosome best_overall = local_pop[best_old_idx];

  // Replace worst offspring with best parent (elitism)
  size_t worst_offspring_idx = 0;
  for (size_t i = 1; i < offspring.size(); ++i) {
    if (offspring[i].adjusted_energy >
        offspring[worst_offspring_idx].adjusted_energy) {
      worst_offspring_idx = i;
    }
  }
  offspring[worst_offspring_idx] = std::move(best_overall);

  // ---------------------------------------------------------------------------
  // Phase 3: Commit results under lock (minimal critical section)
  // ---------------------------------------------------------------------------
  {
    std::lock_guard<std::mutex> lock(state_mutex_);

    // Restore population regardless of status (prevents permanent loss)
    population_ = std::move(offspring);

    // Apply fitness sharing to the new population for the next step
    double sigma_share = static_cast<double>(input_.events.size()) *
                         config_.diversity_sharing_radius;
    apply_fitness_sharing(population_, sigma_share);

    if (state_.status == SolverStatus::Running ||
        state_.status == SolverStatus::Ready) {
      state_.current_generation = gen + 1;

      // Find the new best schedule index based on raw energy
      size_t best_new_idx = 0;
      for (size_t i = 1; i < population_.size(); ++i) {
        if (population_[i].energy < population_[best_new_idx].energy) {
          best_new_idx = i;
        }
      }

      const Chromosome &local_best = population_[best_new_idx];
      state_.best_schedule = local_best;
      state_.best_energy = local_best.energy;
      state_.hard_violations = static_cast<uint32_t>(local_best.hard_total);

      output.schedule = local_best;
      output.status = "completed";

      // Evaluate stopping criteria
      if (state_.current_generation >= config_.max_generations) {
        state_.status = SolverStatus::Completed;
      }
    } else {
      output.status = "failed";
      output.error_message = "Solver status changed during execution step.";
    }
  }

  return output;
}

void Solver::start() {
  std::lock_guard<std::mutex> lock(state_mutex_);
  if (state_.status != SolverStatus::Ready &&
      state_.status != SolverStatus::Paused) {
    throw exceptions::SolverNotReadyError(
        "Cannot start solver: not in Ready or Paused state.");
  }

  state_.status = SolverStatus::Running;
  cancel_requested_ = false;
  pause_requested_ = false;

  // Safeguard: Capture a shared pointer to self inside lambda.
  // Guarantees the Solver task cannot be garbage-collected or deleted
  // while the background thread is running!
  auto self = shared_from_this();
  pool_.submit([this, self]() { this->run_background_loop(); });
}

void Solver::pause() {
  std::lock_guard<std::mutex> lock(state_mutex_);
  if (state_.status != SolverStatus::Running) {
    throw exceptions::SolverNotRunningError(
        "Cannot pause solver: not currently running.");
  }
  pause_requested_ = true;
}

void Solver::resume() { start(); }

void Solver::cancel() {
  std::lock_guard<std::mutex> lock(state_mutex_);
  if (state_.status == SolverStatus::Running) {
    cancel_requested_ = true;
  } else if (state_.status == SolverStatus::Paused ||
             state_.status == SolverStatus::Ready) {
    state_.status = SolverStatus::Failed;
    state_.error_message = "Solver execution canceled by user.";
  }
}

void Solver::run_background_loop() {
  while (true) {
    // Check cancel/pause atomics before acquiring the heavy lock.
    // These are relaxed reads — the mutex inside step() provides
    // the full memory fence for state_ consistency.
    if (cancel_requested_.load(std::memory_order_relaxed)) {
      std::lock_guard<std::mutex> lock(state_mutex_);
      state_.status = SolverStatus::Failed;
      state_.error_message = "Solver execution canceled by user.";
      break;
    }
    if (pause_requested_.load(std::memory_order_relaxed)) {
      std::lock_guard<std::mutex> lock(state_mutex_);
      state_.status = SolverStatus::Paused;
      break;
    }

    // step_internal() acquires state_mutex_ internally for the full duration.
    // After it returns, we check the committed status.
    step_internal();

    {
      std::lock_guard<std::mutex> lock(state_mutex_);
      if (state_.status == SolverStatus::Completed ||
          state_.status == SolverStatus::Failed) {
        break;
      }
    }
  }
}

SolverProgress Solver::get_progress() const noexcept {
  std::lock_guard<std::mutex> lock(state_mutex_);
  SolverProgress progress;
  progress.status = state_.status;
  progress.current_generation = state_.current_generation;
  progress.best_energy = state_.best_energy;
  progress.hard_violations = state_.hard_violations;
  progress.best_schedule = state_.best_schedule;
  progress.error_message = state_.error_message;
  return progress;
}

} // namespace kairos
