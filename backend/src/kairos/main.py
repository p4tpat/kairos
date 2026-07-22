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
from .database import engine, get_db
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

# Auth Router
from .auth_router import router as auth_router

app.include_router(auth_router, prefix="/api/auth", tags=["Authentication"])
app.include_router(auth_router, prefix="/auth", tags=["Authentication"])


# ---------------------------------------------------------
# 2. GraphQL Context & Endpoint Configuration
# ---------------------------------------------------------
class GraphQLContext(BaseContext):
    def __init__(self, db: Session):
        self.db = db
        super().__init__()


async def get_graphql_context(db: Session = Depends(get_db)) -> GraphQLContext:
    return GraphQLContext(db=db)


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
            )
        )

    # 6. Cohorts
    cohorts = db.query(Cohort).all()
    cohort_uuid_to_int = {c.id: i for i, c in enumerate(cohorts)}

    # 7. Events (CohortSubjectEnrollment)
    enrollments = db.query(CohortSubjectEnrollment).filter_by(term_id=term_id).all()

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

    for enrollment in enrollments:
        eid = event_id_counter
        event_id_counter += 1

        assign = assign_map.get((enrollment.cohort_id, enrollment.subject_id))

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

        events.append(
            ClassEventSchema(
                event_id=eid,
                cohort_id=cohort_uuid_to_int[enrollment.cohort_id],
                subject_id=subject_uuid_to_int[enrollment.subject_id],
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
                    gap_minimization_desire=int(
                        ip.preferences.get("gap_minimization", 0)
                    ),
                    day_weight=1.0,
                    slot_weight=1.0,
                    gap_weight=1.0,
                )
            )

    cohort_assignments = db.query(CohortAssignment).filter_by(term_id=term_id).all()
    students_by_cohort = defaultdict(list)
    for ca in cohort_assignments:
        students_by_cohort[ca.cohort_id].append(ca.student_id)

    student_prefs = (
        db.query(TimetablePreference)
        .filter_by(term_id=term_id, entity_type="student")
        .all()
    )
    prefs_by_student = {sp.entity_id: sp for sp in student_prefs}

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

        for sp in student_prefs_for_cohort:
            for item in sp.preferences.get("day_preferences", []):
                day_sums[int(item["day"])] += float(item["score"])
                day_counts[int(item["day"])] += 1
            for item in sp.preferences.get("slot_preferences", []):
                slot_sums[int(item["slot_id"])] += float(item["score"])
                slot_counts[int(item["slot_id"])] += 1
            gap_sum += float(sp.preferences.get("gap_minimization", 0))

        day_prefs = {}
        for d in range(5):
            if day_counts[d] > 0:
                day_prefs[d] = int(round(day_sums[d] / day_counts[d]))
            else:
                day_prefs[d] = 10

        slot_prefs = {}
        for s in range(3):
            if slot_counts[s] > 0:
                slot_prefs[s] = int(round(slot_sums[s] / slot_counts[s]))
            else:
                slot_prefs[s] = 10

        gap_minimization = int(round(gap_sum / len(student_prefs_for_cohort)))

        cohort_preferences.append(
            SchedulePreferencesSchema(
                entity_id=cohort_uuid_to_int[cohort_id],
                entity_type="student",
                day_preferences=day_prefs,
                slot_preferences=slot_prefs,
                gap_minimization_desire=gap_minimization,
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
def get_solver_progress(solver_id: str, db: Session = Depends(get_db)):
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
                meta["persisted"] = True
            except Exception as e:
                logger.error(f"Failed to persist solver results: {str(e)}")
        elif progress.status == SolverStatus.Failed:
            try:
                mark_solver_run_failed(db, meta, progress.error_message)
                meta["persisted"] = True
            except Exception as e:
                logger.error(f"Failed to mark solver run as failed: {str(e)}")

    return response


@app.post("/api/solvers/{solver_id}/start")
def start_solver(solver_id: str, db: Session = Depends(get_db)):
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
def pause_solver(solver_id: str):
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
def resume_solver(solver_id: str):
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
def cancel_solver(solver_id: str):
    solver = solver_manager.get_solver(solver_id)
    solver.cancel()
    return {
        "status": "cancelled",
        "message": "Cancellation command dispatched to solver.",
    }


@app.delete("/api/solvers/{solver_id}")
def delete_solver(solver_id: str):
    solver_manager.delete_solver(solver_id)
    return {"status": "deleted", "message": "Solver task removed and resources freed."}
