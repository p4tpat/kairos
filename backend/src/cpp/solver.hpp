#pragma once

#include "solver-io.hpp"
#include "thread-pool.hpp"
#include <atomic>
#include <mutex>

namespace kairos {

enum class SolverStatus {
  Uninitialized = 0,
  Ready,
  Running,
  Paused,
  Completed,
  Failed
};

struct SolverState;

/**
 * @brief A thread-safe snapshot of the active optimization progress.
 */
struct SolverProgress {
  SolverStatus status = SolverStatus::Uninitialized;
  uint32_t current_generation = 0;
  double best_energy = 0.0;
  uint32_t hard_violations = 0;
  Timetable best_schedule;
  std::string error_message; // Populated only if status == Failed
  uint32_t stagnation = 0;

  SolverProgress() = default;
  explicit SolverProgress(const SolverState &state);
};

/**
 * @brief The internal runtime state of the active solver execution.
 */
struct SolverState {
  std::vector<StateCoord> all_possible_coordinates;
  std::unordered_map<EventId, std::vector<StateCoord>> global_viable_domains;
  size_t num_timeslots = 0; // Count of canonical timeslot indices (0..N-1)
  std::vector<std::vector<uint64_t>> zobrist_table;
  std::unordered_map<EventId, size_t> event_to_idx;

  // Time-aware lookup and overlap structures
  std::unordered_map<TimeslotId, Timeslot> timeslots_map;
  std::unordered_map<TimeslotId, std::vector<TimeslotId>> overlapping_timeslots;
  std::vector<std::vector<bool>> timeslot_overlap_matrix;
  std::unordered_map<uint32_t, uint32_t> instructor_max_units;
  bool active_operating_days[7] = {};

  SolverStatus status = SolverStatus::Uninitialized;
  std::string error_message;

  uint32_t current_generation = 0;
  double best_energy = 0.0;
  uint32_t hard_violations = 0;
  Timetable best_schedule;
  uint32_t stagnation = 0;

  // State Transition Guards (throws specific exceptions on violation)
  void guard_init() const;
  void guard_start() const;
  void guard_pause() const;
  void guard_step() const;

  // State Transitions & Initialization
  void reset();
  void init(const SolverInput &input);
  void fail(const std::string &msg);

private:
  void generate_viable_domains(const SolverInput &input);
};

/**
 * @brief Tunable hyperparameters for the scheduling optimizer.
 * All fields have sensible defaults matching the original hardcoded values.
 */
struct SolverConfig {
  size_t population_size = 50;
  uint32_t max_generations = 1000;
  uint32_t stagnation_limit = 0;
  bool stagnate_on_hard_only = false;

  // Penalty escalation: lambda(g) = lambda_initial + (lambda_max -
  // lambda_initial) * (g/G_max)^lambda_exponent
  double lambda_initial = 100.0;
  double lambda_max = 10000.0;
  double lambda_exponent = 2.0;

  // Simulated Annealing: T(g) = temperature_initial * cooling_rate^g
  double temperature_initial = 100.0;
  double cooling_rate = 0.95;
  uint32_t sa_micro_iterations = 5;

  // GA operators
  uint32_t tournament_size = 3;
  double mutation_threshold = 0.1;
  double mutation_rate = 0.05;
  double crossover_probability = 0.5;
  double diversity_sharing_radius = 0.1;

  // Soft objective multipliers
  double instructor_preference_weight = 1.0;
  double cohort_preference_weight = 1.0;
  double cohort_gap_weight = 1.0;
  double room_stability_weight = 0.0;
  double instructor_workload_balance_weight = 0.0;
};

/**
 * @brief The stateful scheduling optimizer. Multiple instances can run
 * concurrently sharing the same ThreadPool.
 */
class Solver : public std::enable_shared_from_this<Solver> {
public:
  explicit Solver(ThreadPool &thread_pool) : pool_(thread_pool) {
    rng_.seed(std::random_device{}());
  }

  // Ingests raw input, validates, and runs Phase 1 CP precomputations
  void init(const SolverInput &input,
            const SolverConfig &config = SolverConfig{});

  // Runs a single generation step synchronously
  SolverOutput step();

  // Starts the optimization asynchronously in the background ThreadPool
  void start();

  // Pauses the active background optimization, releasing thread resources
  void pause();

  // Cancels the active or paused optimization
  void cancel();

  // Returns a single thread-safe snapshot of the current optimization progress
  SolverProgress get_progress() const noexcept;

private:
  void run_background_loop();
  SolverOutput step_internal(std::vector<Timetable> &&local_pop, uint32_t gen);
  void generate_viable_domains(const SolverInput &input);

  ThreadPool &pool_;
  SolverState state_; // The active internal runtime state
  SolverInput input_; // Local copy of problem definition (immutable after init)
  SolverConfig config_; // Algorithm tuning parameters (immutable after init)
  std::vector<Timetable> population_; // Active evolutionary population
  mutable std::mt19937 rng_;          // Local random number generator

  // Concurrency controls
  mutable std::mutex state_mutex_;
  std::atomic<bool> pause_requested_{false};
  std::atomic<bool> cancel_requested_{false};
};

} // namespace kairos