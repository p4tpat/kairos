import os
import uuid
import multiprocessing
from contextlib import asynccontextmanager
from typing import List, Dict, Optional
from fastapi import FastAPI, HTTPException, status
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

# Import the exposed C++ bindings
from kairos import (
    ThreadPool,
    Solver,
    SolverInput,
    SolverConfig,
    ClassEvent,
    FacultyPersonnel,
    Room,
    SchedulePreferences,
    SolverStatus,
)

# ---------------------------------------------------------
# 1. FastAPI Lifetime & Resource Management
# ---------------------------------------------------------
global_pool: Optional[ThreadPool] = None
active_solvers: Dict[str, Solver] = {}


@asynccontextmanager
async def lifespan(app: FastAPI):
    global global_pool
    # Initialize global C++ ThreadPool with available CPU cores
    num_threads = multiprocessing.cpu_count()
    global_pool = ThreadPool(num_threads)
    print(
        f"Kairos native C++ ThreadPool initialized with {num_threads} worker threads."
    )

    yield

    # Cleanup all active solvers and release resources
    active_solvers.clear()
    global_pool = None
    print("Kairos native C++ ThreadPool shut down successfully.")


app = FastAPI(
    title="Kairos Scheduling Engine API",
    description="High-performance, stateful C++ scheduling solver backed by pybind11 and FastAPI.",
    version="1.0.0",
    lifespan=lifespan,
)

# Configure CORS Middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ---------------------------------------------------------
# 2. Pydantic Input/Output Schemas
# ---------------------------------------------------------
class ClassEventSchema(BaseModel):
    event_id: int
    section_id: int
    subject_id: int


class FacultyPersonnelSchema(BaseModel):
    id: int
    subjects: List[int]
    availabilities: List[int]


class RoomSchema(BaseModel):
    id: int
    category_id: int
    availabilities: List[int]


class SchedulePreferencesSchema(BaseModel):
    entity_id: int
    entity_type: str = Field(..., description="Must be either 'faculty' or 'student'")
    day_preferences: Dict[int, int] = Field(
        default_factory=dict, description="Day index (0-4) -> rating (0-10)"
    )
    slot_preferences: Dict[int, int] = Field(
        default_factory=dict, description="Slot index (0-2) -> rating (0-10)"
    )
    gap_minimization_desire: int = Field(0, ge=0, le=10)
    day_weight: float = 0.0
    slot_weight: float = 0.0
    gap_weight: float = 0.0


class SolverConfigSchema(BaseModel):
    population_size: int = Field(50, ge=2, le=500, description="GA population size")
    max_generations: int = Field(
        1000, ge=1, le=100000, description="Maximum generation count"
    )
    lambda_initial: float = Field(
        100.0, ge=0.0, description="Initial hard penalty weight"
    )
    lambda_max: float = Field(
        10000.0, ge=0.0, description="Maximum hard penalty weight"
    )
    lambda_exponent: float = Field(
        2.0, ge=0.1, description="Penalty escalation exponent"
    )
    temperature_initial: float = Field(
        100.0, ge=0.0, description="SA initial temperature"
    )
    cooling_rate: float = Field(
        0.95, gt=0.0, lt=1.0, description="SA geometric cooling rate"
    )
    sa_micro_iterations: int = Field(
        5, ge=0, le=100, description="SA iterations per offspring"
    )
    tournament_size: int = Field(
        3, ge=2, le=20, description="Tournament selection size"
    )
    mutation_threshold: float = Field(
        0.1, ge=0.0, description="Minimum penalty to trigger mutation"
    )
    mutation_rate: float = Field(
        0.05, ge=0.0, le=1.0, description="Base mutation rate for GA"
    )
    crossover_probability: float = Field(
        0.5, ge=0.0, le=1.0, description="Per-gene crossover probability"
    )
    diversity_sharing_radius: float = Field(
        0.1, ge=0.0, le=1.0, description="Niche sharing similarity radius fraction"
    )


class ScheduleRequestSchema(BaseModel):
    timeslots: List[int] = Field(
        ..., description="Master list of all valid Timeslot IDs"
    )
    events: List[ClassEventSchema]
    faculty: List[FacultyPersonnelSchema]
    rooms: List[RoomSchema]
    subject_categories: Dict[int, int] = Field(
        ..., description="Subject ID -> Category ID mapping"
    )
    faculty_preferences: Optional[List[SchedulePreferencesSchema]] = None
    section_preferences: Optional[List[SchedulePreferencesSchema]] = None
    config: Optional[SolverConfigSchema] = None


# Helper to serialize C++ SolverStatus to Python strings
def status_to_str(cpp_status: SolverStatus) -> str:
    mapping = {
        SolverStatus.Uninitialized: "uninitialized",
        SolverStatus.Ready: "ready",
        SolverStatus.Running: "running",
        SolverStatus.Paused: "paused",
        SolverStatus.Completed: "completed",
        SolverStatus.Failed: "failed",
    }
    return mapping.get(cpp_status, "unknown")


# Helper to serialize C++ Chromosome (best schedule) to Python dict
def serialize_chromosome(chrom) -> dict:
    genes = []
    for g in chrom.genes:
        genes.append(
            {
                "event_id": g.event.event_id.value,
                "section_id": g.event.section_id.value,
                "subject_id": g.event.subject_id.value,
                "timeslot_id": g.state.timeslot_id.value,
                "room_id": g.state.room_id.value,
                "faculty_id": g.state.faculty_id.value,
                "hard_penalty": g.hard_penalty,
                "soft_penalty": g.soft_penalty,
                "gene_penalty": g.gene_penalty,
            }
        )
    return {
        "energy": chrom.energy,
        "adjusted_energy": chrom.adjusted_energy,
        "hard_violations": chrom.hard_total,
        "soft_violations": chrom.soft_total,
        "zobrist_hash": chrom.zobrist_hash,
        "genes": genes,
    }


# ---------------------------------------------------------
# 3. Type Conversion: Python Schema -> C++ Input Struct
# ---------------------------------------------------------
def to_cpp_input(req: ScheduleRequestSchema) -> SolverInput:
    cpp_input = SolverInput()

    # 1. Timeslots
    cpp_input.timeslots = req.timeslots

    # 2. Events
    cpp_events = []
    for e in req.events:
        cpp_events.append(ClassEvent(e.event_id, e.section_id, e.subject_id))
    cpp_input.events = cpp_events

    # 3. Faculty
    cpp_faculty = {}
    for f in req.faculty:
        fac = FacultyPersonnel()
        fac.id = f.id
        for sub in f.subjects:
            fac.add_subject(sub)
        for avail in f.availabilities:
            fac.add_availability(avail)
        cpp_faculty[f.id] = fac
    cpp_input.faculty = cpp_faculty

    # 4. Rooms
    cpp_rooms = {}
    for r in req.rooms:
        rm = Room()
        rm.id = r.id
        rm.category_id = r.category_id
        for avail in r.availabilities:
            rm.add_availability(avail)
        cpp_rooms[r.id] = rm
    cpp_input.rooms = cpp_rooms

    # 5. Subject Categories
    cpp_input.subject_categories = req.subject_categories

    # 6. Faculty Preferences
    cpp_fac_pref = {}
    if req.faculty_preferences:
        for p in req.faculty_preferences:
            pref = SchedulePreferences()
            pref.entity_id = p.entity_id
            pref.entity_type = p.entity_type
            pref.day_preferences = p.day_preferences
            pref.slot_preferences = p.slot_preferences
            pref.day_weight = p.day_weight
            pref.slot_weight = p.slot_weight
            pref.gap_weight = p.gap_weight
            pref.gap_minimization_desire = p.gap_minimization_desire
            cpp_fac_pref[p.entity_id] = pref
    cpp_input.faculty_preferences = cpp_fac_pref

    # 7. Section Preferences
    cpp_sec_pref = {}
    if req.section_preferences:
        for p in req.section_preferences:
            pref = SchedulePreferences()
            pref.entity_id = p.entity_id
            pref.entity_type = p.entity_type
            pref.day_preferences = p.day_preferences
            pref.slot_preferences = p.slot_preferences
            pref.day_weight = p.day_weight
            pref.slot_weight = p.slot_weight
            pref.gap_weight = p.gap_weight
            pref.gap_minimization_desire = p.gap_minimization_desire
            cpp_sec_pref[p.entity_id] = pref
    cpp_input.section_preferences = cpp_sec_pref

    return cpp_input


# ---------------------------------------------------------
# 4. API Endpoint Handlers (REST Controls)
# ---------------------------------------------------------
@app.get("/")
def read_root():
    return {
        "status": "online",
        "engine": "Kairos C++ Core",
        "active_jobs": len(active_solvers),
    }


@app.post("/solvers", status_code=status.HTTP_201_CREATED)
def create_solver(payload: ScheduleRequestSchema):
    if global_pool is None:
        raise HTTPException(
            status_code=500, detail="C++ Engine ThreadPool is not initialized."
        )

    # 1. Map Python payload to native C++ input
    try:
        cpp_input = to_cpp_input(payload)
    except Exception as e:
        raise HTTPException(
            status_code=400, detail=f"Data marshalling failed: {str(e)}"
        )

    # 2. Instantiate stateful C++ Solver task bound to the global thread pool
    solver = Solver(global_pool)

    # 3. Build optional SolverConfig from payload
    cpp_config = SolverConfig()
    if payload.config:
        cpp_config.population_size = payload.config.population_size
        cpp_config.max_generations = payload.config.max_generations
        cpp_config.lambda_initial = payload.config.lambda_initial
        cpp_config.lambda_max = payload.config.lambda_max
        cpp_config.lambda_exponent = payload.config.lambda_exponent
        cpp_config.temperature_initial = payload.config.temperature_initial
        cpp_config.cooling_rate = payload.config.cooling_rate
        cpp_config.sa_micro_iterations = payload.config.sa_micro_iterations
        cpp_config.tournament_size = payload.config.tournament_size
        cpp_config.mutation_threshold = payload.config.mutation_threshold
        cpp_config.mutation_rate = payload.config.mutation_rate
        cpp_config.crossover_probability = payload.config.crossover_probability
        cpp_config.diversity_sharing_radius = payload.config.diversity_sharing_radius

    solver.init(cpp_input, cpp_config)

    # 3. Check for immediate fail-fast CP solvability conflicts
    progress = solver.get_progress()
    if progress.status == SolverStatus.Failed:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={
                "error_type": "SolvabilityConflict",
                "message": progress.error_message,
            },
        )

    # 4. Register the solver instance
    solver_id = str(uuid.uuid4())
    active_solvers[solver_id] = solver

    return {
        "solver_id": solver_id,
        "status": "ready",
        "message": "Stateful Solver task initialized and ready for scheduling.",
    }


@app.get("/solvers/{solver_id}/progress")
def get_solver_progress(solver_id: str):
    solver = active_solvers.get(solver_id)
    if solver is None:
        raise HTTPException(status_code=404, detail="Solver job not found.")

    # Query thread-safe C++ progress snapshot
    progress = solver.get_progress()

    response = {
        "status": status_to_str(progress.status),
        "current_generation": progress.current_generation,
        "best_energy": progress.best_energy,
        "hard_violations": progress.hard_violations,
        "error_message": progress.error_message or None,
    }

    # Only serialize and attach the schedule if we have a valid result
    if progress.status in [
        SolverStatus.Running,
        SolverStatus.Paused,
        SolverStatus.Completed,
    ]:
        response["best_schedule"] = serialize_chromosome(progress.best_schedule)
    else:
        response["best_schedule"] = None

    return response


@app.post("/solvers/{solver_id}/start")
def start_solver(solver_id: str):
    solver = active_solvers.get(solver_id)
    if solver is None:
        raise HTTPException(status_code=404, detail="Solver job not found.")

    progress = solver.get_progress()
    if progress.status not in [SolverStatus.Ready, SolverStatus.Paused]:
        raise HTTPException(
            status_code=400,
            detail=f"Cannot start solver from state: {status_to_str(progress.status)}",
        )

    # Starts background execution loop in the native thread pool
    solver.start()
    return {"status": "running", "message": "Solver thread started asynchronously."}


@app.post("/solvers/{solver_id}/pause")
def pause_solver(solver_id: str):
    solver = active_solvers.get(solver_id)
    if solver is None:
        raise HTTPException(status_code=404, detail="Solver job not found.")

    progress = solver.get_progress()
    if progress.status != SolverStatus.Running:
        raise HTTPException(
            status_code=400,
            detail=f"Cannot pause solver when it is not running (Current: {status_to_str(progress.status)})",
        )

    solver.pause()
    return {"status": "paused", "message": "Pause command dispatched to solver thread."}


@app.post("/solvers/{solver_id}/resume")
def resume_solver(solver_id: str):
    solver = active_solvers.get(solver_id)
    if solver is None:
        raise HTTPException(status_code=404, detail="Solver job not found.")

    progress = solver.get_progress()
    if progress.status != SolverStatus.Paused:
        raise HTTPException(
            status_code=400,
            detail=f"Cannot resume solver when it is not paused (Current: {status_to_str(progress.status)})",
        )

    solver.resume()
    return {"status": "running", "message": "Solver thread resumed asynchronously."}


@app.post("/solvers/{solver_id}/cancel")
def cancel_solver(solver_id: str):
    solver = active_solvers.get(solver_id)
    if solver is None:
        raise HTTPException(status_code=404, detail="Solver job not found.")

    solver.cancel()
    return {
        "status": "cancelled",
        "message": "Cancellation command dispatched to solver.",
    }


@app.delete("/solvers/{solver_id}")
def delete_solver(solver_id: str):
    solver = active_solvers.pop(solver_id, None)
    if solver is None:
        raise HTTPException(status_code=404, detail="Solver job not found.")

    # Safe cancel in case it was running
    solver.cancel()
    return {"status": "deleted", "message": "Solver task removed and resources freed."}
