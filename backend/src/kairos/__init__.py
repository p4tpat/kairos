# Expose the compiled C++ core extension classes directly at the package level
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
        Gene,
        Chromosome,
        FacultyPersonnel,
        Room,
        SchedulePreferences,
        SolverInput,
        ValidationCode,
        ValidationResult,
        SolverOutput,
        SolverStatus,
        SolverProgress,
        SolverConfig,
        ThreadPool,
        Solver,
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
    "Gene",
    "Chromosome",
    "FacultyPersonnel",
    "Room",
    "SchedulePreferences",
    "SolverInput",
    "ValidationCode",
    "ValidationResult",
    "SolverOutput",
    "SolverStatus",
    "SolverProgress",
    "SolverConfig",
    "ThreadPool",
    "Solver",
]
