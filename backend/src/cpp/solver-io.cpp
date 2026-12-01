#include "solver-io.hpp"
#include "exceptions.hpp"
#include <sstream>
#include <unordered_set>

namespace kairos {

void SolverInput::validate() const {
  // 1. Emptiness & Solvability Checks
  if (timeslots.empty()) {
    throw exceptions::InvalidTimeslotReferenceError(
        "Solvability violation: The master list of timeslots is empty.");
  }
  if (events.empty()) {
    throw exceptions::EmptyEventsError(
        "Solvability violation: The list of events to schedule is empty.");
  }
  if (rooms.empty()) {
    throw exceptions::EmptyRoomsError(
        "Solvability violation: No rooms were provided for scheduling.");
  }
  if (instructors.empty()) {
    throw exceptions::EmptyInstructorError(
        "Solvability violation: No instructors were provided for "
        "scheduling.");
  }

  std::unordered_set<TimeslotId> valid_slots;
  valid_slots.reserve(timeslots.size());
  for (const auto &t : timeslots) {
    valid_slots.insert(t.id);
  }

  // Check instructor availabilities referential integrity
  for (const auto &[ins_id, ins] : instructors) {
    for (TimeslotId tid : ins.availabilities) {
      if (valid_slots.count(tid) == 0) {
        std::stringstream ss;
        ss << "Referential integrity violation: Instructor ID " << ins_id
           << " references non-existent Timeslot ID " << tid
           << " in its availabilities.";
        throw exceptions::InvalidTimeslotReferenceError(ss.str());
      }
    }
  }

  // Check room availabilities referential integrity
  for (const auto &[rid, rm] : rooms) {
    for (TimeslotId tid : rm.availabilities) {
      if (valid_slots.count(tid) == 0) {
        std::stringstream ss;
        ss << "Referential integrity violation: Room ID " << rid
           << " references non-existent Timeslot ID " << tid
           << " in its availabilities.";
        throw exceptions::InvalidTimeslotReferenceError(ss.str());
      }
    }
  }

  // 2. Referential Integrity Checks
  for (size_t idx = 0; idx < events.size(); ++idx) {
    const auto &event = events[idx];
    if (subject_modalities.count(event.subject_id) == 0) {
      std::stringstream ss;
      ss << "Referential integrity violation: Subject ID " << event.subject_id
         << " required by Event at index " << idx
         << " is missing from subject_modalities.";
      throw exceptions::MissingSubjectModalityError(ss.str());
    }
  }

  for (const auto &[ins_id, pref] : instructor_preferences) {
    if (instructors.count(ins_id) == 0) {
      std::stringstream ss;
      ss << "Referential integrity violation: Preference belongs to "
            "non-existent Instructor ID "
         << ins_id << ".";
      throw exceptions::InvalidPreferenceOwnerError(ss.str());
    }
  }

  // 3. Bounds & Range Checks for Preferences
  auto validate_pref = [](const SchedulePreferences &pref,
                          const std::string &type, uint32_t id) {
    for (const auto &[day, rating] : pref.day_preferences) {
      if (day > 6) {
        std::stringstream ss;
        ss << "Bounds violation: Day index " << day << " in preferences for "
           << type << " ID " << id << " is out of range (0-6 for Mon-Sun).";
        throw exceptions::PreferenceDayOutOfBoundsError(ss.str());
      }
      if (rating > 10) {
        std::stringstream ss;
        ss << "Bounds violation: Day rating " << rating
           << " in preferences for " << type << " ID " << id
           << " exceeds maximum value of 10.";
        throw exceptions::PreferenceRatingOutOfBoundsError(ss.str());
      }
    }
    for (const auto &[slot, rating] : pref.slot_preferences) {
      if (slot > 11) {
        std::stringstream ss;
        ss << "Bounds violation: Slot index " << slot << " in preferences for "
           << type << " ID " << id
           << " is out of range (0-11).";
        throw exceptions::PreferenceSlotOutOfBoundsError(ss.str());
      }
      if (rating > 10) {
        std::stringstream ss;
        ss << "Bounds violation: Slot rating " << rating
           << " in preferences for " << type << " ID " << id
           << " exceeds maximum value of 10.";
        throw exceptions::PreferenceRatingOutOfBoundsError(ss.str());
      }
    }
    if (pref.gap_minimization_desire < 0 || pref.gap_minimization_desire > 10) {
      std::stringstream ss;
      ss << "Bounds violation: Gap minimization desire "
         << pref.gap_minimization_desire << " for " << type << " ID " << id
         << " is out of range (0-10).";
      throw exceptions::PreferenceRatingOutOfBoundsError(ss.str());
    }
    if (pref.dead_days_desire < 0 || pref.dead_days_desire > 10) {
      std::stringstream ss;
      ss << "Bounds violation: Dead days minimization desire "
         << pref.dead_days_desire << " for " << type << " ID " << id
         << " is out of range (0-10).";
      throw exceptions::PreferenceRatingOutOfBoundsError(ss.str());
    }
  };

  for (const auto &[ins_id, pref] : instructor_preferences) {
    validate_pref(pref, "instructor", ins_id);
  }

  for (const auto &[coh_id, pref] : cohort_preferences) {
    validate_pref(pref, "cohort", coh_id);
  }
}

} // namespace kairos
