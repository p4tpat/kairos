#pragma once

#include "data-model.hpp"
#include <string>
#include <vector>

namespace kairos {

struct SolverInput {
  std::vector<Timeslot>
      timeslots; // Master list of all valid timeslots in the scheduling horizon
  std::vector<ClassEvent> events;
  std::unordered_map<InstructorId, Instructor> instructors;
  std::unordered_map<RoomId, Room> rooms;
  std::unordered_map<SubjectId, ModalityId> subject_modalities;
  std::unordered_map<InstructorId, SchedulePreferences> instructor_preferences;
  std::unordered_map<CohortId, SchedulePreferences> cohort_preferences;

  /**
   * @brief Validates referential integrity, bounds, and solvability invariants.
   * Throws subclasses of InvalidSolverInputError on validation failure.
   */
  void validate() const;
};

/**
 * @brief The final optimized schedule and evaluation metrics returned to
 * Python.
 */
struct SolverOutput {
  Timetable schedule;        // The resulting timetable (if successful)
  std::string status;        // "completed", "failed", etc.
  std::string error_message; // Populated only on failure
};

} // namespace kairos
