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
 * @brief Computes hard overlap collisions for each gene in-place and aggregates
 * the total. SOLVE_001: Uses pre-allocated timeslot mapping vectors to avoid
 * O(n²) hash map allocations. TimeslotId.value is the canonical bucket index.
 */
static void calculate_hard_penalties_in_place(Timetable &timetable,
                                              const SolverState &state) {
  // Reset existing penalties
  timetable.hard_total = 0.0;
  for (auto &gene : timetable.assignments) {
    gene.hard_penalty = 0.0;
  }

  // Pre-allocate slot buckets using matrix size
  size_t matrix_size = state.timeslot_overlap_matrix.size();
  timetable.slot_assignments.clear();
  timetable.slot_assignments.resize(matrix_size);
  for (size_t i = 0; i < timetable.assignments.size(); ++i) {
    uint32_t tid = timetable.assignments[i].state.timeslot_id;
    if (tid < matrix_size) {
      timetable.slot_assignments[tid].push_back(i);
    }
  }

  // Check overlaps using overlapping neighborhoods
  for (size_t i = 0; i < timetable.assignments.size(); ++i) {
    auto &gene_a = timetable.assignments[i];
    uint32_t tid_a = gene_a.state.timeslot_id;
    if (tid_a >= matrix_size) {
      continue;
    }

    auto it = state.overlapping_timeslots.find(TimeslotId(tid_a));
    if (it == state.overlapping_timeslots.end()) {
      continue;
    }

    for (TimeslotId tid_b : it->second) {
      uint32_t tb = static_cast<uint32_t>(tid_b);
      if (tb >= matrix_size) {
        continue;
      }
      for (size_t idx_b : timetable.slot_assignments[tb]) {
        if (i < idx_b) { // Avoid self-comparison and double-counting
          auto &gene_b = timetable.assignments[idx_b];
          if (gene_a.overlaps(gene_b, state.timeslot_overlap_matrix)) {
            gene_a.hard_penalty += 1.0;
            gene_b.hard_penalty += 1.0;
          }
        }
      }
    }
  }

  // Check instructor max teaching units overload (hard penalty when max_units > 0)
  if (!state.instructor_max_units.empty()) {
    std::unordered_map<uint32_t, uint32_t> instructor_loads;
    for (const auto &gene : timetable.assignments) {
      uint32_t ev_units = (gene.event.units > 0) ? gene.event.units : 3;
      instructor_loads[gene.state.instructor_id] += ev_units;
    }
    for (auto &gene : timetable.assignments) {
      uint32_t iid = gene.state.instructor_id;
      auto cap_it = state.instructor_max_units.find(iid);
      if (cap_it != state.instructor_max_units.end() && cap_it->second > 0) {
        uint32_t load = instructor_loads[iid];
        if (load > cap_it->second) {
          double overload_ratio =
              static_cast<double>(load - cap_it->second) /
              static_cast<double>(cap_it->second);
          gene.hard_penalty += 1.0 + overload_ratio;
        }
      }
    }
  }

  for (const auto &gene : timetable.assignments) {
    timetable.hard_total += gene.hard_penalty;
  }

  timetable.hard_penalties_valid = true;
}

/**
 * @brief Updates an assignment's state coordinate in a timetable incrementally,
 * keeping slot_assignments, individual hard penalties, and hard_total in sync.
 * This is an O(k) operation where k is the average number of assignments in a
 * timeslot.
 */
static void update_timetable_assignment(Timetable &timetable, size_t gene_idx,
                                        const StateCoord &new_state,
                                        const SolverState &state) {
  // If not already initialized, perform full initialization first
  if (!timetable.hard_penalties_valid) {
    calculate_hard_penalties_in_place(timetable, state);
  }

  auto &gene = timetable.assignments[gene_idx];
  StateCoord old_state = gene.state;
  if (old_state == new_state) {
    return;
  }

  uint32_t old_tid = old_state.timeslot_id;
  uint32_t new_tid = new_state.timeslot_id;
  size_t matrix_size = state.timeslot_overlap_matrix.size();

  // 1. Subtract overlaps from the old timeslot neighborhood
  if (old_tid < matrix_size) {
    auto neighbor_it = state.overlapping_timeslots.find(TimeslotId(old_tid));
    if (neighbor_it != state.overlapping_timeslots.end()) {
      for (TimeslotId neighbor_tid : neighbor_it->second) {
        uint32_t tb = static_cast<uint32_t>(neighbor_tid);
        if (tb >= matrix_size) {
          continue;
        }
        auto &vec = timetable.slot_assignments[tb];
        for (size_t other_idx : vec) {
          if (other_idx == gene_idx) {
            continue;
          }
          auto &other = timetable.assignments[other_idx];
          if (other.overlaps(gene.event, old_state,
                             state.timeslot_overlap_matrix)) {
            other.hard_penalty = std::max(0.0, other.hard_penalty - 1.0);
            gene.hard_penalty = std::max(0.0, gene.hard_penalty - 1.0);
            timetable.hard_total = std::max(0.0, timetable.hard_total - 2.0);
          }
        }
      }
    }
    // Remove gene_idx from slot_assignments[old_tid]
    auto &vec = timetable.slot_assignments[old_tid];
    vec.erase(std::remove(vec.begin(), vec.end(), gene_idx), vec.end());
  }

  // Update state
  gene.state = new_state;

  // 2. Add overlaps in the new timeslot neighborhood
  if (new_tid < matrix_size) {
    timetable.slot_assignments[new_tid].push_back(gene_idx);

    auto neighbor_it = state.overlapping_timeslots.find(TimeslotId(new_tid));
    if (neighbor_it != state.overlapping_timeslots.end()) {
      for (TimeslotId neighbor_tid : neighbor_it->second) {
        uint32_t tb = static_cast<uint32_t>(neighbor_tid);
        if (tb >= matrix_size) {
          continue;
        }
        auto &vec = timetable.slot_assignments[tb];
        for (size_t other_idx : vec) {
          if (other_idx == gene_idx) {
            continue;
          }
          auto &other = timetable.assignments[other_idx];
          if (gene.overlaps(other, state.timeslot_overlap_matrix)) {
            other.hard_penalty += 1.0;
            gene.hard_penalty += 1.0;
            timetable.hard_total += 2.0;
          }
        }
      }
    }
  }
}

/**
 * @brief Computes soft preference penalty for a single gene assignment.
 */
static double calculate_soft_preference_penalty(
    const Assignment &gene, const SchedulePreferences &preferences,
    const std::unordered_map<TimeslotId, Timeslot> &timeslots_map) {
  uint32_t timeslot = gene.state.timeslot_id;
  const auto &ts = timeslots_map.at(TimeslotId(timeslot));
  uint32_t day = ts.day_of_week;
  uint32_t slot = ts.slot_index;

  double day_rating = 1.0; // Default to neutral/most preferred if not found
  auto day_it = preferences.day_preferences.find(day);
  if (day_it != preferences.day_preferences.end()) {
    day_rating = day_it->second;
  }

  double slot_rating = 1.0;
  auto slot_it = preferences.slot_preferences.find(slot);
  if (slot_it != preferences.slot_preferences.end()) {
    slot_rating = slot_it->second;
  }

  double day_penalty = 1.0 - day_rating;
  double slot_penalty = 1.0 - slot_rating;

  // Weighted soft aggregation
  return (day_penalty * preferences.day_weight) +
         (slot_penalty * preferences.slot_weight);
}

namespace {

struct DaySlotGrid {
  bool slots[7][12] = {};
  uint32_t active_count[7] = {};
  uint32_t min_active[7] = {99, 99, 99, 99, 99, 99, 99};
  uint32_t max_active[7] = {0, 0, 0, 0, 0, 0, 0};
  uint32_t min_active_day = 99;
  uint32_t max_active_day = 0;
  bool has_any_day = false;
  std::vector<std::pair<uint32_t, uint32_t>> day_room_slots[7];

  void record(uint32_t day, uint32_t slot, uint32_t room_id, bool track_rooms) {
    if (day >= 7 || slot >= 12) {
      return;
    }
    if (!has_any_day) {
      min_active_day = day;
      max_active_day = day;
      has_any_day = true;
    } else {
      min_active_day = std::min(min_active_day, day);
      max_active_day = std::max(max_active_day, day);
    }
    if (!slots[day][slot]) {
      slots[day][slot] = true;
      active_count[day]++;
      min_active[day] = std::min(min_active[day], slot);
      max_active[day] = std::max(max_active[day], slot);
    }
    if (track_rooms) {
      day_room_slots[day].emplace_back(slot, room_id);
    }
  }
};

struct GridCompactnessStats {
  double intra_day_gaps = 0.0;
  uint32_t dead_days = 0;
  uint32_t room_switches = 0;
};

static GridCompactnessStats evaluate_grid_compactness(
    DaySlotGrid &grid, const bool active_operating_days[7],
    const bool check_room_switches) {
  GridCompactnessStats stats;

  for (int day = 0; day < 7; ++day) {
    if (grid.active_count[day] > 1) {
      stats.intra_day_gaps +=
          (grid.max_active[day] - grid.min_active[day] + 1) -
          grid.active_count[day];
    }
    if (check_room_switches && grid.day_room_slots[day].size() > 1) {
      auto &vec = grid.day_room_slots[day];
      std::sort(vec.begin(), vec.end(),
                [](const auto &a, const auto &b) { return a.first < b.first; });
      for (size_t idx = 1; idx < vec.size(); ++idx) {
        if (vec[idx].second != vec[idx - 1].second) {
          stats.room_switches++;
        }
      }
    }
  }

  if (grid.has_any_day && grid.min_active_day < grid.max_active_day) {
    for (uint32_t d = grid.min_active_day + 1; d < grid.max_active_day; ++d) {
      if (active_operating_days[d] && grid.active_count[d] == 0) {
        stats.dead_days++;
      }
    }
  }

  return stats;
}

} // namespace

/**
 * @brief Computes unified energy U(w, g) = lambda(g)*H(w) + Sum(k_n * S_n(w))
 *
 * SOLVE_006: Gap, dead-day, and room-switch penalties are computed inline via
 * single-pass cohort and instructor 7x12 occupancy grids.
 */
static void calculate_unified_energy(
    Timetable &timetable, const double lambda_coefficient,
    const std::unordered_map<InstructorId, SchedulePreferences>
        &instructor_preferences,
    const std::unordered_map<CohortId, SchedulePreferences> &cohort_preferences,
    const SolverState &state, const SolverConfig &config) {
  // 1. Compute hard overlap & max-unit overload penalties
  calculate_hard_penalties_in_place(timetable, state);

  // 2. Reset soft totals
  timetable.soft_total = 0.0;

  // 3. Build cohort & instructor grids AND compute per-gene soft penalties in a
  // single pass
  std::unordered_map<uint32_t, DaySlotGrid> cohort_grids;
  std::unordered_map<uint32_t, DaySlotGrid> inst_grids;
  std::unordered_map<uint32_t, uint32_t> inst_loads;

  for (auto &gene : timetable.assignments) {
    gene.soft_penalty = 0.0;

    uint32_t coh_val = gene.event.cohort_id;
    uint32_t ins_val = gene.state.instructor_id;
    uint32_t timeslot = gene.state.timeslot_id;

    const auto &ts = state.timeslots_map.at(TimeslotId(timeslot));
    cohort_grids[coh_val].record(ts.day_of_week, ts.slot_index,
                                 static_cast<uint32_t>(gene.state.room_id),
                                 config.room_stability_weight > 0.0);

    if (!instructor_preferences.empty()) {
      inst_grids[ins_val].record(ts.day_of_week, ts.slot_index, 0, false);
    }

    if (config.instructor_workload_balance_weight > 0.0) {
      uint32_t ev_units = (gene.event.units > 0) ? gene.event.units : 3;
      inst_loads[ins_val] += ev_units;
    }

    // Instructor soft preferences
    auto ins_it = instructor_preferences.find(gene.state.instructor_id);
    if (ins_it != instructor_preferences.end()) {
      gene.soft_penalty +=
          calculate_soft_preference_penalty(gene, ins_it->second,
                                            state.timeslots_map) *
          config.instructor_preference_weight;
    }

    // Cohort soft preferences
    auto coh_it = cohort_preferences.find(gene.event.cohort_id);
    if (coh_it != cohort_preferences.end()) {
      gene.soft_penalty +=
          calculate_soft_preference_penalty(gene, coh_it->second,
                                            state.timeslots_map) *
          config.cohort_preference_weight;
    }

    // Dynamic aggregated score mapping:
    // If hard violation exists: score is 1.0 + hard_penalty/10.0
    // Otherwise: score is soft_penalty
    if (gene.hard_penalty > 0.0) {
      gene.aggregate_penalty = 1.0 + (gene.hard_penalty / 10.0);
    } else {
      gene.aggregate_penalty = gene.soft_penalty;
    }

    timetable.soft_total += gene.soft_penalty;
  }

  // 4. Evaluate cohort idle gaps, dead days, and same-day room stability
  for (auto &[coh_id, grid] : cohort_grids) {
    auto stats = evaluate_grid_compactness(
        grid, state.active_operating_days, config.room_stability_weight > 0.0);

    double gap_scale = 1.0;
    double dead_days_scale = 0.0;
    auto coh_it = cohort_preferences.find(CohortId(coh_id));
    if (coh_it != cohort_preferences.end()) {
      gap_scale =
          coh_it->second.gap_weight * coh_it->second.gap_minimization_desire;
      dead_days_scale =
          coh_it->second.gap_weight * coh_it->second.dead_days_desire;
    }

    timetable.soft_total +=
        stats.intra_day_gaps * gap_scale * config.cohort_gap_weight;
    if (stats.dead_days > 0 && dead_days_scale > 0.0) {
      timetable.soft_total += static_cast<double>(stats.dead_days) *
                              dead_days_scale * config.cohort_gap_weight;
    }
    if (stats.room_switches > 0) {
      timetable.soft_total +=
          static_cast<double>(stats.room_switches) * config.room_stability_weight;
    }
  }

  // 5. Evaluate instructor intra-day idle gaps & dead days when configured
  if (!instructor_preferences.empty() &&
      config.instructor_preference_weight > 0.0) {
    for (auto &[iid, grid] : inst_grids) {
      auto ins_it = instructor_preferences.find(InstructorId(iid));
      if (ins_it == instructor_preferences.end()) {
        continue;
      }
      const auto &pref = ins_it->second;
      if (pref.gap_minimization_desire <= 0.0 && pref.dead_days_desire <= 0.0) {
        continue;
      }
      auto stats = evaluate_grid_compactness(
          grid, state.active_operating_days, false);
      if (stats.intra_day_gaps > 0.0 && pref.gap_minimization_desire > 0.0) {
        timetable.soft_total +=
            stats.intra_day_gaps *
            (pref.gap_weight * pref.gap_minimization_desire) *
            config.instructor_preference_weight;
      }
      if (stats.dead_days > 0 && pref.dead_days_desire > 0.0) {
        timetable.soft_total +=
            static_cast<double>(stats.dead_days) *
            (pref.gap_weight * pref.dead_days_desire) *
            config.instructor_preference_weight;
      }
    }
  }

  // 6. Evaluate instructor workload balance (std deviation of unit loads)
  if (config.instructor_workload_balance_weight > 0.0 &&
      state.instructor_max_units.size() > 1) {
    double total_units = 0.0;
    for (const auto &[iid, _cap] : state.instructor_max_units) {
      auto it = inst_loads.find(iid);
      if (it != inst_loads.end()) {
        total_units += static_cast<double>(it->second);
      }
    }
    double n_inst = static_cast<double>(state.instructor_max_units.size());
    double mean = total_units / n_inst;
    double sq_diff_sum = 0.0;
    for (const auto &[iid, _cap] : state.instructor_max_units) {
      auto it = inst_loads.find(iid);
      double load =
          (it != inst_loads.end()) ? static_cast<double>(it->second) : 0.0;
      double diff = load - mean;
      sq_diff_sum += diff * diff;
    }
    double std_dev = std::sqrt(sq_diff_sum / n_inst);
    timetable.soft_total +=
        std_dev * config.instructor_workload_balance_weight;
  }

  // 6. Unified energy calculation
  timetable.energy =
      (lambda_coefficient * timetable.hard_total) + timetable.soft_total;
}

/**
 * @brief Surgical mutation targeting the worst-offending assignments.
 * SOLVE_005: Mutate the top-k worst assignments dynamically based on penalty
 * and adaptive rate.
 */
static void mutate_problematic_genes(
    Timetable &timetable,
    const std::unordered_map<EventId, std::vector<StateCoord>>
        &global_viable_domains,
    const double temperature, const double mutation_threshold,
    const double base_mutation_rate, const SolverState &state,
    std::mt19937 &rng) {
  if (timetable.assignments.empty()) {
    return;
  }

  // 1. Collect and sort unpinned eligible gene indices by penalty descending
  std::vector<size_t> indices;
  indices.reserve(timetable.assignments.size());
  for (size_t i = 0; i < timetable.assignments.size(); ++i) {
    if (!timetable.assignments[i].event.is_pinned) {
      indices.push_back(i);
    }
  }
  if (indices.empty()) {
    return;
  }
  std::sort(indices.begin(), indices.end(), [&](size_t a, size_t b) {
    return timetable.assignments[a].aggregate_penalty >
           timetable.assignments[b].aggregate_penalty;
  });

  // SA single-gene neighborhood mode when base_mutation_rate <= 0.0
  if (base_mutation_rate <= 0.0) {
    size_t hotspot_count = 0;
    while (hotspot_count < indices.size() &&
           timetable.assignments[indices[hotspot_count]].aggregate_penalty >
               0.0 &&
           timetable.assignments[indices[hotspot_count]].aggregate_penalty >=
               mutation_threshold) {
      hotspot_count++;
    }

    // Blend hotspot targeting with full-chromosome exploration so room switches,
    // gaps, dead days, and workload balance continue optimizing even when
    // per-gene preference penalties are 0 or tied across events.
    std::uniform_real_distribution<double> coin(0.0, 1.0);
    size_t pool_limit = indices.size();
    if (hotspot_count > 0 && coin(rng) < 0.5) {
      size_t quarter = std::max<size_t>(4, indices.size() / 4);
      pool_limit = std::min(quarter, hotspot_count);
    }

    std::uniform_int_distribution<size_t> pick_dist(0, pool_limit - 1);
    size_t idx = indices[pick_dist(rng)];
    const auto &gene = timetable.assignments[idx];
    auto domain_it = global_viable_domains.find(gene.event.event_id);
    if (domain_it != global_viable_domains.end() &&
        !domain_it->second.empty()) {
      std::uniform_int_distribution<size_t> dist(0,
                                                 domain_it->second.size() - 1);
      update_timetable_assignment(timetable, idx, domain_it->second[dist(rng)],
                                  state);
    }
    return;
  }

  // 2. Adaptive rate scaling: double the rate if we have hard violations to
  // escape local optima aggressively
  double adaptive_rate = base_mutation_rate;
  if (timetable.hard_total > 0.0) {
    adaptive_rate *= 2.0;
  }

  size_t k = std::max<size_t>(
      1, static_cast<size_t>(timetable.assignments.size() * adaptive_rate));
  size_t limit = std::min(k, indices.size());

  // 3. Mutate top-k worst assignments that exceed threshold
  for (size_t i = 0; i < limit; ++i) {
    size_t idx = indices[i];
    auto &gene = timetable.assignments[idx];
    if (gene.aggregate_penalty < mutation_threshold) {
      break;
    }

    auto domain_it = global_viable_domains.find(gene.event.event_id);
    if (domain_it != global_viable_domains.end() &&
        !domain_it->second.empty()) {
      std::uniform_int_distribution<size_t> dist(0,
                                                 domain_it->second.size() - 1);
      size_t random_idx = dist(rng);
      update_timetable_assignment(timetable, idx, domain_it->second[random_idx],
                                  state);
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
    const Timetable &chrom,
    const std::unordered_map<EventId, std::vector<StateCoord>> &viable_domains,
    const std::vector<std::vector<uint64_t>> &zobrist_table,
    const std::unordered_map<EventId, size_t> &event_to_idx) {
  uint64_t hash = 0;
  for (size_t i = 0; i < chrom.assignments.size(); ++i) {
    const auto &gene = chrom.assignments[i];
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
static double hamming_distance(const Timetable &a, const Timetable &b) {
  double dist = 0.0;
  for (size_t i = 0; i < a.assignments.size() && i < b.assignments.size();
       ++i) {
    if (a.assignments[i].state != b.assignments[i].state) {
      dist += 1.0;
    }
  }
  return dist;
}

/**
 * @brief Applies niche-sharing penalty to compress fitness scores of similar
 * chromosomes.
 */
static void apply_fitness_sharing(std::vector<Timetable> &population,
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
 * SOLVE_007: Checks assignments with hard violations and samples alternative
 * domain choices to reduce/eliminate collisions.
 */
static void repair_conflicts(
    Timetable &child,
    const std::unordered_map<EventId, std::vector<StateCoord>> &viable_domains,
    const SolverState &state, std::mt19937 &rng) {
  // 1. Calculate initial hard penalties for the child
  calculate_hard_penalties_in_place(child, state);

  std::unordered_map<uint32_t, uint32_t> inst_loads;
  if (!state.instructor_max_units.empty()) {
    for (const auto &g : child.assignments) {
      uint32_t ev_units = (g.event.units > 0) ? g.event.units : 3;
      inst_loads[g.state.instructor_id] += ev_units;
    }
  }

  // 2. Iterate and resolve assignments with hard violations
  for (size_t gene_idx = 0; gene_idx < child.assignments.size(); ++gene_idx) {
    auto &gene = child.assignments[gene_idx];
    if (gene.event.is_pinned) {
      continue;
    }
    if (gene.hard_penalty > 0.0) {
      auto it_domain = viable_domains.find(gene.event.event_id);
      if (it_domain == viable_domains.end() || it_domain->second.empty())
        continue;
      const auto &domain = it_domain->second;

      // Sample up to 16 alternative candidate states randomly from the domain
      size_t attempts = std::min<size_t>(16, domain.size());
      std::uniform_int_distribution<size_t> dist(0, domain.size() - 1);

      uint32_t ev_units = (gene.event.units > 0) ? gene.event.units : 3;
      uint32_t cur_iid = gene.state.instructor_id;
      StateCoord best_state = gene.state;
      double best_penalty = gene.hard_penalty;

      for (size_t a = 0; a < attempts; ++a) {
        StateCoord candidate = domain[dist(rng)];
        if (candidate == gene.state)
          continue;

        // Calculate potential collisions for this candidate state in
        // overlapping slots
        double collisions = 0.0;
        uint32_t cid = candidate.timeslot_id;
        size_t matrix_size = state.timeslot_overlap_matrix.size();
        if (cid < matrix_size) {
          auto neighbor_it = state.overlapping_timeslots.find(TimeslotId(cid));
          if (neighbor_it != state.overlapping_timeslots.end()) {
            for (TimeslotId neighbor_tid : neighbor_it->second) {
              uint32_t tb = static_cast<uint32_t>(neighbor_tid);
              if (tb >= matrix_size) {
                continue;
              }
              for (size_t other_idx : child.slot_assignments[tb]) {
                if (other_idx == gene_idx)
                  continue;
                const auto &other = child.assignments[other_idx];
                if (other.overlaps(gene.event, candidate,
                                   state.timeslot_overlap_matrix)) {
                  collisions += 1.0;
                }
              }
            }
          }
        }

        // Include instructor max_units overload penalty in candidate cost
        if (!state.instructor_max_units.empty()) {
          uint32_t cand_iid = candidate.instructor_id;
          auto cap_it = state.instructor_max_units.find(cand_iid);
          if (cap_it != state.instructor_max_units.end() &&
              cap_it->second > 0) {
            uint32_t load = inst_loads[cand_iid];
            if (cand_iid != cur_iid) {
              load += ev_units;
            }
            if (load > cap_it->second) {
              collisions += 1.0 + static_cast<double>(load - cap_it->second) /
                                      static_cast<double>(cap_it->second);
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
        if (!state.instructor_max_units.empty()) {
          if (inst_loads[cur_iid] >= ev_units) {
            inst_loads[cur_iid] -= ev_units;
          }
          inst_loads[best_state.instructor_id] += ev_units;
        }
        // Incrementally update the timetable assignment state
        update_timetable_assignment(child, gene_idx, best_state, state);
      }
    }
  }
}

// -----------------------------------------------------------------------------
// SolverProgress and SolverState Member Implementations
// -----------------------------------------------------------------------------

SolverProgress::SolverProgress(const SolverState &state)
    : status(state.status), current_generation(state.current_generation),
      best_energy(state.best_energy), hard_violations(state.hard_violations),
      best_schedule(state.best_schedule), error_message(state.error_message),
      stagnation(state.stagnation) {}

void SolverState::guard_init() const {
  if (status == SolverStatus::Running) {
    throw exceptions::SolverRunningError(
        "Cannot re-initialize while solver is running. Cancel first.");
  }
}

void SolverState::guard_start() const {
  if (status != SolverStatus::Ready && status != SolverStatus::Paused) {
    throw exceptions::SolverNotReadyError(
        "Cannot start solver: not in Ready or Paused state.");
  }
}

void SolverState::guard_pause() const {
  if (status != SolverStatus::Running) {
    throw exceptions::SolverNotRunningError(
        "Cannot pause solver: not currently running.");
  }
}

void SolverState::guard_step() const {
  if (status == SolverStatus::Uninitialized) {
    throw exceptions::SolverUninitializedError(
        "API usage error: Solver is uninitialized. Please call init() before "
        "step().");
  }
  if (status == SolverStatus::Failed) {
    throw exceptions::SolvabilityConflictError(error_message);
  }
  if (status == SolverStatus::Running) {
    throw exceptions::SolverRunningError(
        "Cannot call step() while solver is running in the background.");
  }
}

void SolverState::reset() { *this = SolverState{}; }

void SolverState::fail(const std::string &msg) {
  status = SolverStatus::Failed;
  error_message = msg;
}

void SolverState::init(const SolverInput &input) {
  // 1. Populate timeslots_map, operating days, and instructor unit limits
  timeslots_map.clear();
  for (int d = 0; d < 7; ++d) {
    active_operating_days[d] = false;
  }
  for (const auto &t : input.timeslots) {
    timeslots_map[t.id] = t;
    if (t.day_of_week < 7) {
      active_operating_days[t.day_of_week] = true;
    }
  }
  instructor_max_units.clear();
  for (const auto &[iid, inst] : input.instructors) {
    instructor_max_units[static_cast<uint32_t>(iid)] = inst.max_units;
  }

  // 2. Precompute the overlap matrix and neighboring sets
  timeslot_overlap_matrix.clear();
  uint32_t max_tid = 0;
  for (const auto &t : input.timeslots) {
    if (static_cast<uint32_t>(t.id) > max_tid) {
      max_tid = static_cast<uint32_t>(t.id);
    }
  }
  size_t matrix_size = max_tid + 1;
  timeslot_overlap_matrix.resize(matrix_size,
                                 std::vector<bool>(matrix_size, false));
  overlapping_timeslots.clear();

  for (const auto &t1 : input.timeslots) {
    std::vector<TimeslotId> neighbors;
    for (const auto &t2 : input.timeslots) {
      if (t1.overlaps(t2)) {
        timeslot_overlap_matrix[t1.id][t2.id] = true;
        neighbors.push_back(t2.id);
      }
    }
    overlapping_timeslots[t1.id] = std::move(neighbors);
  }

  // 3. Generate domains
  generate_viable_domains(input);

  // 4. Record timeslot count (canonical IDs are 0..N-1)
  num_timeslots = input.timeslots.size();

  // 5. Precompute Zobrist table and event index mapping
  zobrist_table.clear();
  event_to_idx.clear();
  std::mt19937_64 rng_64(std::random_device{}());
  for (size_t i = 0; i < input.events.size(); ++i) {
    const auto &event = input.events[i];
    event_to_idx[event.event_id] = i;

    const auto &domain = global_viable_domains.at(event.event_id);
    std::vector<uint64_t> event_states(domain.size());
    for (size_t d = 0; d < domain.size(); ++d) {
      event_states[d] = rng_64();
    }
    zobrist_table.push_back(std::move(event_states));
  }
}

void SolverState::generate_viable_domains(const SolverInput &input) {
  // 1. Generate all_possible_coordinates (Cartesian product) using
  // input.timeslots directly
  all_possible_coordinates.clear();
  all_possible_coordinates.reserve(input.timeslots.size() * input.rooms.size() *
                                   input.instructors.size());
  for (const auto &t : input.timeslots) {
    for (const auto &[rid, _] : input.rooms) {
      for (const auto &[ins_id, _] : input.instructors) {
        all_possible_coordinates.push_back(StateCoord{t.id, rid, ins_id});
      }
    }
  }

  // 2. Precompute global_viable_domains using direct filtered construction
  global_viable_domains.clear();
  global_viable_domains.reserve(input.events.size());
  for (const auto &event : input.events) {
    std::vector<StateCoord> viable;

    if (event.is_pinned) {
      // If pinned, the domain is strictly restricted to the pinned state
      viable.push_back(event.pinned_state);
    } else {
      ModalityId mod_id = input.subject_modalities.at(event.subject_id);

      // Filter by Qualified Instructor
      for (const auto &[ins_id, ins] : input.instructors) {
        if (!ins.is_qualified(event.subject_id)) {
          continue;
        }

        // Filter by Instructor Availability
        for (TimeslotId tid : ins.availabilities) {

          // Filter by Room Compatibility and Availability
          for (const auto &[rid, rm] : input.rooms) {
            if (rm.is_compatible(mod_id) && rm.is_available(tid)) {
              viable.push_back(StateCoord{tid, rid, ins_id});
            }
          }
        }
      }
    }

    // High-Agency Solvability Check: Fail-fast if an event has 0 viable options
    if (viable.empty()) {
      throw exceptions::SolvabilityConflictError(
          "Solvability conflict: Event ID " + std::to_string(event.event_id) +
          " (Subject: " + std::to_string(event.subject_id) +
          ") has 0 viable timeslot/room/instructor combinations due to strict "
          "unary constraints.");
    }

    global_viable_domains[event.event_id] = std::move(viable);
  }
}

// -----------------------------------------------------------------------------
// 2. Solver Lifecycle Member Implementations
// -----------------------------------------------------------------------------

void Solver::init(const SolverInput &input, const SolverConfig &config) {
  std::lock_guard<std::mutex> lock(state_mutex_);

  state_.guard_init();
  state_.reset();
  input_ = input;
  config_ = config;

  try {
    input.validate();
    state_.init(input);
  } catch (const std::exception &e) {
    state_.fail(e.what());
    throw;
  }

  // 5. Initialize evolutionary population
  population_.clear();
  population_.resize(config_.population_size);

  for (size_t i = 0; i < population_.size(); ++i) {
    auto &chrom = population_[i];
    chrom.assignments.clear();
    chrom.assignments.reserve(input_.events.size());
    for (const auto &event : input_.events) {
      Assignment gene;
      gene.event = event;

      // Seed candidate 0 with starting states if available
      if (i == 0 && event.has_starting_state) {
        gene.state = event.starting_state;
      } else {
        // Assign a random viable starting coordinate
        const auto &domain = state_.global_viable_domains.at(event.event_id);
        std::uniform_int_distribution<size_t> dist(0, domain.size() - 1);
        gene.state = domain[dist(rng_)];
      }

      chrom.assignments.push_back(std::move(gene));
    }

    repair_conflicts(chrom, state_.global_viable_domains, state_, rng_);

    // Calculate initial energy with starting lambda
    calculate_unified_energy(chrom, config_.lambda_initial,
                             input_.instructor_preferences,
                             input_.cohort_preferences, state_, config_);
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
  state_.stagnation = 0;
  // Transition to Ready state
  state_.status = SolverStatus::Ready;
}

SolverOutput Solver::step() {
  std::vector<Timetable> local_pop;
  uint32_t gen;
  {
    std::lock_guard<std::mutex> lock(state_mutex_);
    state_.guard_step();

    if (state_.status == SolverStatus::Completed) {
      SolverOutput output;
      output.status = "completed";
      output.schedule = state_.best_schedule;
      return output;
    }

    gen = state_.current_generation;
    local_pop = std::move(population_);
  }
  return step_internal(std::move(local_pop), gen);
}

SolverOutput Solver::step_internal(std::vector<Timetable> &&local_pop,
                                   uint32_t gen) {
  SolverOutput output;

  // ---------------------------------------------------------------------------
  // Phase 1: Evolutionary Population Search (GA Step) — no lock held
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
  std::vector<Timetable> parents;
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
  std::vector<Timetable> offspring;
  offspring.reserve(local_pop.size());
  std::uniform_real_distribution<double> coin(0.0, 1.0);

  for (size_t i = 0; i < parents.size(); i += 2) {
    size_t idx1 = i;
    size_t idx2 = (i + 1 < parents.size()) ? (i + 1) : i;

    const auto &p1 = parents[idx1];
    const auto &p2 = parents[idx2];

    Timetable child1 = p1;
    Timetable child2 = p2;

    bool changed = false;
    for (size_t j = 0; j < p1.assignments.size(); ++j) {
      if (coin(rng_) < config_.crossover_probability) {
        child1.assignments[j].state = p2.assignments[j].state;
        child2.assignments[j].state = p1.assignments[j].state;
        changed = true;
      }
    }

    if (changed) {
      child1.hard_penalties_valid = false;
      child2.hard_penalties_valid = false;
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
  const auto &ins_prefs = input_.instructor_preferences;
  const auto &coh_prefs = input_.cohort_preferences;
  const auto &viable_domains = state_.global_viable_domains;
  const auto &state = state_;
  const auto &zobrist_table = state_.zobrist_table;
  const auto &event_to_idx = state_.event_to_idx;
  const double mut_threshold = config_.mutation_threshold;
  const double mut_rate = config_.mutation_rate;
  const uint32_t sa_iters = config_.sa_micro_iterations;
  const SolverConfig &cfg = config_;

  pool_.parallel_for<size_t>(0, offspring.size(), [&](size_t i) {
    auto &child = offspring[i];
    auto &rng = thread_rngs[i];

    // SOLVE_007: Crossover conflict repair pass before SA refinement
    repair_conflicts(child, viable_domains, state, rng);

    // 4.1 Initial energy evaluation
    calculate_unified_energy(child, lambda, ins_prefs, coh_prefs, state, cfg);

    // 4.2 Targeted Mutation (only shake unconditionally when conflicts remain or SA disabled)
    if (child.hard_total > 0.0 || sa_iters == 0) {
      mutate_problematic_genes(child, viable_domains, T, mut_threshold,
                               mut_rate, state, rng);
      if (child.hard_total > 0.0) {
        repair_conflicts(child, viable_domains, state, rng);
      }
      calculate_unified_energy(child, lambda, ins_prefs, coh_prefs, state, cfg);
    }

    // 4.3 Simulated Annealing micro-iterations (Phase 3 single-gene moves)
    for (uint32_t sa_iter = 0; sa_iter < sa_iters; ++sa_iter) {
      Timetable proposed = child;
      mutate_problematic_genes(proposed, viable_domains, T, 0.0, 0.0, state,
                               rng);

      calculate_unified_energy(proposed, lambda, ins_prefs, coh_prefs, state,
                               cfg);

      if (metropolis_acceptance(child.energy, proposed.energy, T, rng)) {
        child = std::move(proposed);
      }
    }

    // SOLVE_003: Compute final Zobrist hash for clone detection
    child.zobrist_hash = compute_zobrist_hash(child, viable_domains,
                                              zobrist_table, event_to_idx);
  });

  // 5. Elitism Survivor Selection (always preserve lowest RAW energy parent)
  size_t best_old_idx = 0;
  for (size_t i = 1; i < local_pop.size(); ++i) {
    if (local_pop[i].energy < local_pop[best_old_idx].energy) {
      best_old_idx = i;
    }
  }
  Timetable best_overall = local_pop[best_old_idx];
  // Re-evaluate surviving parent at current generation lambda so energy is consistent
  calculate_unified_energy(best_overall, lambda, ins_prefs, coh_prefs, state_,
                           config_);

  // Replace worst offspring (highest raw energy) with best parent
  size_t worst_offspring_idx = 0;
  for (size_t i = 1; i < offspring.size(); ++i) {
    if (offspring[i].energy > offspring[worst_offspring_idx].energy) {
      worst_offspring_idx = i;
    }
  }
  offspring[worst_offspring_idx] = std::move(best_overall);

  // ---------------------------------------------------------------------------
  // Phase 2: Commit results under lock (minimal critical section)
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

      const Timetable &local_best = population_[best_new_idx];

      bool hard_improved =
          local_best.hard_total < state_.best_schedule.hard_total;
      bool soft_improved =
          local_best.soft_total < state_.best_schedule.soft_total - 1e-6;

      bool reset_stagnation = false;
      if (hard_improved) {
        reset_stagnation = true;
      } else if (soft_improved) {
        if (!config_.stagnate_on_hard_only || local_best.hard_total == 0.0) {
          reset_stagnation = true;
        }
      }

      if (reset_stagnation) {
        state_.stagnation = 0;
      } else {
        state_.stagnation++;
      }

      state_.best_schedule = local_best;
      state_.best_energy = local_best.energy;
      state_.hard_violations = static_cast<uint32_t>(local_best.hard_total);

      output.schedule = local_best;
      output.status = "completed";

      // Evaluate stopping criteria
      if (state_.current_generation >= config_.max_generations) {
        state_.status = SolverStatus::Completed;
      } else if (config_.stagnation_limit > 0 &&
                 state_.stagnation >= config_.stagnation_limit) {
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
    std::vector<Timetable> local_pop;
    uint32_t gen;
    {
      std::lock_guard<std::mutex> lock(state_mutex_);

      if (cancel_requested_.load(std::memory_order_relaxed)) {
        state_.status = SolverStatus::Failed;
        state_.error_message = "Solver execution canceled by user.";
        break;
      }
      if (pause_requested_.load(std::memory_order_relaxed)) {
        state_.status = SolverStatus::Paused;
        break;
      }

      // Exit loop if status is Completed or Failed from external control or
      // previous step
      if (state_.status == SolverStatus::Completed ||
          state_.status == SolverStatus::Failed) {
        break;
      }

      gen = state_.current_generation;
      local_pop = std::move(population_);
    }

    step_internal(std::move(local_pop), gen);

    {
      std::lock_guard<std::mutex> lock(state_mutex_);
      if (state_.status == SolverStatus::Completed ||
          state_.status == SolverStatus::Failed ||
          state_.status == SolverStatus::Paused) {
        break;
      }
    }
  }
}

SolverProgress Solver::get_progress() const noexcept {
  std::lock_guard<std::mutex> lock(state_mutex_);
  return SolverProgress(state_);
}

} // namespace kairos
