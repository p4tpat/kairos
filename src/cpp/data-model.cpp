#include "data-model.hpp"

namespace kairos {

bool FacultyPersonnel::is_qualified(SubjectId subject_id) const noexcept {
  return subjects.contains(subject_id);
}

bool FacultyPersonnel::is_qualified(const ClassEvent &event) const noexcept {
  return is_qualified(event.subject_id);
}

bool FacultyPersonnel::is_available(TimeslotId timeslot_id) const noexcept {
  return availabilities.contains(timeslot_id);
}

void FacultyPersonnel::add_subject(SubjectId subject_id) {
  subjects.insert(subject_id);
}

void FacultyPersonnel::rem_subject(SubjectId subject_id) {
  subjects.erase(subject_id);
}

void FacultyPersonnel::add_availability(TimeslotId timeslot_id) {
  availabilities.insert(timeslot_id);
}

void FacultyPersonnel::rem_availability(TimeslotId timeslot_id) {
  availabilities.erase(timeslot_id);
}

bool Room::is_available(TimeslotId timeslot_id) const noexcept {
  return availabilities.contains(timeslot_id);
}

bool Room::is_compatible(CategoryId subject_cat) const noexcept {
  return category_id == subject_cat;
}

void Room::add_availability(TimeslotId timeslot_id) {
  availabilities.insert(timeslot_id);
}

void Room::rem_availability(TimeslotId timeslot_id) {
  availabilities.erase(timeslot_id);
}

} // namespace kairos
