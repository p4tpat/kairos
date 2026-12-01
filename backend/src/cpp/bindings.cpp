#include "data-model.hpp"
#include "exceptions.hpp"
#include "solver-io.hpp"
#include "solver.hpp"
#include "thread-pool.hpp"
#include <pybind11/pybind11.h>
#include <pybind11/stl.h>

namespace py = pybind11;
using namespace kairos;

template <IdType Type>
void register_strong_id(py::module_ &m, const char *name) {
  using Id = StrongId<Type>;
  py::class_<Id>(m, name)
      .def(py::init<uint32_t>())
      .def("__int__", [](const Id &id) { return static_cast<uint32_t>(id); })
      .def("__repr__",
           [name](const Id &id) {
             return std::string(name) + "(" +
                    std::to_string(static_cast<uint32_t>(id)) + ")";
           })
      .def("__eq__",
           [](const Id &self, const Id &other) { return self == other; })
      .def("__hash__", [](const Id &id) {
        return std::hash<kairos::StrongId<Type>>{}(id);
      });
}

PYBIND11_MODULE(scheduler_core, m) {
  m.doc() = "C++ Algorithmic Core bindings for Kairos";

  // 1. Register Strong ID wrappers
  register_strong_id<IdType::Event>(m, "EventId");
  register_strong_id<IdType::Cohort>(m, "CohortId");
  register_strong_id<IdType::Subject>(m, "SubjectId");
  register_strong_id<IdType::Timeslot>(m, "TimeslotId");
  register_strong_id<IdType::Room>(m, "RoomId");
  register_strong_id<IdType::Instructor>(m, "InstructorId");
  register_strong_id<IdType::Modality>(m, "ModalityId");

  // 2. Register Domain Models
  py::class_<ClassEvent>(m, "ClassEvent")
      .def(py::init<EventId, CohortId, SubjectId>(), py::arg("event_id"),
           py::arg("cohort_id"), py::arg("subject_id"))
      .def(py::init<EventId, CohortId, SubjectId, bool, StateCoord, StateCoord,
                    bool>(),
           py::arg("event_id"), py::arg("cohort_id"), py::arg("subject_id"),
           py::arg("is_pinned"), py::arg("pinned_state"),
           py::arg("starting_state"), py::arg("has_starting_state") = false)
      .def_readwrite("event_id", &ClassEvent::event_id)
      .def_readwrite("cohort_id", &ClassEvent::cohort_id)
      .def_readwrite("subject_id", &ClassEvent::subject_id)
      .def_readwrite("is_pinned", &ClassEvent::is_pinned)
      .def_readwrite("pinned_state", &ClassEvent::pinned_state)
      .def_readwrite("starting_state", &ClassEvent::starting_state)
      .def_readwrite("has_starting_state", &ClassEvent::has_starting_state)
      .def_readwrite("units", &ClassEvent::units)
      .def("__repr__", [](const ClassEvent &e) {
        return "ClassEvent(event=" + std::to_string(e.event_id) +
               ", cohort=" + std::to_string(e.cohort_id) +
               ", subject=" + std::to_string(e.subject_id) +
               ", pinned=" + std::to_string(e.is_pinned) + ")";
      });

  py::class_<StateCoord>(m, "StateCoord")
      .def(py::init<>())
      .def(py::init<TimeslotId, RoomId, InstructorId>(), py::arg("timeslot_id"),
           py::arg("room_id"), py::arg("instructor_id"))

      .def_readwrite("timeslot_id", &StateCoord::timeslot_id)
      .def_readwrite("room_id", &StateCoord::room_id)
      .def_readwrite("instructor_id", &StateCoord::instructor_id)
      .def("__repr__",
           [](const StateCoord &c) {
             return "StateCoord(timeslot=" + std::to_string(c.timeslot_id) +
                    ", room=" + std::to_string(c.room_id) +
                    ", instructor=" + std::to_string(c.instructor_id) + ")";
           })
      .def("__eq__", [](const StateCoord &self, const StateCoord &other) {
        return self == other;
      });

  py::class_<Timeslot>(m, "Timeslot")
      .def(py::init<TimeslotId, uint32_t, uint32_t>(), py::arg("id"),
           py::arg("day_of_week"), py::arg("slot_index") = 0)
      .def_readwrite("id", &Timeslot::id)
      .def_readwrite("day_of_week", &Timeslot::day_of_week)
      .def_readwrite("slot_index", &Timeslot::slot_index)
      .def("overlaps", &Timeslot::overlaps)
      .def("__repr__", [](const Timeslot &t) {
        return "Timeslot(id=" + std::to_string(t.id) +
               ", day=" + std::to_string(t.day_of_week) +
               ", index=" + std::to_string(t.slot_index) + ")";
      });

  py::class_<Assignment>(m, "Assignment")
      .def_readwrite("event", &Assignment::event)
      .def_readwrite("state", &Assignment::state)
      .def_readwrite("hard_penalty", &Assignment::hard_penalty)
      .def_readwrite("soft_penalty", &Assignment::soft_penalty)
      .def_readwrite("aggregate_penalty", &Assignment::aggregate_penalty)
      .def("__repr__", [](const Assignment &g) {
        return "Assignment(event=" + std::to_string(g.event.event_id) +
               ", energy=" + std::to_string(g.aggregate_penalty) + ")";
      });

  py::class_<Timetable>(m, "Timetable")
      .def(py::init<>())
      .def_readwrite("assignments", &Timetable::assignments)
      .def_readwrite("energy", &Timetable::energy)
      .def_readwrite("adjusted_energy", &Timetable::adjusted_energy)
      .def_readwrite("hard_total", &Timetable::hard_total)
      .def_readwrite("soft_total", &Timetable::soft_total)
      .def_readwrite("zobrist_hash", &Timetable::zobrist_hash)
      .def("__repr__", [](const Timetable &c) {
        return "Timetable(energy=" + std::to_string(c.energy) +
               ", hard_violations=" + std::to_string(c.hard_total) +
               ", soft_violations=" + std::to_string(c.soft_total) + ")";
      });

  py::class_<Instructor>(m, "Instructor")
      .def(py::init([](InstructorId id) {
             Instructor f;
             f.id = id;
             return f;
           }),
           py::arg("id"))
      .def_readwrite("id", &Instructor::id)
      .def_readwrite("max_units", &Instructor::max_units)
      .def_readwrite("subjects", &Instructor::subjects)
      .def_readwrite("availabilities", &Instructor::availabilities)
      .def("is_qualified",
           py::overload_cast<SubjectId>(&Instructor::is_qualified, py::const_))
      .def("is_available", &Instructor::is_available)
      .def("add_subject", &Instructor::add_subject)
      .def("rem_subject", &Instructor::rem_subject)
      .def("add_availability", &Instructor::add_availability)
      .def("rem_availability", &Instructor::rem_availability)
      .def("__repr__", [](const Instructor &f) {
        return "Instructor(id=" + std::to_string(f.id) + ")";
      });

  py::class_<Room>(m, "Room")
      .def(py::init([](RoomId id, ModalityId modality_id) {
             Room r;
             r.id = id;
             r.modality_id = modality_id;
             return r;
           }),
           py::arg("id"), py::arg("modality_id"))
      .def_readwrite("id", &Room::id)
      .def_readwrite("modality_id", &Room::modality_id)
      .def_readwrite("availabilities", &Room::availabilities)
      .def("is_available", &Room::is_available)
      .def("is_compatible", &Room::is_compatible)
      .def("add_availability", &Room::add_availability)
      .def("rem_availability", &Room::rem_availability)
      .def("__repr__", [](const Room &r) {
        return "Room(id=" + std::to_string(r.id) +
               ", modality=" + std::to_string(r.modality_id) + ")";
      });

  py::class_<SchedulePreferences>(m, "SchedulePreferences")
      .def(py::init<>())
      .def_readwrite("entity_id", &SchedulePreferences::entity_id)
      .def_readwrite("entity_type", &SchedulePreferences::entity_type)
      .def_readwrite("day_preferences", &SchedulePreferences::day_preferences)
      .def_readwrite("slot_preferences", &SchedulePreferences::slot_preferences)
      .def_readwrite("gap_minimization_desire",
                     &SchedulePreferences::gap_minimization_desire)
      .def_readwrite("dead_days_desire",
                     &SchedulePreferences::dead_days_desire)
      .def_readwrite("day_weight", &SchedulePreferences::day_weight)
      .def_readwrite("slot_weight", &SchedulePreferences::slot_weight)
      .def_readwrite("gap_weight", &SchedulePreferences::gap_weight)
      .def("__repr__", [](const SchedulePreferences &p) {
        return "SchedulePreferences(owner=" + p.entity_type +
               ", id=" + std::to_string(p.entity_id) + ")";
      });

  // 3. Register IO structures
  py::class_<SolverInput>(m, "SolverInput")
      .def(py::init<>())
      .def_readwrite("timeslots", &SolverInput::timeslots)
      .def_readwrite("events", &SolverInput::events)
      .def_readwrite("instructors", &SolverInput::instructors)
      .def_readwrite("rooms", &SolverInput::rooms)
      .def_readwrite("subject_modalities", &SolverInput::subject_modalities)
      .def_readwrite("instructor_preferences",
                     &SolverInput::instructor_preferences)
      .def_readwrite("cohort_preferences", &SolverInput::cohort_preferences)
      .def("validate", &SolverInput::validate)
      .def("__repr__", [](const SolverInput &i) {
        return "SolverInput(events=" + std::to_string(i.events.size()) +
               ", instructors=" + std::to_string(i.instructors.size()) +
               ", rooms=" + std::to_string(i.rooms.size()) + ")";
      });

  auto m_exc = m.def_submodule(
      "exceptions", "Validation and runtime exceptions for the scheduler core");
  auto base_exc = py::register_exception<exceptions::InvalidSolverInputError>(
      m_exc, "InvalidSolverInputError");
  py::register_exception<exceptions::EmptyEventsError>(
      m_exc, "EmptyEventsError", base_exc);
  py::register_exception<exceptions::EmptyRoomsError>(m_exc, "EmptyRoomsError",
                                                      base_exc);
  py::register_exception<exceptions::EmptyInstructorError>(
      m_exc, "EmptyInstructorError", base_exc);
  py::register_exception<exceptions::MissingSubjectModalityError>(
      m_exc, "MissingSubjectModalityError", base_exc);
  py::register_exception<exceptions::InvalidPreferenceOwnerError>(
      m_exc, "InvalidPreferenceOwnerError", base_exc);
  py::register_exception<exceptions::PreferenceDayOutOfBoundsError>(
      m_exc, "PreferenceDayOutOfBoundsError", base_exc);
  py::register_exception<exceptions::PreferenceSlotOutOfBoundsError>(
      m_exc, "PreferenceSlotOutOfBoundsError", base_exc);
  py::register_exception<exceptions::PreferenceRatingOutOfBoundsError>(
      m_exc, "PreferenceRatingOutOfBoundsError", base_exc);
  py::register_exception<exceptions::InvalidTimeslotReferenceError>(
      m_exc, "InvalidTimeslotReferenceError", base_exc);

  auto base_run_exc =
      py::register_exception<exceptions::SolverError>(m_exc, "SolverError");
  py::register_exception<exceptions::SolverRunningError>(
      m_exc, "SolverRunningError", base_run_exc);
  py::register_exception<exceptions::SolvabilityConflictError>(
      m_exc, "SolvabilityConflictError", base_run_exc);
  py::register_exception<exceptions::SolverUninitializedError>(
      m_exc, "SolverUninitializedError", base_run_exc);
  py::register_exception<exceptions::SolverNotReadyError>(
      m_exc, "SolverNotReadyError", base_run_exc);
  py::register_exception<exceptions::SolverNotRunningError>(
      m_exc, "SolverNotRunningError", base_run_exc);

  py::class_<SolverOutput>(m, "SolverOutput")
      .def_readonly("schedule", &SolverOutput::schedule)
      .def_readonly("status", &SolverOutput::status)
      .def_readonly("error_message", &SolverOutput::error_message)
      .def("__repr__", [](const SolverOutput &o) {
        return "SolverOutput(status=" + o.status + ")";
      });

  py::enum_<SolverStatus>(m, "SolverStatus")
      .value("Uninitialized", SolverStatus::Uninitialized)
      .value("Ready", SolverStatus::Ready)
      .value("Running", SolverStatus::Running)
      .value("Paused", SolverStatus::Paused)
      .value("Completed", SolverStatus::Completed)
      .value("Failed", SolverStatus::Failed)
      .export_values();

  py::class_<SolverProgress>(m, "SolverProgress")
      .def_readonly("status", &SolverProgress::status)
      .def_readonly("current_generation", &SolverProgress::current_generation)
      .def_readonly("best_energy", &SolverProgress::best_energy)
      .def_readonly("hard_violations", &SolverProgress::hard_violations)
      .def_readonly("best_schedule", &SolverProgress::best_schedule)
      .def_readonly("error_message", &SolverProgress::error_message)
      .def_readonly("stagnation", &SolverProgress::stagnation)
      .def("__repr__", [](const SolverProgress &p) {
        return "SolverProgress(status=" +
               std::to_string(static_cast<int>(p.status)) +
               ", gen=" + std::to_string(p.current_generation) +
               ", energy=" + std::to_string(p.best_energy) +
               ", hard_violations=" + std::to_string(p.hard_violations) +
               ", stagnation=" + std::to_string(p.stagnation) + ")";
      });

  // 4. Register SolverConfig, ThreadPool, and Solver Core
  py::class_<SolverConfig>(m, "SolverConfig")
      .def(py::init<>())
      .def_readwrite("population_size", &SolverConfig::population_size)
      .def_readwrite("max_generations", &SolverConfig::max_generations)
      .def_readwrite("stagnation_limit", &SolverConfig::stagnation_limit)
      .def_readwrite("stagnate_on_hard_only",
                     &SolverConfig::stagnate_on_hard_only)
      .def_readwrite("lambda_initial", &SolverConfig::lambda_initial)
      .def_readwrite("lambda_max", &SolverConfig::lambda_max)
      .def_readwrite("lambda_exponent", &SolverConfig::lambda_exponent)
      .def_readwrite("temperature_initial", &SolverConfig::temperature_initial)
      .def_readwrite("cooling_rate", &SolverConfig::cooling_rate)
      .def_readwrite("sa_micro_iterations", &SolverConfig::sa_micro_iterations)
      .def_readwrite("tournament_size", &SolverConfig::tournament_size)
      .def_readwrite("mutation_threshold", &SolverConfig::mutation_threshold)
      .def_readwrite("mutation_rate", &SolverConfig::mutation_rate)
      .def_readwrite("crossover_probability",
                     &SolverConfig::crossover_probability)
      .def_readwrite("diversity_sharing_radius",
                     &SolverConfig::diversity_sharing_radius)
      .def_readwrite("instructor_preference_weight",
                     &SolverConfig::instructor_preference_weight)
      .def_readwrite("cohort_preference_weight",
                     &SolverConfig::cohort_preference_weight)
      .def_readwrite("cohort_gap_weight", &SolverConfig::cohort_gap_weight)
      .def_readwrite("room_stability_weight",
                     &SolverConfig::room_stability_weight)
      .def_readwrite("instructor_workload_balance_weight",
                     &SolverConfig::instructor_workload_balance_weight)
      .def("__repr__", [](const SolverConfig &c) {
        return "SolverConfig(pop=" + std::to_string(c.population_size) +
               ", max_gen=" + std::to_string(c.max_generations) +
               ", stag_limit=" + std::to_string(c.stagnation_limit) +
               ", T0=" + std::to_string(c.temperature_initial) +
               ", gamma=" + std::to_string(c.cooling_rate) +
               ", mut_rate=" + std::to_string(c.mutation_rate) +
               ", share_rad=" + std::to_string(c.diversity_sharing_radius) +
               ")";
      });

  py::class_<ThreadPool, std::shared_ptr<ThreadPool>>(m, "ThreadPool")
      .def(py::init<size_t>(),
           py::arg("num_threads") = std::thread::hardware_concurrency())
      .def("__repr__", [](const ThreadPool &) { return "ThreadPool()"; });

  py::class_<Solver, std::shared_ptr<Solver>>(m, "Solver")
      .def(py::init<ThreadPool &>(), py::keep_alive<1, 2>())
      .def("init", &Solver::init, py::arg("input"),
           py::arg("config") = SolverConfig{})
      .def("step", &Solver::step)
      .def("start", &Solver::start)
      .def("pause", &Solver::pause)
      .def("cancel", &Solver::cancel)
      .def("get_progress", &Solver::get_progress)
      .def("__repr__", [](const Solver &) { return "Solver()"; });
}
