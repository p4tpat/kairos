#include "solver-io.hpp"
#include <sstream>

namespace kairos {

ValidationResult SolverInput::validate() const noexcept {
  // 1. Emptiness & Solvability Checks
  if (timeslots.empty()) {
    return {ValidationCode::InvalidTimeslotReference,
            "Solvability violation: The master list of timeslots is empty."};
  }
  if (events.empty()) {
    return {ValidationCode::EmptyEvents,
            "Solvability violation: The list of events to schedule is empty."};
  }
  if (rooms.empty()) {
    return {ValidationCode::EmptyRooms,
            "Solvability violation: No rooms were provided for scheduling."};
  }
  if (faculty.empty()) {
    return {ValidationCode::EmptyFaculty,
            "Solvability violation: No faculty members were provided for "
            "scheduling."};
  }

  std::unordered_set<TimeslotId> valid_slots(timeslots.begin(),
                                             timeslots.end());

  // Check faculty availabilities referential integrity
  for (const auto &[fac_id, fac] : faculty) {
    for (TimeslotId tid : fac.availabilities) {
      if (valid_slots.count(tid) == 0) {
        std::stringstream ss;
        ss << "Referential integrity violation: Faculty ID " << fac_id.value
           << " references non-existent Timeslot ID " << tid.value
           << " in its availabilities.";
        return {ValidationCode::InvalidTimeslotReference, ss.str()};
      }
    }
  }

  // Check room availabilities referential integrity
  for (const auto &[rid, rm] : rooms) {
    for (TimeslotId tid : rm.availabilities) {
      if (valid_slots.count(tid) == 0) {
        std::stringstream ss;
        ss << "Referential integrity violation: Room ID " << rid.value
           << " references non-existent Timeslot ID " << tid.value
           << " in its availabilities.";
        return {ValidationCode::InvalidTimeslotReference, ss.str()};
      }
    }
  }

  // 2. Referential Integrity Checks
  for (size_t idx = 0; idx < events.size(); ++idx) {
    const auto &event = events[idx];
    if (subject_categories.count(event.subject_id) == 0) {
      std::stringstream ss;
      ss << "Referential integrity violation: Subject ID "
         << event.subject_id.value << " required by Event at index " << idx
         << " is missing from subject_categories.";
      return {ValidationCode::MissingSubjectCategory, ss.str()};
    }
  }

  for (const auto &[fac_id, pref] : faculty_preferences) {
    if (faculty.count(fac_id) == 0) {
      std::stringstream ss;
      ss << "Referential integrity violation: Preference belongs to "
            "non-existent Faculty ID "
         << fac_id.value << ".";
      return {ValidationCode::InvalidPreferenceOwner, ss.str()};
    }
  }

  // Helper struct to hold local validation results
  struct TempResult {
    ValidationCode code;
    std::string message;
  };

  // 3. Bounds & Range Checks for Preferences
  auto validate_pref = [](const SchedulePreferences &pref,
                          const std::string &type, uint32_t id) -> TempResult {
    for (const auto &[day, rating] : pref.day_preferences) {
      if (day > 4) {
        std::stringstream ss;
        ss << "Bounds violation: Day index " << day << " in preferences for "
           << type << " ID " << id << " is out of range (0-4 for Mon-Fri).";
        return {ValidationCode::PreferenceDayOutOfBounds, ss.str()};
      }
      if (rating > 10) {
        std::stringstream ss;
        ss << "Bounds violation: Day rating " << rating
           << " in preferences for " << type << " ID " << id
           << " exceeds maximum value of 10.";
        return {ValidationCode::PreferenceRatingOutOfBounds, ss.str()};
      }
    }
    for (const auto &[slot, rating] : pref.slot_preferences) {
      if (slot > 2) {
        std::stringstream ss;
        ss << "Bounds violation: Slot index " << slot << " in preferences for "
           << type << " ID " << id
           << " is out of range (0-2 for Morning/Afternoon/Evening).";
        return {ValidationCode::PreferenceSlotOutOfBounds, ss.str()};
      }
      if (rating > 10) {
        std::stringstream ss;
        ss << "Bounds violation: Slot rating " << rating
           << " in preferences for " << type << " ID " << id
           << " exceeds maximum value of 10.";
        return {ValidationCode::PreferenceRatingOutOfBounds, ss.str()};
      }
    }
    if (pref.gap_minimization_desire > 10) {
      std::stringstream ss;
      ss << "Bounds violation: Gap minimization desire "
         << pref.gap_minimization_desire << " for " << type << " ID " << id
         << " exceeds maximum value of 10.";
      return {ValidationCode::PreferenceRatingOutOfBounds, ss.str()};
    }
    return {ValidationCode::Ok, ""};
  };

  for (const auto &[fac_id, pref] : faculty_preferences) {
    auto res = validate_pref(pref, "faculty", fac_id.value);
    if (res.code != ValidationCode::Ok) {
      return {res.code, res.message};
    }
  }

  for (const auto &[sec_id, pref] : section_preferences) {
    auto res = validate_pref(pref, "section", sec_id.value);
    if (res.code != ValidationCode::Ok) {
      return {res.code, res.message};
    }
  }

  return {ValidationCode::Ok, ""}; // 100% Valid
}

} // namespace kairos
