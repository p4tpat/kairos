# Try to import the compiled C++ extension
try:
    from .scheduler_core import solve_timetable_sample
except ImportError as e:
    # Helpful fallback error message instructing how to compile the C++ extension
    def solve_timetable_sample(generations: int) -> str:
        raise ImportError(
            "C++ scheduler_core extension is not compiled. "
            "Please compile and install the package locally by running:\n"
            "  uv pip install -e ."
        ) from e

__all__ = ["solve_timetable_sample"]
