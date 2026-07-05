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

/**
 * @brief A thread-safe snapshot of the active optimization progress.
 */
struct SolverProgress {
  SolverStatus status = SolverStatus::Uninitialized;
  uint32_t current_generation = 0;
  double best_energy = 0.0;
  uint32_t hard_violations = 0;
  Chromosome best_schedule;
  std::string error_message; // Populated only if status == Failed
};

/**
 * @brief The internal runtime state of the active solver execution.
 */
struct SolverState {
  std::vector<StateCoord> all_possible_coordinates;
  std::unordered_map<EventId, std::vector<StateCoord>> global_viable_domains;
  std::unordered_map<TimeslotId, size_t> timeslot_to_idx;
  std::vector<std::vector<uint64_t>> zobrist_table;
  std::unordered_map<EventId, size_t> event_to_idx;

  SolverStatus status = SolverStatus::Uninitialized;
  std::string error_message;

  uint32_t current_generation = 0;
  double best_energy = 0.0;
  uint32_t hard_violations = 0;
  Chromosome best_schedule;
};

/**
 * @brief Tunable hyperparameters for the scheduling optimizer.
 * All fields have sensible defaults matching the original hardcoded values.
 */
struct SolverConfig {
  size_t population_size = 50;
  uint32_t max_generations = 1000;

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

  // Resumes a paused background optimization
  void resume();

  // Cancels the active or paused optimization
  void cancel();

  // Returns a single thread-safe snapshot of the current optimization progress
  SolverProgress get_progress() const noexcept;

private:
  void run_background_loop();
  SolverOutput step_internal();
  void generate_viable_domains(const SolverInput &input);

  ThreadPool &pool_;
  SolverState state_; // The active internal runtime state
  SolverInput input_; // Local copy of problem definition (immutable after init)
  SolverConfig config_; // Algorithm tuning parameters (immutable after init)
  std::vector<Chromosome> population_; // Active evolutionary population
  mutable std::mt19937 rng_;           // Local random number generator

  // Concurrency controls
  mutable std::mutex state_mutex_;
  std::atomic<bool> pause_requested_{false};
  std::atomic<bool> cancel_requested_{false};
};

} // namespace kairos