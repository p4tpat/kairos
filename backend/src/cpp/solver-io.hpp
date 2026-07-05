#pragma once

#include "data-model.hpp"
#include <string>
#include <vector>

namespace kairos {

/**
 * @brief Raw database inputs passed from Python to the C++ solver.
 */
enum class ValidationCode {
  Ok = 0,
  EmptyEvents,
  EmptyRooms,
  EmptyFaculty,
  MissingSubjectCategory,
  InvalidPreferenceOwner,
  PreferenceDayOutOfBounds,
  PreferenceSlotOutOfBounds,
  PreferenceRatingOutOfBounds,
  InvalidTimeslotReference // Referential integrity failure for timeslots
};

struct ValidationResult {
  ValidationCode code = ValidationCode::Ok;
  std::string message;

  bool is_valid() const noexcept { return code == ValidationCode::Ok; }
};

struct SolverInput {
  std::vector<TimeslotId>
      timeslots; // Master list of all valid timeslots in the scheduling horizon
  std::vector<ClassEvent> events;
  std::unordered_map<FacultyId, FacultyPersonnel> faculty;
  std::unordered_map<RoomId, Room> rooms;
  std::unordered_map<SubjectId, CategoryId> subject_categories;
  std::unordered_map<FacultyId, SchedulePreferences> faculty_preferences;
  std::unordered_map<SectionId, SchedulePreferences> section_preferences;

  /**
   * @brief Validates referential integrity, bounds, and solvability invariants.
   * @return A ValidationResult containing the status code and optional error
   * context.
   */
  ValidationResult validate() const noexcept;
};

/**
 * @brief The final optimized schedule and evaluation metrics returned to
 * Python.
 */
struct SolverOutput {
  Chromosome schedule;       // The resulting timetable (if successful)
  std::string status;        // "completed", "failed", etc.
  std::string error_message; // Populated only on failure
};

} // namespace kairos
