import logging
import multiprocessing
import threading
import uuid
from typing import Dict, Optional

# Import the C++ bindings
from kairos import (
    ThreadPool,
    Solver,
    SolverInput,
    SolverConfig,
    SolverStatus,
)

logger = logging.getLogger(__name__)


class SolverNotFoundError(Exception):
    """Raised when a requested solver task is not registered in the manager."""

    pass


class SolverManager:
    """
    Orchestrates the lifecycle of stateful C++ Solver instances and the shared ThreadPool.
    Dynamically initializes the ThreadPool when the first solver is created, and
    shuts it down (hibernates) when all solvers are deleted to conserve system resources.
    """

    def __init__(self):
        self.__pool: Optional[ThreadPool] = None
        self.__solvers: Dict[str, Solver] = {}
        self.__metadata: Dict[str, dict] = {}
        self.__lock = threading.Lock()

    def __get_pool(self) -> ThreadPool:
        """
        Retrieves the active thread pool. Lazily instantiates one if it doesn't exist.
        Assumes caller holds self.__lock.
        """
        if self.__pool is None:
            num_threads = multiprocessing.cpu_count()
            self.__pool = ThreadPool(num_threads)
            logger.info(
                "Kairos native C++ ThreadPool initialized dynamically with %d worker threads.",
                num_threads,
            )
        return self.__pool

    def create_solver(self, input: SolverInput, config: SolverConfig) -> str:
        """
        Creates, initializes, and registers a new Solver task instance with the given inputs.
        Raises ValueError if there is an immediate CP solvability conflict.
        """
        with self.__lock:
            # 1. Retrieve pool (initializing it if necessary) and instantiate C++ Solver
            pool = self.__get_pool()
            solver = Solver(pool)

            # 2. Configure the C++ solver
            solver.init(input, config)

            # 4. Register the solver instance
            solver_id = str(uuid.uuid4())
            self.__solvers[solver_id] = solver
            return solver_id

    def get_solver(self, solver_id: str) -> Solver:
        """
        Retrieves a Solver by its unique ID. Raises SolverNotFoundError if it doesn't exist.
        """
        with self.__lock:
            solver = self.__solvers.get(solver_id)
            if solver is None:
                raise SolverNotFoundError("Solver job not found.")
            return solver

    def delete_solver(self, solver_id: str):
        """
        Cancels the solver (to stop active background threads) and removes it from the registry.
        If no solvers remain, the ThreadPool is hibernated.
        """
        with self.__lock:
            solver = self.__solvers.pop(solver_id, None)
            if solver is None:
                raise SolverNotFoundError("Solver job not found.")

            # Safe cancel to stop any active thread pool execution before destruction
            solver.cancel()
            self._check_and_hibernate()
            self.__metadata.pop(solver_id, None)

    def get_solvers_count(self) -> int:
        """
        Returns the number of registered solvers.
        """
        with self.__lock:
            return len(self.__solvers)

    def _check_and_hibernate(self):
        """
        Shuts down and deletes the thread pool if there are no registered solvers.
        Assumes caller holds self.__lock.
        """
        if not self.__solvers and self.__pool is not None:
            self.__pool = None
            logger.info(
                "Kairos native C++ ThreadPool shut down/hibernated successfully (0 active solvers)."
            )

    def shutdown(self):
        """
        Cancels all running solvers, clears registry, and shuts down the thread pool.
        """
        with self.__lock:
            for solver in self.__solvers.values():
                solver.cancel()
            self.__solvers.clear()
            self.__metadata.clear()
            self.__pool = None
            logger.info("SolverManager shut down successfully. ThreadPool released.")

    def set_metadata(self, solver_id: str, metadata: dict):
        """
        Stores metadata (e.g. database keys, IDs) mapping to the given solver_id.
        """
        with self.__lock:
            self.__metadata[solver_id] = metadata

    def get_metadata(self, solver_id: str) -> Optional[dict]:
        """
        Retrieves metadata associated with the given solver_id.
        """
        with self.__lock:
            return self.__metadata.get(solver_id)
