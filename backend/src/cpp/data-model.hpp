#pragma once

#include <cstdint>
#include <functional>
#include <ostream>
#include <string>
#include <unordered_map>
#include <unordered_set>
#include <vector>

namespace kairos {

/**
 * @brief Identifiers for the distinct domain models to prevent type mixing.
 */
enum class IdType {
  Event,
  Cohort,
  Subject,
  Timeslot,
  Room,
  Instructor,
  Modality
};

/**
 * @brief A zero-overhead type wrapper to enforce compile-time safety for
 * various IDs. The backing type is always uint32_t.
 */
template <IdType Type> class StrongId {
private:
  uint32_t value;

public:
  explicit constexpr StrongId(uint32_t val) noexcept : value(val) {}
  constexpr StrongId() noexcept : value(0) {}

  // Comparison Operators
  constexpr bool operator==(const StrongId &other) const noexcept {
    return value == other.value;
  }
  constexpr bool operator!=(const StrongId &other) const noexcept {
    return value != other.value;
  }

  // Implicit conversion to underlying uint32_t representation
  constexpr operator uint32_t() const noexcept { return value; }

  friend std::ostream &operator<<(std::ostream &os, const StrongId &id) {
    return os << id.value;
  }
};

// Typedefs for the strong ID types using enum parameters
using EventId = StrongId<IdType::Event>;
using CohortId = StrongId<IdType::Cohort>;
using SubjectId = StrongId<IdType::Subject>;
using TimeslotId = StrongId<IdType::Timeslot>;
using RoomId = StrongId<IdType::Room>;
using InstructorId = StrongId<IdType::Instructor>;
using ModalityId = StrongId<IdType::Modality>;

struct Timeslot {
  TimeslotId id;
  uint32_t day_of_week;
  uint32_t slot_index; // precomputed daily order index (0, 1, 2...)

  bool overlaps(const Timeslot &other) const noexcept {
    return day_of_week == other.day_of_week && slot_index == other.slot_index;
  }
};

// 2.2 State Coordinate (x_i = <t_i, r_i, f_i> in mathematical model)
struct StateCoord {
  TimeslotId timeslot_id;     // t_i (discrete weekly slot index, 0 to T_N-1)
  RoomId room_id;             // r_i (classroom/laboratory identifier)
  InstructorId instructor_id; // f_i (assigned instructor identifier)

  // Modern C++20 default member-wise comparison
  bool operator==(const StateCoord &other) const = default;

  // C++20 direct ID comparison operators
  bool operator==(TimeslotId id) const noexcept { return timeslot_id == id; }
  bool operator==(RoomId id) const noexcept { return room_id == id; }
  bool operator==(InstructorId id) const noexcept {
    return instructor_id == id;
  }
};

// 2.1 Class Event (p_i in mathematical model)
struct ClassEvent {
  EventId event_id;     // Unique index i of the event demand
  CohortId cohort_id;   // Unique cohort identifier (e.g., BSCS-3A)
  SubjectId subject_id; // Academic course code (e.g., CS101)

  bool is_pinned =
      false; // Flag indicating if this event has a fixed assignment
  StateCoord pinned_state;   // The fixed assignment coordinate (timeslot, room,
                             // instructor)
  StateCoord starting_state; // Optional starting assignment coordinate to seed
                             // population
  bool has_starting_state = false; // Flag indicating if starting_state is set
  uint32_t units = 0; // Credit units for faculty workload & overload constraints

  // Constructors
  ClassEvent() = default;
  ClassEvent(EventId ev, CohortId coh, SubjectId sub)
      : event_id(ev), cohort_id(coh), subject_id(sub), is_pinned(false),
        has_starting_state(false) {}
  ClassEvent(EventId ev, CohortId coh, SubjectId sub, bool pinned,
             StateCoord pin_st, StateCoord start_st, bool has_start = false)
      : event_id(ev), cohort_id(coh), subject_id(sub), is_pinned(pinned),
        pinned_state(pin_st), starting_state(start_st),
        has_starting_state(has_start) {}

  // C++20 direct ID comparison operator
  bool operator==(EventId id) const noexcept { return event_id == id; }
  bool operator==(CohortId id) const noexcept { return cohort_id == id; }
  bool operator==(SubjectId id) const noexcept { return subject_id == id; }
};

// 2.3 Assignment (a_i = <p_i, x_i> in mathematical model)
struct Assignment {
  ClassEvent event;               // The demand unit
  StateCoord state;               // Assigned time, room, and faculty
  double hard_penalty = 0.0;      // Individual collision score h(a_i, w)
  double soft_penalty = 0.0;      // Individual preference score s(a_i, w)
  double aggregate_penalty = 0.0; // Aggregated score in range [0.0, 2.0]

  /**
   * @brief Checks if two scheduled assignments overlap on the same timeslot and
   * share the same resource (room, instructor, or student cohort).
   */
  bool
  overlaps(const Assignment &other,
           const std::vector<std::vector<bool>> &overlap_matrix) const noexcept;

  /**
   * @brief Checks if this assignment overlaps with a hypothetical assignment
   * represented by a ClassEvent demand and a StateCoord coordinate.
   */
  bool
  overlaps(const ClassEvent &other_event, const StateCoord &other_state,
           const std::vector<std::vector<bool>> &overlap_matrix) const noexcept;
};

// 2.4 Timetable (Timetable w: P -> X in mathematical model)
struct Timetable {
  std::vector<Assignment> assignments; // Size matches total class events |P|
  double energy = 0.0;                 // Unified system energy U(w, g)
  double adjusted_energy = 0.0; // Energy after niche sharing calculations
  double hard_total = 0.0;      // Sum of all hard violations H(w)
  double soft_total = 0.0;      // Sum of all soft violations S(w)
  uint64_t zobrist_hash = 0;    // Unique digest for structural clone detection

  // SOLVE_001 Cache Fields: pre-allocated timeslot buckets
  std::vector<std::vector<size_t>> slot_assignments;
  bool hard_penalties_valid = false;
};

} // namespace kairos

// Inject std::hash specializations to allow these strong IDs to be keys in
// std::unordered_map / std::unordered_set. CRITICAL: This MUST be declared
// before any structs (like Instructor) that instantiate unordered
// containers using these IDs.
namespace std {
template <kairos::IdType Type> struct hash<kairos::StrongId<Type>> {
  size_t operator()(const kairos::StrongId<Type> &id) const noexcept {
    return std::hash<uint32_t>{}(static_cast<uint32_t>(id));
  }
};
} // namespace std

namespace kairos {

struct Instructor {
  InstructorId id;
  uint32_t max_units = 0; // 0 = unlimited; >0 enforces hard max credit units

  std::unordered_set<SubjectId> subjects;
  std::unordered_set<TimeslotId> availabilities;

  // C++20 direct ID comparison operator
  bool operator==(InstructorId other_id) const noexcept {
    return id == other_id;
  }

  // Helper methods for domain logic
  bool is_qualified(SubjectId subject_id) const noexcept;
  bool is_qualified(const ClassEvent &event) const noexcept;
  bool is_available(TimeslotId timeslot_id) const noexcept;

  void add_subject(SubjectId subject_id);
  void rem_subject(SubjectId subject_id);

  void add_availability(TimeslotId timeslot_id);
  void rem_availability(TimeslotId timeslot_id);
};

struct Room {
  RoomId id;
  ModalityId modality_id;
  std::unordered_set<TimeslotId> availabilities;

  // C++20 direct ID comparison operator
  bool operator==(RoomId other_id) const noexcept { return id == other_id; }
  bool operator==(ModalityId subject_mod) const noexcept {
    return is_compatible(subject_mod);
  }

  // Helper methods for domain logic
  bool is_available(TimeslotId timeslot_id) const noexcept;
  bool is_compatible(ModalityId subject_mod) const noexcept;

  void add_availability(TimeslotId timeslot_id);
  void rem_availability(TimeslotId timeslot_id);
};

// 2.5 Schedule Preferences (Entity-level preferences)
struct SchedulePreferences {
  uint32_t entity_id;
  std::string entity_type; // "faculty" or "student"

  // Day rating mapping: day_index (0-4) -> weight rating (0.0-1.0)
  std::unordered_map<uint32_t, double> day_preferences;

  // Slot rating mapping: slot_index (0-2) -> weight rating (0.0-1.0)
  std::unordered_map<uint32_t, double> slot_preferences;

  double gap_minimization_desire = 0.0; // Intra-day slot gaps rating (0.0-1.0)
  double dead_days_desire = 0.0;        // Inter-day dead days rating (0.0-1.0)

  // Coefficients for soft calculations
  double day_weight = 0.0;
  double slot_weight = 0.0;
  double gap_weight = 0.0;
};

} // namespace kairos