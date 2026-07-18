#include "data-model.hpp"

namespace kairos {

bool Instructor::is_qualified(SubjectId subject_id) const noexcept {
  return subjects.contains(subject_id);
}

bool Instructor::is_qualified(const ClassEvent &event) const noexcept {
  return is_qualified(event.subject_id);
}

bool Instructor::is_available(TimeslotId timeslot_id) const noexcept {
  return availabilities.contains(timeslot_id);
}

void Instructor::add_subject(SubjectId subject_id) {
  subjects.insert(subject_id);
}

void Instructor::rem_subject(SubjectId subject_id) {
  subjects.erase(subject_id);
}

void Instructor::add_availability(TimeslotId timeslot_id) {
  availabilities.insert(timeslot_id);
}

void Instructor::rem_availability(TimeslotId timeslot_id) {
  availabilities.erase(timeslot_id);
}

bool Room::is_available(TimeslotId timeslot_id) const noexcept {
  return availabilities.contains(timeslot_id);
}

bool Room::is_compatible(ModalityId subject_mod) const noexcept {
  return modality_id == subject_mod;
}

void Room::add_availability(TimeslotId timeslot_id) {
  availabilities.insert(timeslot_id);
}

void Room::rem_availability(TimeslotId timeslot_id) {
  availabilities.erase(timeslot_id);
}

bool Assignment::overlaps(
    const ClassEvent &other_event, const StateCoord &other_state,
    const std::vector<std::vector<bool>> &overlap_matrix) const noexcept {
  if (event.event_id == other_event.event_id) {
    return false;
  }
  uint32_t t1 = state.timeslot_id;
  uint32_t t2 = other_state.timeslot_id;
  if (t1 >= overlap_matrix.size() || t2 >= overlap_matrix.size() ||
      !overlap_matrix[t1][t2]) {
    return false;
  }
  // Resource clashes leveraging StateCoord operator== overloads
  if (state == other_state.room_id) {
    return true;
  }
  if (state == other_state.instructor_id) {
    return true;
  }
  if (event.cohort_id == other_event.cohort_id) {
    return true;
  }
  return false;
}

bool Assignment::overlaps(
    const Assignment &other,
    const std::vector<std::vector<bool>> &overlap_matrix) const noexcept {
  return overlaps(other.event, other.state, overlap_matrix);
}

} // namespace kairos
