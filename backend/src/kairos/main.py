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
    Instructor,
    Room,
    SchedulePreferences,
    SolverStatus,
    exceptions,
)

from .schemas import ScheduleRequestSchema
from .utils import status_to_str, serialize_timetable, to_cpp_input, to_cpp_config
from .manager import SolverManager, SolverNotFoundError
from .database import engine, get_db
from .models import Base

# GraphQL Imports
from strawberry.fastapi import GraphQLRouter, BaseContext
from sqlalchemy.orm import Session
from fastapi import Depends
from .graphql import schema

# ---------------------------------------------------------
# 1. FastAPI Lifetime & Resource Management
# ---------------------------------------------------------
solver_manager = SolverManager()


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Initialize the database and create tables if they do not exist
    Base.metadata.create_all(bind=engine)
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
# 2. GraphQL Context & Endpoint Configuration
# ---------------------------------------------------------
class GraphQLContext(BaseContext):
    def __init__(self, db: Session):
        self.db = db
        super().__init__()


async def get_graphql_context(db: Session = Depends(get_db)) -> GraphQLContext:
    return GraphQLContext(db=db)


graphql_router = GraphQLRouter(schema, context_getter=get_graphql_context)
app.include_router(graphql_router, prefix="/graphql")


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
        "stagnation": progress.stagnation,
        "error_message": progress.error_message or None,
    }

    # Only serialize and attach the schedule if we have a valid result
    if progress.status in [
        SolverStatus.Running,
        SolverStatus.Paused,
        SolverStatus.Completed,
    ]:
        response["best_schedule"] = serialize_timetable(progress.best_schedule)
    else:
        response["best_schedule"] = None

    return response


@app.post("/solvers/{solver_id}/start")
def start_solver(solver_id: str):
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
    return {"status": "running", "message": "Solver thread started asynchronously."}


@app.post("/solvers/{solver_id}/pause")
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
    return {"status": "paused", "message": "Pause command dispatched to solver thread."}


@app.post("/solvers/{solver_id}/resume")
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
