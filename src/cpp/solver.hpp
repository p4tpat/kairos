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

  SolverStatus status = SolverStatus::Uninitialized;
  std::string error_message;

  uint32_t current_generation = 0;
  double best_energy = 0.0;
  uint32_t hard_violations = 0;
  Chromosome best_schedule;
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
  void init(const SolverInput &input);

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
  void generate_viable_domains(const SolverInput &input);

  ThreadPool &pool_;
  SolverState state_; // The active internal runtime state
  SolverInput input_; // Local copy of problem definition
  std::vector<Chromosome> population_; // Active evolutionary population
  mutable std::mt19937 rng_; // Local random number generator

  // Concurrency controls
  mutable std::mutex state_mutex_;
  std::atomic<bool> pause_requested_{false};
  std::atomic<bool> cancel_requested_{false};
};

} // namespace kairos