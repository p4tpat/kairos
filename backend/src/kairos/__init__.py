try:
    from .scheduler_core import (
        EventId,
        SectionId,
        SubjectId,
        TimeslotId,
        RoomId,
        FacultyId,
        CategoryId,
        ClassEvent,
        StateCoord,
        Timeslot,
        Assignment,
        Timetable,
        FacultyPersonnel,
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
    "SectionId",
    "SubjectId",
    "TimeslotId",
    "RoomId",
    "FacultyId",
    "CategoryId",
    "ClassEvent",
    "StateCoord",
    "Timeslot",
    "Assignment",
    "Timetable",
    "FacultyPersonnel",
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
