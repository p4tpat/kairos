try:
    from .scheduler_core import (
        EventId,
        CohortId,
        SubjectId,
        TimeslotId,
        RoomId,
        InstructorId,
        ModalityId,
        ClassEvent,
        StateCoord,
        Timeslot,
        Assignment,
        Timetable,
        Instructor,
        Room,
        SchedulePreferences,
        SolverInput,
        SolverOutput,
        SolverStatus,
        SolverProgress,
        SolverConfig,
        ThreadPool,
        Solver,
        exceptions,
    )
except ImportError as e:
    raise ImportError(
        "C++ scheduler_core extension is not compiled or could not be loaded. "
        "Please compile and install the package locally by running:\n"
        "  uv pip install -e ."
    ) from e

__all__ = [
    "EventId",
    "CohortId",
    "SubjectId",
    "TimeslotId",
    "RoomId",
    "InstructorId",
    "ModalityId",
    "ClassEvent",
    "StateCoord",
    "Timeslot",
    "Assignment",
    "Timetable",
    "Instructor",
    "Room",
    "SchedulePreferences",
    "SolverInput",
    "SolverOutput",
    "SolverStatus",
    "SolverProgress",
    "SolverConfig",
    "ThreadPool",
    "Solver",
    "exceptions",
]
