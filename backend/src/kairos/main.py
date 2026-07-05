import os
import uuid
import multiprocessing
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
    FacultyPersonnel,
    Room,
    SchedulePreferences,
    SolverStatus,
)

from .schemas import ScheduleRequestSchema
from .utils import status_to_str, serialize_chromosome, to_cpp_input, to_cpp_config
from .manager import SolverManager, SolverNotFoundError

# ---------------------------------------------------------
# 1. FastAPI Lifetime & Resource Management
# ---------------------------------------------------------
solver_manager = SolverManager()


@asynccontextmanager
async def lifespan(app: FastAPI):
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


# ---------------------------------------------------------
# 4. API Endpoint Handlers (REST Controls)
# ---------------------------------------------------------
@app.get("/")
def read_root():
    return {
        "status": "online",
        "engine": "Kairos C++ Core",
        "active_jobs": solver_manager.get_solvers_count(),
    }


@app.post("/solvers", status_code=status.HTTP_201_CREATED)
def create_solver(payload: ScheduleRequestSchema):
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
    except ValueError as e:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={
                "error_type": "SolvabilityConflict",
                "message": str(e),
            },
        )

    return {
        "solver_id": solver_id,
        "status": "ready",
        "message": "Stateful Solver task initialized and ready for scheduling.",
    }


@app.get("/solvers/{solver_id}/progress")
def get_solver_progress(solver_id: str):
    solver = solver_manager.get_solver(solver_id)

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
    solver = solver_manager.get_solver(solver_id)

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
    solver = solver_manager.get_solver(solver_id)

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
    solver = solver_manager.get_solver(solver_id)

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
    solver = solver_manager.get_solver(solver_id)
    solver.cancel()
    return {
        "status": "cancelled",
        "message": "Cancellation command dispatched to solver.",
    }


@app.delete("/solvers/{solver_id}")
def delete_solver(solver_id: str):
    solver_manager.delete_solver(solver_id)
    return {"status": "deleted", "message": "Solver task removed and resources freed."}
