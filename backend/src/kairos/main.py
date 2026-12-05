import os
import uuid
import multiprocessing
from datetime import datetime, timezone
from contextlib import asynccontextmanager
from typing import List, Dict, Optional
from fastapi import FastAPI, HTTPException, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

# Import the exposed C++ bindings
from kairos import (
    ThreadPool,
    Solver,
    SolverInput,
    SolverConfig,
    ClassEvent,
    Instructor,
    Room,
    SchedulePreferences,
    SolverStatus,
    exceptions,
)

from collections import defaultdict
import logging
from typing import List, Dict, Optional, Union

from .schemas import (
    ScheduleRequestSchema,
    SolverRunRequestSchema,
    TimeslotSchema,
    ClassEventSchema,
    InstructorSchema,
    RoomSchema,
    SchedulePreferencesSchema,
)
from .utils import status_to_str, serialize_timetable, to_cpp_input, to_cpp_config
from .manager import SolverManager, SolverNotFoundError
from .database import engine, get_db, ensure_schema_up_to_date
from .models import (
    Base,
    Timeslot,
    Modality,
    Room,
    Subject,
    Instructor,
    Cohort,
    CohortSubjectEnrollment,
    Timetable,
    TimetableAssignment,
    TimetableSolverRun,
    CohortAssignment,
    InstructorBlockedTimeslot,
    RoomBlockedTimeslot,
    TimetablePreference,
    InstructorSubjectAssignment,
    Student,
    StudentSubjectAdjustment,
)

# GraphQL Imports
from strawberry.fastapi import GraphQLRouter, BaseContext
from sqlalchemy.orm import Session
from fastapi import Depends
from .graphql import schema

logger = logging.getLogger(__name__)

# ---------------------------------------------------------
# 1. FastAPI Lifetime & Resource Management
# ---------------------------------------------------------
solver_manager = SolverManager()


@asynccontextmanager
async def lifespan(app: FastAPI):
    from .auth import hash_password
    from .database import SessionLocal
    from .models import User, UserRole

    # Initialize the database and create tables if they do not exist
    Base.metadata.create_all(bind=engine)
    ensure_schema_up_to_date(engine)

    # Lightweight idempotent migration for pre-existing kairos.db files
    with engine.begin() as conn:
        cols = {
            row[1]
            for row in conn.exec_driver_sql("PRAGMA table_info(students)").fetchall()
        }
        if "is_irregular" not in cols:
            conn.exec_driver_sql(
                "ALTER TABLE students ADD COLUMN is_irregular BOOLEAN NOT NULL DEFAULT 0"
            )

    # Ensure default admin user exists
    db = SessionLocal()
    try:
        admin_user = db.query(User).filter_by(email="admin@kairos.edu").first()
        if not admin_user:
            admin_user = User(
                email="admin@kairos.edu",
                password_hash=hash_password("12345678"),
                full_name="System Administrator",
                role=UserRole.ADMIN,
                is_active=True,
                is_verified=True,
            )
            db.add(admin_user)
            db.commit()
            logger.info("Initialized default admin user admin@kairos.edu")
    except Exception as e:
        logger.warning(f"Default admin check notice: {e}")
    finally:
        db.close()

    # Validate that all timeslots in DB have start_time and end_time defined
    db_val = SessionLocal()
    try:
        from .models import Timeslot

        unpopulated_slots = (
            db_val.query(Timeslot)
            .filter((Timeslot.start_time == None) | (Timeslot.end_time == None))
            .all()
        )
        if unpopulated_slots:
            raise ValueError(
                f"Database Integrity Error: {len(unpopulated_slots)} Timeslot record(s) are missing required start_time and end_time values in database."
            )
    finally:
        db_val.close()

    yield
    # Cleanup all active solvers and release resources on shutdown
    solver_manager.shutdown()


app = FastAPI(
    title="Kairos Scheduling Engine API",
    description="High-performance, stateful C++ scheduling solver backed by pybind11 and FastAPI.",
    version="1.0.0",
    lifespan=lifespan,
)


@app.exception_handler(SolverNotFoundError)
async def solver_not_found_handler(request, exc: SolverNotFoundError):
    return JSONResponse(
        status_code=status.HTTP_404_NOT_FOUND,
        content={"detail": str(exc)},
    )


# Configure CORS Middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Auth Router & Guards
from .auth_router import (
    router as auth_router,
    require_authenticated_user,
    require_admin_user,
)
from .ai_router import router as ai_router
from .models.people.user import User

app.include_router(auth_router, prefix="/api/auth", tags=["Authentication"])
app.include_router(auth_router, prefix="/auth", tags=["Authentication"])
app.include_router(ai_router, prefix="/api/ai", tags=["AI Assistant"])


# ---------------------------------------------------------
# 2. GraphQL Context & Endpoint Configuration
# ---------------------------------------------------------
class GraphQLContext(BaseContext):
    def __init__(self, db: Session, current_user: Optional[User] = None):
        self.db = db
        self.current_user = current_user
        super().__init__()


async def get_graphql_context(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_authenticated_user),
) -> GraphQLContext:
    return GraphQLContext(db=db, current_user=current_user)


graphql_router = GraphQLRouter(schema, context_getter=get_graphql_context)
app.include_router(graphql_router, prefix="/api/graphql")


# ---------------------------------------------------------
# 3. Database to Solver Input Orchestration Helpers
# ---------------------------------------------------------
def build_schedule_request_from_db(
    db: Session,
    term_id: uuid.UUID,
    respect_pins: bool = True,
    starting_timetable_id: Optional[uuid.UUID] = None,
):
    # 1. Timeslots
    timeslots = (
        db.query(Timeslot)
        .order_by(
            Timeslot.day_of_week.asc(),
            Timeslot.slot_index.asc(),
            Timeslot.created_at.asc(),
        )
        .all()
    )
    timeslot_uuid_to_int = {ts.id: i for i, ts in enumerate(timeslots)}

    # 2. Modalities
    modalities = db.query(Modality).all()
    modality_uuid_to_int = {m.id: i for i, m in enumerate(modalities)}

    # 3. Rooms
    rooms = db.query(Room).all()
    room_uuid_to_int = {r.id: i for i, r in enumerate(rooms)}

    room_blocked_slots = defaultdict(set)
    for rb in db.query(RoomBlockedTimeslot).filter_by(term_id=term_id).all():
        room_blocked_slots[rb.room_id].add(rb.timeslot_id)

    room_schemas = []
    for r in rooms:
        availabilities = [
            timeslot_uuid_to_int[ts.id]
            for ts in timeslots
            if ts.id not in room_blocked_slots[r.id]
        ]
        room_schemas.append(
            RoomSchema(
                id=room_uuid_to_int[r.id],
                modality_id=modality_uuid_to_int[r.modality_id],
                availabilities=availabilities,
            )
        )

    # 4. Subjects
    subjects = db.query(Subject).all()
    subject_uuid_to_int = {s.id: i for i, s in enumerate(subjects)}
    subject_by_id = {s.id: s for s in subjects}

    subject_modalities = {
        subject_uuid_to_int[s.id]: modality_uuid_to_int[s.modality_id] for s in subjects
    }

    # 5. Instructors
    instructors = db.query(Instructor).all()
    instructor_uuid_to_int = {f.id: i for i, f in enumerate(instructors)}

    qualified_subjects = defaultdict(list)
    for assign in db.query(InstructorSubjectAssignment).all():
        if (
            assign.subject_id in subject_uuid_to_int
            and assign.instructor_id in instructor_uuid_to_int
        ):
            qualified_subjects[assign.instructor_id].append(
                subject_uuid_to_int[assign.subject_id]
            )

    instructor_blocked_slots = defaultdict(set)
    for ib in db.query(InstructorBlockedTimeslot).filter_by(term_id=term_id).all():
        instructor_blocked_slots[ib.instructor_id].add(ib.timeslot_id)

    instructor_schemas = []
    for f in instructors:
        availabilities = [
            timeslot_uuid_to_int[ts.id]
            for ts in timeslots
            if ts.id not in instructor_blocked_slots[f.id]
        ]
        instructor_schemas.append(
            InstructorSchema(
                id=instructor_uuid_to_int[f.id],
                subjects=qualified_subjects[f.id],
                availabilities=availabilities,
                max_units=f.max_units or 0,
            )
        )

    # 6. Cohorts & Student Assignments
    cohorts = db.query(Cohort).all()
    cohort_uuid_to_int = {c.id: i for i, c in enumerate(cohorts)}

    cohort_assignments = db.query(CohortAssignment).filter_by(term_id=term_id).all()
    students_by_cohort = defaultdict(list)
    student_to_cohort = {}
    for ca in cohort_assignments:
        students_by_cohort[ca.cohort_id].append(ca.student_id)
        student_to_cohort[ca.student_id] = ca.cohort_id

    # 7. Events (CohortSubjectEnrollment + StudentSubjectAdjustment)
    enrollments = db.query(CohortSubjectEnrollment).filter_by(term_id=term_id).all()
    adjustments = db.query(StudentSubjectAdjustment).filter_by(term_id=term_id).all()

    effective_pairs = {
        (e.cohort_id, e.subject_id)
        for e in enrollments
        if e.cohort_id in cohort_uuid_to_int and e.subject_id in subject_uuid_to_int
    }
    drops_by_pair = defaultdict(set)
    for adj in adjustments:
        cid = student_to_cohort.get(adj.student_id)
        if cid and not adj.is_addition:
            drops_by_pair[(cid, adj.subject_id)].add(adj.student_id)

    for pair, dropped_students in drops_by_pair.items():
        cohort_students = students_by_cohort.get(pair[0], [])
        if cohort_students and len(dropped_students) >= len(cohort_students):
            effective_pairs.discard(pair)

    irregular_student_ids = {
        s.id for s in db.query(Student).filter(Student.is_irregular.is_(True)).all()
    }
    offered_subjects = {sub_id for (_, sub_id) in effective_pairs}
    for adj in adjustments:
        if not adj.is_addition or adj.subject_id not in subject_uuid_to_int:
            continue
        cid = student_to_cohort.get(adj.student_id)
        if cid in cohort_uuid_to_int and (
            adj.student_id in irregular_student_ids
            or adj.subject_id not in offered_subjects
        ):
            effective_pairs.add((cid, adj.subject_id))
            offered_subjects.add(adj.subject_id)

    timetable_assignments = []
    if starting_timetable_id:
        timetable_assignments = (
            db.query(TimetableAssignment)
            .filter_by(timetable_id=starting_timetable_id)
            .all()
        )
    else:
        active_tt = (
            db.query(Timetable)
            .filter_by(term_id=term_id, is_active=True)
            .order_by(Timetable.created_at.desc())
            .first()
        )
        if not active_tt:
            active_tt = (
                db.query(Timetable)
                .filter_by(term_id=term_id)
                .order_by(Timetable.created_at.desc())
                .first()
            )
        if active_tt:
            timetable_assignments = (
                db.query(TimetableAssignment).filter_by(timetable_id=active_tt.id).all()
            )

    assign_map = {(a.cohort_id, a.subject_id): a for a in timetable_assignments}

    events = []
    event_id_counter = 1

    sorted_pairs = sorted(
        effective_pairs,
        key=lambda p: (cohort_uuid_to_int[p[0]], subject_uuid_to_int[p[1]]),
    )
    for cohort_id, subject_id in sorted_pairs:
        eid = event_id_counter
        event_id_counter += 1

        assign = assign_map.get((cohort_id, subject_id))

        is_pinned = False
        pinned_ts = None
        pinned_rm = None
        pinned_inst = None

        has_starting = False
        starting_ts = None
        starting_rm = None
        starting_inst = None

        if assign:
            ts_int = timeslot_uuid_to_int.get(assign.timeslot_id)
            rm_int = room_uuid_to_int.get(assign.room_id)
            inst_int = instructor_uuid_to_int.get(assign.instructor_id)

            if ts_int is not None and rm_int is not None and inst_int is not None:
                has_starting = True
                starting_ts = ts_int
                starting_rm = rm_int
                starting_inst = inst_int

                if respect_pins and assign.is_pinned:
                    is_pinned = True
                    pinned_ts = ts_int
                    pinned_rm = rm_int
                    pinned_inst = inst_int

        subj_obj = subject_by_id.get(subject_id)
        events.append(
            ClassEventSchema(
                event_id=eid,
                cohort_id=cohort_uuid_to_int[cohort_id],
                subject_id=subject_uuid_to_int[subject_id],
                units=(subj_obj.units if subj_obj else 0),
                is_pinned=is_pinned,
                pinned_timeslot=pinned_ts,
                pinned_room=pinned_rm,
                pinned_instructor=pinned_inst,
                has_starting_state=has_starting,
                starting_timeslot=starting_ts,
                starting_room=starting_rm,
                starting_instructor=starting_inst,
            )
        )

    # 8. Preferences
    instructor_preferences = []
    cohort_preferences = []

    inst_prefs = (
        db.query(TimetablePreference)
        .filter_by(term_id=term_id, entity_type="instructor")
        .all()
    )
    for ip in inst_prefs:
        try:
            inst_uuid = uuid.UUID(ip.entity_id)
        except ValueError:
            continue
        if inst_uuid in instructor_uuid_to_int:
            day_prefs = {}
            for item in ip.preferences.get("day_preferences", []):
                day_prefs[int(item["day"])] = int(item["score"])
            slot_prefs = {}
            for item in ip.preferences.get("slot_preferences", []):
                slot_prefs[int(item["slot_id"])] = int(item["score"])

            instructor_preferences.append(
                SchedulePreferencesSchema(
                    entity_id=instructor_uuid_to_int[inst_uuid],
                    entity_type="instructor",
                    day_preferences=day_prefs,
                    slot_preferences=slot_prefs,
                    gap_minimization_desire=max(
                        0, min(10, int(ip.preferences.get("gap_minimization", 0)))
                    ),
                    dead_days_desire=max(
                        0, min(10, int(ip.preferences.get("dead_days_minimization", 0)))
                    ),
                    day_weight=1.0,
                    slot_weight=1.0,
                    gap_weight=1.0,
                )
            )

    student_prefs = (
        db.query(TimetablePreference)
        .filter_by(term_id=term_id, entity_type="student")
        .all()
    )
    prefs_by_student = {sp.entity_id: sp for sp in student_prefs}
    active_days = sorted({ts.day_of_week for ts in timeslots}) or list(range(5))
    active_slots = sorted({ts.slot_index for ts in timeslots}) or list(range(3))

    for cohort_id, student_ids in students_by_cohort.items():
        if cohort_id not in cohort_uuid_to_int:
            continue

        student_prefs_for_cohort = [
            prefs_by_student[sid] for sid in student_ids if sid in prefs_by_student
        ]
        if not student_prefs_for_cohort:
            continue

        day_sums = defaultdict(float)
        day_counts = defaultdict(int)
        slot_sums = defaultdict(float)
        slot_counts = defaultdict(int)
        gap_sum = 0.0
        dead_days_sum = 0.0

        for sp in student_prefs_for_cohort:
            for item in sp.preferences.get("day_preferences", []):
                day_sums[int(item["day"])] += float(item["score"])
                day_counts[int(item["day"])] += 1
            for item in sp.preferences.get("slot_preferences", []):
                slot_sums[int(item["slot_id"])] += float(item["score"])
                slot_counts[int(item["slot_id"])] += 1
            gap_sum += float(sp.preferences.get("gap_minimization", 0))
            dead_days_sum += float(sp.preferences.get("dead_days_minimization", 0))

        day_prefs = {}
        for d in active_days:
            if day_counts[d] > 0:
                day_prefs[d] = int(round(day_sums[d] / day_counts[d]))
            else:
                day_prefs[d] = 10

        slot_prefs = {}
        for s in active_slots:
            if slot_counts[s] > 0:
                slot_prefs[s] = int(round(slot_sums[s] / slot_counts[s]))
            else:
                slot_prefs[s] = 10

        gap_minimization = max(
            0, min(10, int(round(gap_sum / len(student_prefs_for_cohort))))
        )
        dead_days_minimization = max(
            0, min(10, int(round(dead_days_sum / len(student_prefs_for_cohort))))
        )

        cohort_preferences.append(
            SchedulePreferencesSchema(
                entity_id=cohort_uuid_to_int[cohort_id],
                entity_type="student",
                day_preferences=day_prefs,
                slot_preferences=slot_prefs,
                gap_minimization_desire=gap_minimization,
                dead_days_desire=dead_days_minimization,
                day_weight=1.0,
                slot_weight=1.0,
                gap_weight=1.0,
            )
        )

    req_schema = ScheduleRequestSchema(
        timeslots=[
            TimeslotSchema(
                id=timeslot_uuid_to_int[ts.id],
                day_of_week=ts.day_of_week,
                slot_index=ts.slot_index,
            )
            for ts in timeslots
        ],
        events=events,
        instructors=instructor_schemas,
        rooms=room_schemas,
        subject_modalities=subject_modalities,
        instructor_preferences=instructor_preferences,
        cohort_preferences=cohort_preferences,
    )

    mappings = {
        "timeslot_int_to_uuid": {i: ts.id for i, ts in enumerate(timeslots)},
        "room_int_to_uuid": {i: r.id for i, r in enumerate(rooms)},
        "instructor_int_to_uuid": {i: f.id for i, f in enumerate(instructors)},
        "subject_int_to_uuid": {i: s.id for i, s in enumerate(subjects)},
        "cohort_int_to_uuid": {i: c.id for i, c in enumerate(cohorts)},
    }

    return req_schema, mappings


def find_db_solvability_conflicts(
    db: Session,
    req_schema: ScheduleRequestSchema,
    mappings: dict,
) -> list[dict]:
    """Identify all unsolvable events with readable section, subject, and root causes."""
    if not req_schema.events:
        return [
            {
                "event_id": None,
                "cohort": "All Sections",
                "subject_code": "",
                "subject_name": "",
                "modality": "",
                "reason": "No enrolled cohort subject events found for this term.",
            }
        ]

    if not req_schema.timeslots:
        return [
            {
                "event_id": None,
                "cohort": "Institution",
                "subject_code": "",
                "subject_name": "",
                "modality": "",
                "reason": "No timeslots are configured in the database.",
            }
        ]

    subj_uuid_map = mappings["subject_int_to_uuid"]
    coh_uuid_map = mappings["cohort_int_to_uuid"]
    inst_uuid_map = mappings["instructor_int_to_uuid"]

    subjects_by_id = {s.id: s for s in db.query(Subject).all()}
    cohorts_by_id = {c.id: c for c in db.query(Cohort).all()}
    modalities_by_id = {m.id: m for m in db.query(Modality).all()}
    instructors_by_id = {f.id: f for f in db.query(Instructor).all()}

    rooms_by_modality: dict[int, list] = defaultdict(list)
    room_avail_sets: dict[int, set[int]] = {}
    for room in req_schema.rooms:
        rooms_by_modality[room.modality_id].append(room)
        room_avail_sets[room.id] = set(room.availabilities)

    insts_by_subject: dict[int, list] = defaultdict(list)
    for inst in req_schema.instructors:
        for sid in inst.subjects:
            insts_by_subject[sid].append(inst)

    conflicts: list[dict] = []
    for ev in req_schema.events:
        if ev.is_pinned:
            continue

        subj_obj = subjects_by_id.get(subj_uuid_map.get(ev.subject_id))
        coh_obj = cohorts_by_id.get(coh_uuid_map.get(ev.cohort_id))
        mod_obj = modalities_by_id.get(subj_obj.modality_id) if subj_obj else None
        subj_code = subj_obj.code if subj_obj else f"Subject {ev.subject_id}"
        subj_name = subj_obj.description if subj_obj else ""
        cohort_code = coh_obj.code if coh_obj else f"Cohort {ev.cohort_id}"
        modality_label = mod_obj.label if mod_obj else "Unknown"

        mod_int = req_schema.subject_modalities.get(ev.subject_id)
        qual_insts = insts_by_subject.get(ev.subject_id, [])
        compat_rooms = rooms_by_modality.get(mod_int, []) if mod_int is not None else []

        has_viable_combo = any(
            tid in room_avail_sets[r.id]
            for inst in qual_insts
            for tid in inst.availabilities
            for r in compat_rooms
        )
        if has_viable_combo:
            continue

        reasons: list[str] = []
        if not qual_insts:
            reasons.append("no qualified instructors assigned")
        elif not any(inst.availabilities for inst in qual_insts):
            inst_names = ", ".join(
                f"{instructors_by_id[inst_uuid_map[i.id]].first_name} "
                f"{instructors_by_id[inst_uuid_map[i.id]].last_name}"
                for i in qual_insts[:3]
                if inst_uuid_map.get(i.id) in instructors_by_id
            )
            reasons.append(
                f"all qualified instructors ({inst_names or len(qual_insts)}) have 0 open timeslots"
            )

        if not compat_rooms:
            reasons.append(f"no rooms configured with modality '{modality_label}'")
        elif not any(room_avail_sets[r.id] for r in compat_rooms):
            reasons.append(
                f"all rooms for modality '{modality_label}' have 0 open timeslots"
            )

        if not reasons:
            reasons.append(
                f"qualified instructors and '{modality_label}' rooms share no common open timeslot"
            )

        conflicts.append(
            {
                "event_id": ev.event_id,
                "cohort": cohort_code,
                "subject_code": subj_code,
                "subject_name": subj_name,
                "modality": modality_label,
                "reason": "; ".join(reasons),
            }
        )

    return conflicts


def format_solvability_conflicts(conflicts: list[dict], limit: int = 12) -> str:
    """Format solvability conflicts into a concise, scannable multi-line message."""
    header = (
        f"Found {len(conflicts)} solvability conflict"
        f"{'' if len(conflicts) == 1 else 's'} blocking solver initialization:"
    )
    lines = [header]
    for conflict in conflicts[:limit]:
        label = (
            f"{conflict['cohort']} — {conflict['subject_code']}"
            if conflict["subject_code"]
            else conflict["cohort"]
        )
        if conflict.get("subject_name"):
            label += f" ({conflict['subject_name']})"
        lines.append(f"• {label}: {conflict['reason']}")
    if len(conflicts) > limit:
        lines.append(f"• ...and {len(conflicts) - limit} more conflict(s).")
    return "\n".join(lines)


def explain_schedule_hard_violations(
    db: Session,
    best_schedule,
    req_schema: Optional[ScheduleRequestSchema],
    mappings: dict,
    limit: int = 8,
) -> list[str]:
    """Inspect a completed schedule with hard violations and return plain-English causes."""
    if not best_schedule or not getattr(best_schedule, "assignments", None):
        return []

    day_names = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]
    subjects_by_id = {s.id: s for s in db.query(Subject).all()}
    instructors_by_id = {i.id: i for i in db.query(Instructor).all()}
    rooms_by_id = {r.id: r for r in db.query(Room).all()}
    cohorts_by_id = {c.id: c for c in db.query(Cohort).all()}
    timeslots_by_id = {t.id: t for t in db.query(Timeslot).all()}

    subj_u = mappings.get("subject_int_to_uuid", {})
    inst_u = mappings.get("instructor_int_to_uuid", {})
    room_u = mappings.get("room_int_to_uuid", {})
    coh_u = mappings.get("cohort_int_to_uuid", {})
    ts_u = mappings.get("timeslot_int_to_uuid", {})

    def ts_label(tid_int: int) -> str:
        t = timeslots_by_id.get(ts_u.get(tid_int))
        if not t:
            return f"Slot #{tid_int}"
        d = (
            day_names[t.day_of_week]
            if 0 <= t.day_of_week < len(day_names)
            else f"Day {t.day_of_week}"
        )
        if t.start_time and t.end_time:
            return f"{d} {t.start_time}-{t.end_time}"
        return f"{d} Slot {t.slot_index + 1}"

    inst_schema = {i.id: i for i in req_schema.instructors} if req_schema else {}
    room_schema = {r.id: r for r in req_schema.rooms} if req_schema else {}

    inst_units: dict[int, int] = defaultdict(int)
    inst_slots: dict[tuple[int, int], list[str]] = defaultdict(list)
    room_slots: dict[tuple[int, int], list[str]] = defaultdict(list)
    coh_slots: dict[tuple[int, int], list[str]] = defaultdict(list)
    details: list[str] = []

    # Check global capacity bottleneck if req_schema is available
    if req_schema:
        total_demanded_units = sum(
            subjects_by_id[subj_u[ev.subject_id]].units
            for ev in req_schema.events
            if ev.subject_id in subj_u and subj_u[ev.subject_id] in subjects_by_id
        )
        usable_inst_units = sum(
            i.max_units for i in req_schema.instructors if i.subjects
        )
        idle_insts = [
            f"{instructors_by_id[inst_u[i.id]].first_name} {instructors_by_id[inst_u[i.id]].last_name}"
            for i in req_schema.instructors
            if not i.subjects and i.id in inst_u and inst_u[i.id] in instructors_by_id
        ]
        if total_demanded_units > usable_inst_units:
            msg = (
                f"Teaching capacity shortage: {total_demanded_units} enrolled units exceed "
                f"{usable_inst_units} usable instructor max units"
            )
            if idle_insts:
                msg += (
                    f" ({', '.join(idle_insts[:3])} have 0 qualified subjects assigned)"
                )
            details.append(msg)

    for g in best_schedule.assignments:
        iid = int(g.state.instructor_id)
        rid = int(g.state.room_id)
        tid = int(g.state.timeslot_id)
        sid = int(g.event.subject_id)
        cid = int(g.event.cohort_id)

        subj_obj = subjects_by_id.get(subj_u.get(sid))
        inst_obj = instructors_by_id.get(inst_u.get(iid))
        room_obj = rooms_by_id.get(room_u.get(rid))
        coh_obj = cohorts_by_id.get(coh_u.get(cid))

        subj_code = subj_obj.code if subj_obj else f"Subject {sid}"
        coh_code = coh_obj.code if coh_obj else f"Section {cid}"
        inst_name = (
            f"{inst_obj.first_name} {inst_obj.last_name}"
            if inst_obj
            else f"Instructor {iid}"
        )
        room_code = room_obj.code if room_obj else f"Room {rid}"

        if subj_obj:
            inst_units[iid] += subj_obj.units
        inst_slots[(iid, tid)].append(f"{coh_code} {subj_code}")
        room_slots[(rid, tid)].append(f"{coh_code} {subj_code}")
        coh_slots[(cid, tid)].append(subj_code)

        isc = inst_schema.get(iid)
        if isc and sid not in set(isc.subjects):
            details.append(
                f"{inst_name} was assigned {subj_code} without qualification"
            )
        if isc and tid not in set(isc.availabilities):
            details.append(
                f"{inst_name} is unavailable during {ts_label(tid)} ({subj_code})"
            )
        rsc = room_schema.get(rid)
        if rsc and tid not in set(rsc.availabilities):
            details.append(
                f"Room {room_code} is blocked during {ts_label(tid)} ({subj_code})"
            )

    for iid, assigned_u in inst_units.items():
        max_u = (
            inst_schema[iid].max_units
            if iid in inst_schema
            else (
                instructors_by_id[inst_u[iid]].max_units
                if inst_u.get(iid) in instructors_by_id
                else 18
            )
        )
        if assigned_u > max_u:
            inst_obj = instructors_by_id.get(inst_u.get(iid))
            inst_name = (
                f"{inst_obj.first_name} {inst_obj.last_name}"
                if inst_obj
                else f"Instructor {iid}"
            )
            details.append(
                f"Instructor overload: {inst_name} assigned {assigned_u} units (max {max_u} units)"
            )

    for (iid, tid), classes in inst_slots.items():
        if len(classes) > 1:
            inst_obj = instructors_by_id.get(inst_u.get(iid))
            inst_name = (
                f"{inst_obj.first_name} {inst_obj.last_name}"
                if inst_obj
                else f"Instructor {iid}"
            )
            details.append(
                f"Instructor double-booking: {inst_name} has {len(classes)} classes at {ts_label(tid)} ({', '.join(classes[:3])})"
            )

    for (rid, tid), classes in room_slots.items():
        if len(classes) > 1:
            room_obj = rooms_by_id.get(room_u.get(rid))
            room_code = room_obj.code if room_obj else f"Room {rid}"
            details.append(
                f"Room conflict: {room_code} double-booked at {ts_label(tid)} ({', '.join(classes[:3])})"
            )

    for (cid, tid), classes in coh_slots.items():
        if len(classes) > 1:
            coh_obj = cohorts_by_id.get(coh_u.get(cid))
            coh_code = coh_obj.code if coh_obj else f"Section {cid}"
            details.append(
                f"Section clash: {coh_code} has {len(classes)} classes at {ts_label(tid)} ({', '.join(classes[:3])})"
            )

    # Deduplicate preserving order
    seen = set()
    unique = []
    for item in details:
        if item not in seen:
            seen.add(item)
            unique.append(item)
    return unique[:limit]


def persist_solver_results(db: Session, solver_id: str, best_schedule, meta: dict):
    term_uuid = uuid.UUID(meta["term_id"])
    run_uuid = uuid.UUID(meta["solver_run_id"])
    mappings = meta["mappings"]

    run_record = db.get(TimetableSolverRun, run_uuid)
    if run_record:
        run_record.status = "completed"
        run_record.completed_at = datetime.now(timezone.utc)
        run_record.energy_score = best_schedule.energy
        run_record.result = {
            "energy": best_schedule.energy,
            "adjusted_energy": best_schedule.adjusted_energy,
            "hard_violations": best_schedule.hard_total,
            "soft_violations": best_schedule.soft_total,
        }

    if best_schedule.hard_total > 0:
        conflict_details = explain_schedule_hard_violations(
            db, best_schedule, meta.get("req_schema"), mappings
        )
        warning = (
            f"Solver stopped with {best_schedule.hard_total} hard constraint violation(s). "
            "Assignments were not saved to the conflict-free schedule."
        )
        if conflict_details:
            warning += "\n• " + "\n• ".join(conflict_details)
        else:
            warning += " Click Diagnose with AI for detailed guidance."
        meta["persistence_warning"] = warning
        if run_record and isinstance(run_record.result, dict):
            run_record.result = {
                **run_record.result,
                "persistence_warning": warning,
                "hard_conflict_details": conflict_details,
            }
        db.commit()
        return

    # Target existing draft timetable or current active draft for term
    target_timetable_id = meta.get("target_timetable_id") or meta.get(
        "starting_timetable_id"
    )
    timetable = None

    if target_timetable_id:
        try:
            timetable = db.get(Timetable, uuid.UUID(target_timetable_id))
        except Exception:
            timetable = None

    if not timetable:
        timetable = (
            db.query(Timetable).filter_by(term_id=term_uuid, is_active=True).first()
        )

    if not timetable:
        timetable = (
            db.query(Timetable)
            .filter_by(term_id=term_uuid)
            .order_by(Timetable.created_at.desc())
            .first()
        )

    if timetable:
        timetable.solver_run_id = run_uuid
        # Clear previous assignments for this draft timetable
        db.query(TimetableAssignment).filter_by(timetable_id=timetable.id).delete()
    else:
        # Create new Timetable record only if no draft exists
        timetable = Timetable(term_id=term_uuid, is_active=True, solver_run_id=run_uuid)
        db.add(timetable)
        db.flush()

    timeslot_map = mappings["timeslot_int_to_uuid"]
    room_map = mappings["room_int_to_uuid"]
    instructor_map = mappings["instructor_int_to_uuid"]
    subject_map = mappings["subject_int_to_uuid"]
    cohort_map = mappings["cohort_int_to_uuid"]

    for g in best_schedule.assignments:
        cohort_uuid = cohort_map[int(g.event.cohort_id)]
        subject_uuid = subject_map[int(g.event.subject_id)]
        timeslot_uuid = timeslot_map[int(g.state.timeslot_id)]
        room_uuid = room_map[int(g.state.room_id)]
        instructor_uuid = instructor_map[int(g.state.instructor_id)]
        is_pinned = bool(g.event.is_pinned)

        assign = TimetableAssignment(
            timetable_id=timetable.id,
            cohort_id=cohort_uuid,
            subject_id=subject_uuid,
            instructor_id=instructor_uuid,
            room_id=room_uuid,
            timeslot_id=timeslot_uuid,
            is_pinned=is_pinned,
        )
        db.add(assign)

    try:
        db.commit()
        meta["persisted_timetable_id"] = str(timetable.id)
    except Exception as e:
        db.rollback()
        warning = f"Schedule generated but skipped DB assignment persistence due to constraint conflict: {str(e)}"
        meta["persistence_warning"] = warning
        run_record = db.get(TimetableSolverRun, run_uuid)
        if run_record:
            run_record.status = "completed"
            run_record.completed_at = datetime.now(timezone.utc)
            run_record.energy_score = best_schedule.energy
            run_record.result = {
                "energy": best_schedule.energy,
                "adjusted_energy": best_schedule.adjusted_energy,
                "hard_violations": best_schedule.hard_total,
                "soft_violations": best_schedule.soft_total,
                "persistence_warning": warning,
            }
            db.commit()


def mark_solver_run_failed(db: Session, meta: dict, error_message: str):
    run_uuid = uuid.UUID(meta["solver_run_id"])
    run_record = db.get(TimetableSolverRun, run_uuid)
    if run_record:
        run_record.status = "failed"
        run_record.completed_at = datetime.now(timezone.utc)
        run_record.result = {"error": error_message or "Solver execution failed."}
        db.commit()


# ---------------------------------------------------------
# 4. API Endpoint Handlers (REST Controls)
# ---------------------------------------------------------
@app.get("/")
@app.get("/api")
@app.get("/api/")
def read_root():
    return {
        "status": "online",
        "engine": "Kairos C++ Core",
        "active_jobs": solver_manager.get_solvers_count(),
    }


@app.post("/api/solvers", status_code=status.HTTP_201_CREATED)
def create_solver(
    payload: Union[SolverRunRequestSchema, ScheduleRequestSchema],
    db: Session = Depends(get_db),
    _admin: User = Depends(require_admin_user),
):
    if isinstance(payload, SolverRunRequestSchema):
        term_uuid = uuid.UUID(payload.term_id)
        target_or_starting = (
            payload.target_timetable_id or payload.starting_timetable_id
        )
        starting_uuid = uuid.UUID(target_or_starting) if target_or_starting else None

        # 1. Create a solver run record in the DB
        run_record = TimetableSolverRun(
            status="pending",
            parameters=payload.config.model_dump() if payload.config else {},
            started_at=datetime.now(timezone.utc),
        )
        db.add(run_record)
        db.flush()
        db.commit()

        # 2. Query DB and construct inputs
        try:
            req_schema, mappings = build_schedule_request_from_db(
                db, term_uuid, payload.respect_pins, starting_uuid
            )
        except Exception as e:
            run_record.status = "failed"
            run_record.completed_at = datetime.now(timezone.utc)
            run_record.result = {"error": f"Database query failed: {str(e)}"}
            db.commit()
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Failed to query database for term {payload.term_id}: {str(e)}",
            )

        conflicts = find_db_solvability_conflicts(db, req_schema, mappings)
        if conflicts:
            msg = format_solvability_conflicts(conflicts)
            run_record.status = "failed"
            run_record.completed_at = datetime.now(timezone.utc)
            run_record.result = {"error": msg, "conflicts": conflicts}
            db.commit()
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail={
                    "error_type": "SolvabilityConflictError",
                    "message": msg,
                    "conflicts": conflicts,
                },
            )

        try:
            cpp_input = to_cpp_input(req_schema)
            cpp_config = to_cpp_config(payload.config)
        except Exception as e:
            run_record.status = "failed"
            run_record.completed_at = datetime.now(timezone.utc)
            run_record.result = {"error": f"Data marshalling failed: {str(e)}"}
            db.commit()
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Data marshalling failed: {str(e)}",
            )

        try:
            solver_id = solver_manager.create_solver(cpp_input, cpp_config)
            solver_manager.set_metadata(
                solver_id,
                {
                    "term_id": str(term_uuid),
                    "solver_run_id": str(run_record.id),
                    "target_timetable_id": payload.target_timetable_id
                    or payload.starting_timetable_id,
                    "starting_timetable_id": payload.starting_timetable_id,
                    "mappings": mappings,
                    "req_schema": req_schema,
                    "persisted": False,
                },
            )
        except (exceptions.InvalidSolverInputError, exceptions.SolverError) as e:
            run_record.status = "failed"
            run_record.completed_at = datetime.now(timezone.utc)
            run_record.result = {"error": str(e)}
            db.commit()
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail={
                    "error_type": type(e).__name__,
                    "message": str(e),
                },
            )

        return {
            "solver_id": solver_id,
            "status": "ready",
            "message": "Stateful Solver task initialized and ready for scheduling.",
        }
    else:
        # Legacy raw payload flow (e.g. from existing test suite)
        try:
            cpp_input = to_cpp_input(payload)
            cpp_config = to_cpp_config(payload.config)
        except Exception as e:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Data marshalling failed: {str(e)}",
            )

        try:
            solver_id = solver_manager.create_solver(cpp_input, cpp_config)
        except (exceptions.InvalidSolverInputError, exceptions.SolverError) as e:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail={
                    "error_type": type(e).__name__,
                    "message": str(e),
                },
            )

        return {
            "solver_id": solver_id,
            "status": "ready",
            "message": "Stateful Solver task initialized and ready for scheduling.",
        }


@app.get("/api/solvers/{solver_id}/progress")
def get_solver_progress(
    solver_id: str,
    db: Session = Depends(get_db),
    _admin: User = Depends(require_admin_user),
):
    solver = solver_manager.get_solver(solver_id)
    progress = solver.get_progress()

    response = {
        "status": status_to_str(progress.status),
        "current_generation": progress.current_generation,
        "best_energy": progress.best_energy,
        "hard_violations": progress.hard_violations,
        "stagnation": progress.stagnation,
        "error_message": progress.error_message or None,
    }

    if progress.status in [
        SolverStatus.Running,
        SolverStatus.Paused,
        SolverStatus.Completed,
    ]:
        response["best_schedule"] = serialize_timetable(progress.best_schedule)
    else:
        response["best_schedule"] = None

    # Handle database updates for Completed / Failed statuses
    meta = solver_manager.get_metadata(solver_id)
    if meta and not meta["persisted"]:
        if progress.status == SolverStatus.Completed:
            try:
                persist_solver_results(db, solver_id, progress.best_schedule, meta)
            except Exception as e:
                logger.error(f"Failed to persist solver results: {str(e)}")
                meta["persistence_warning"] = str(e)
            finally:
                meta["persisted"] = True
        elif progress.status == SolverStatus.Failed:
            try:
                mark_solver_run_failed(db, meta, progress.error_message)
                meta["persisted"] = True
            except Exception as e:
                logger.error(f"Failed to mark solver run as failed: {str(e)}")

    if meta:
        response["persistence_warning"] = meta.get("persistence_warning")
        response["timetable_id"] = meta.get("persisted_timetable_id") or meta.get(
            "target_timetable_id"
        )

    return response


@app.post("/api/solvers/{solver_id}/start")
def start_solver(
    solver_id: str,
    db: Session = Depends(get_db),
    _admin: User = Depends(require_admin_user),
):
    solver = solver_manager.get_solver(solver_id)
    meta = solver_manager.get_metadata(solver_id)
    try:
        solver.start()
        if meta:
            run_uuid = uuid.UUID(meta["solver_run_id"])
            run_record = db.get(TimetableSolverRun, run_uuid)
            if run_record:
                run_record.status = "running"
                db.commit()
    except exceptions.SolverError as e:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={
                "error_type": type(e).__name__,
                "message": str(e),
            },
        )
    return {"status": "running", "message": "Solver thread started asynchronously."}


@app.post("/api/solvers/{solver_id}/pause")
def pause_solver(
    solver_id: str,
    _admin: User = Depends(require_admin_user),
):
    solver = solver_manager.get_solver(solver_id)
    try:
        solver.pause()
    except exceptions.SolverError as e:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={
                "error_type": type(e).__name__,
                "message": str(e),
            },
        )
    return {
        "status": "paused",
        "message": "Pause command dispatched to solver thread.",
    }


@app.post("/api/solvers/{solver_id}/resume")
def resume_solver(
    solver_id: str,
    _admin: User = Depends(require_admin_user),
):
    solver = solver_manager.get_solver(solver_id)
    try:
        solver.start()
    except exceptions.SolverError as e:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={
                "error_type": type(e).__name__,
                "message": str(e),
            },
        )
    return {"status": "running", "message": "Solver thread resumed asynchronously."}


@app.post("/api/solvers/{solver_id}/cancel")
def cancel_solver(
    solver_id: str,
    _admin: User = Depends(require_admin_user),
):
    solver = solver_manager.get_solver(solver_id)
    solver.cancel()
    return {
        "status": "cancelled",
        "message": "Cancellation command dispatched to solver.",
    }


@app.delete("/api/solvers/{solver_id}")
def delete_solver(
    solver_id: str,
    _admin: User = Depends(require_admin_user),
):
    solver_manager.delete_solver(solver_id)
    return {"status": "deleted", "message": "Solver task removed and resources freed."}
