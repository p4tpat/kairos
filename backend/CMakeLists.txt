cmake_minimum_required(VERSION 3.15)
project(kairos LANGUAGES CXX)

# Export compile_commands.json for clangd/VS Code autocomplete and linting
set(CMAKE_EXPORT_COMPILE_COMMANDS ON)

# Enforce standards conformance
set(CMAKE_CXX_STANDARD 23)
set(CMAKE_CXX_STANDARD_REQUIRED ON)
set(CMAKE_CXX_EXTENSIONS OFF)

# Find dependencies
find_package(pybind11 CONFIG REQUIRED)
find_package(ortools CONFIG REQUIRED)

# Define the compiled C++ extension module
# Python imports this module using: from kairos import scheduler_core
pybind11_add_module(scheduler_core 
    src/cpp/bindings.cpp
    src/cpp/solver.cpp
    src/cpp/data-model.cpp
    src/cpp/solver-io.cpp
)

# Explicitly enforce C++20 for this pybind11 target to prevent standard degradation
target_compile_features(scheduler_core PRIVATE cxx_std_20)

# Link external libraries
target_link_libraries(scheduler_core PRIVATE ortools::ortools)

# Instruct CMake to place the compiled module within the kairos package folder
install(TARGETS scheduler_core DESTINATION kairos)
