#include <pybind11/pybind11.h>
#include <string>

namespace py = pybind11;

// Example C++ algorithm function to verify Python FFI binding compilation
std::string solve_timetable_sample(int generations) {
    return "Optimizing timetable over " + std::to_string(generations) + " generations using C++ engine...";
}

// pybind11 module declaration
// The name "scheduler_core" must match the add_module target in CMakeLists.txt
PYBIND11_MODULE(scheduler_core, m) {
    m.doc() = "C++ Algorithmic Core bindings for Kairos";
    m.def("solve_timetable_sample", &solve_timetable_sample, 
          "A sample optimization function to verify C++ integration", 
          py::arg("generations"));
}
