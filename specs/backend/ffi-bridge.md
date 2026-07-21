# Subsystem 3: FFI Bridge Subsystem Specification

## Overview

The **FFI Bridge Subsystem** links the Python Web Layer with the native C++ Algorithmic Core via **`pybind11`**. It provides zero-overhead primitive marshalling, exposes C++ domain structs directly to Python, and manages background task execution through `SolverManager`.

---

## 1. Pybind11 Module Structure (`bindings.cpp`)

The native shared library module `kairos` (or `scheduler_core`) is compiled via CMake and imported natively into Python.

```cpp
PYBIND11_MODULE(kairos, m) {
    m.doc() = "Kairos C++ Timetabling Solver Engine FFI Bindings";

    // 1. Strongly-Typed ID Wrappers
    py::class_<kairos::EventId>(m, "EventId").def(py::init<uint32_t>());
    py::class_<kairos::CohortId>(m, "CohortId").def(py::init<uint32_t>());
    py::class_<kairos::SubjectId>(m, "SubjectId").def(py::init<uint32_t>());
    py::class_<kairos::TimeslotId>(m, "TimeslotId").def(py::init<uint32_t>());
    py::class_<kairos::RoomId>(m, "RoomId").def(py::init<uint32_t>());
    py::class_<kairos::InstructorId>(m, "InstructorId").def(py::init<uint32_t>());
    py::class_<kairos::ModalityId>(m, "ModalityId").def(py::init<uint32_t>());

    // 2. Struct Bindings
    py::class_<kairos::SolverConfig>(m, "SolverConfig")
        .def(py::init<>())
        .def_readwrite("population_size", &kairos::SolverConfig::population_size)
        .def_readwrite("max_generations", &kairos::SolverConfig::max_generations)
        .def_readwrite("initial_temperature", &kairos::SolverConfig::initial_temperature)
        .def_readwrite("cooling_rate", &kairos::SolverConfig::cooling_rate)
        .def_readwrite("soft_weights", &kairos::SolverConfig::soft_weights);

    py::class_<kairos::SolverProgress>(m, "SolverProgress")
        .def_readonly("current_generation", &kairos::SolverProgress::current_generation)
        .def_readonly("best_energy", &kairos::SolverProgress::best_energy)
        .def_readonly("status", &kairos::SolverProgress::status);

    // 3. Stateful Solver Binding
    py::class_<kairos::Solver>(m, "Solver")
        .def(py::init<kairos::ThreadPool&>())
        .def("init", &kairos::Solver::init)
        .def("start", &kairos::Solver::start)
        .def("pause", &kairos::Solver::pause)
        .def("resume", &kairos::Solver::resume)
        .def("cancel", &kairos::Solver::cancel)
        .def("get_progress", &kairos::Solver::get_progress);
}
```

---

## 2. Primitive Marshalling & Strong Typing (`StrongId<T>`)

To prevent type-mixing errors (e.g. passing a `RoomId` integer where an `InstructorId` is expected), C++ domain IDs are encapsulated using a zero-overhead template wrapper:

```cpp
template <typename Tag>
struct StrongId {
    uint32_t value;
    explicit StrongId(uint32_t v) : value(v) {}
    auto operator<=>(const StrongId&) const = default;
};
```

These strong IDs are bound as distinct Python types to ensure boundary safety.

---

## 3. Python `SolverManager` (`backend/src/kairos/manager.py`)

`SolverManager` orchestrates stateful C++ `Solver` instances and manages the shared native `ThreadPool`.

```mermaid
flowchart TD
    Req["FastAPI Request"] --> Create["SolverManager.create_solver()"]
    Create --> LazyPool["Get / Init ThreadPool<br/>(Lazy initialization)"]
    Create --> Inst["Instantiate C++ Solver<br/>(Registered by UUID)"]
```

### Key Responsibilities:

1. **Lazy Thread Pool Instantiation**: The native `ThreadPool` (sized to `multiprocessing.cpu_count()`) is initialized on demand when the first solver task is created.
2. **Registry Management**: Holds a thread-safe registry (`self.__solvers: Dict[str, Solver]`) mapping UUID strings to active C++ solver objects.
3. **Resource Hibernation**: When all registered solver instances are deleted, `SolverManager` safely hibernates the native `ThreadPool` to conserve system CPU/memory.
