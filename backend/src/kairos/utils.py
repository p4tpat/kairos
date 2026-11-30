from typing import Optional

from . import (
    SolverInput,
    SolverConfig,
    ClassEvent,
    Instructor,
    Room,
    SchedulePreferences,
    SolverStatus,
    EventId,
    CohortId,
    SubjectId,
    TimeslotId,
    RoomId,
    InstructorId,
    ModalityId,
    StateCoord,
    Timeslot,
)
from .schemas import ScheduleRequestSchema, SolverConfigSchema, TimeslotSchema


def status_to_str(cpp_status: SolverStatus) -> str:
    return cpp_status.name.lower()


def serialize_timetable(chrom) -> dict:
    assignments = []
    for g in chrom.assignments:
        assignments.append(
            {
                "event_id": int(g.event.event_id),
                "cohort_id": int(g.event.cohort_id),
                "subject_id": int(g.event.subject_id),
                "timeslot_id": int(g.state.timeslot_id),
                "room_id": int(g.state.room_id),
                "instructor_id": int(g.state.instructor_id),
                "hard_penalty": g.hard_penalty,
                "soft_penalty": g.soft_penalty,
                "aggregate_penalty": g.aggregate_penalty,
            }
        )
    return {
        "energy": chrom.energy,
        "adjusted_energy": chrom.adjusted_energy,
        "hard_violations": chrom.hard_total,
        "soft_violations": chrom.soft_total,
        "zobrist_hash": chrom.zobrist_hash,
        "assignments": assignments,
    }


def to_cpp_input(req: ScheduleRequestSchema) -> SolverInput:
    cpp_input = SolverInput()

    # 1. Timeslots
    cpp_timeslots = []
    for t in req.timeslots:
        if isinstance(t, int):
            cpp_timeslots.append(
                Timeslot(
                    TimeslotId(t),
                    t // 3,
                    t % 3,
                )
            )
        else:
            cpp_timeslots.append(
                Timeslot(
                    TimeslotId(t.id),
                    t.day_of_week,
                    t.slot_index,
                )
            )
    cpp_input.timeslots = cpp_timeslots

    # 2. Events
    cpp_events = []
    for e in req.events:
        pinned_st = (
            StateCoord(
                TimeslotId(e.pinned_timeslot),
                RoomId(e.pinned_room),
                InstructorId(e.pinned_instructor),
            )
            if e.is_pinned
            else StateCoord()
        )
        starting_st = (
            StateCoord(
                TimeslotId(e.starting_timeslot),
                RoomId(e.starting_room),
                InstructorId(e.starting_instructor),
            )
            if e.has_starting_state
            else StateCoord()
        )
        ev = ClassEvent(
            EventId(e.event_id),
            CohortId(e.cohort_id),
            SubjectId(e.subject_id),
            e.is_pinned,
            pinned_st,
            starting_st,
            e.has_starting_state,
        )
        ev.units = e.units
        cpp_events.append(ev)
    cpp_input.events = cpp_events

    # 3. Instructors
    cpp_instructors = {}
    for f in req.instructors:
        fac = Instructor(id=InstructorId(f.id))
        fac.max_units = f.max_units
        for sub in f.subjects:
            fac.add_subject(SubjectId(sub))
        for avail in f.availabilities:
            fac.add_availability(TimeslotId(avail))
        cpp_instructors[InstructorId(f.id)] = fac
    cpp_input.instructors = cpp_instructors

    # 4. Rooms
    cpp_rooms = {}
    for r in req.rooms:
        rm = Room(id=RoomId(r.id), modality_id=ModalityId(r.modality_id))
        for avail in r.availabilities:
            rm.add_availability(TimeslotId(avail))
        cpp_rooms[RoomId(r.id)] = rm
    cpp_input.rooms = cpp_rooms

    # 5. Subject Modalities
    cpp_input.subject_modalities = {
        SubjectId(sub): ModalityId(mod) for sub, mod in req.subject_modalities.items()
    }

    # 6. Instructor Preferences
    cpp_ins_pref = {}
    if req.instructor_preferences:
        for p in req.instructor_preferences:
            pref = SchedulePreferences()
            pref.entity_id = p.entity_id
            pref.entity_type = p.entity_type
            pref.day_preferences = {k: v / 10.0 for k, v in p.day_preferences.items()}
            pref.slot_preferences = {k: v / 10.0 for k, v in p.slot_preferences.items()}
            pref.day_weight = p.day_weight
            pref.slot_weight = p.slot_weight
            pref.gap_weight = p.gap_weight
            pref.gap_minimization_desire = p.gap_minimization_desire / 10.0
            cpp_ins_pref[InstructorId(p.entity_id)] = pref
    cpp_input.instructor_preferences = cpp_ins_pref

    # 7. Cohort Preferences
    cpp_coh_pref = {}
    if req.cohort_preferences:
        for p in req.cohort_preferences:
            pref = SchedulePreferences()
            pref.entity_id = p.entity_id
            pref.entity_type = p.entity_type
            pref.day_preferences = {k: v / 10.0 for k, v in p.day_preferences.items()}
            pref.slot_preferences = {k: v / 10.0 for k, v in p.slot_preferences.items()}
            pref.day_weight = p.day_weight
            pref.slot_weight = p.slot_weight
            pref.gap_weight = p.gap_weight
            pref.gap_minimization_desire = p.gap_minimization_desire / 10.0
            cpp_coh_pref[CohortId(p.entity_id)] = pref
    cpp_input.cohort_preferences = cpp_coh_pref

    return cpp_input


def to_cpp_config(config_schema: Optional[SolverConfigSchema]) -> SolverConfig:
    cpp_config = SolverConfig()
    if config_schema:
        cpp_config.population_size = config_schema.population_size
        cpp_config.max_generations = config_schema.max_generations
        cpp_config.stagnation_limit = config_schema.stagnation_limit
        cpp_config.stagnate_on_hard_only = config_schema.stagnate_on_hard_only
        cpp_config.lambda_initial = config_schema.lambda_initial
        cpp_config.lambda_max = config_schema.lambda_max
        cpp_config.lambda_exponent = config_schema.lambda_exponent
        cpp_config.temperature_initial = config_schema.temperature_initial
        cpp_config.cooling_rate = config_schema.cooling_rate
        cpp_config.sa_micro_iterations = config_schema.sa_micro_iterations
        cpp_config.tournament_size = config_schema.tournament_size
        cpp_config.mutation_threshold = config_schema.mutation_threshold
        cpp_config.mutation_rate = config_schema.mutation_rate
        cpp_config.crossover_probability = config_schema.crossover_probability
        cpp_config.diversity_sharing_radius = config_schema.diversity_sharing_radius
        for attr in (
            "instructor_preference_weight",
            "cohort_preference_weight",
            "cohort_gap_weight",
            "room_stability_weight",
            "instructor_workload_balance_weight",
        ):
            if hasattr(cpp_config, attr):
                setattr(cpp_config, attr, getattr(config_schema, attr))
    return cpp_config
