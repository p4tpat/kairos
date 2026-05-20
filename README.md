# Kairos: AI-Optimized Class Scheduling System

Kairos is a high-performance, hybrid-polyglot class scheduling system designed to solve NP-hard timetabling optimization problems. It features a rapid-development **Python (FastAPI) web layer** married to a bare-metal **C++ optimization core** leveraging OR-Tools via a memory-safe, non-blocking pybind11 Foreign Function Interface (FFI) bridge.

---

## 🛠️ System Architecture

Kairos splits responsibilities across language boundaries to achieve maximum performance and high developer velocity:

*   **API & Web Layer (Python / FastAPI):** Handles HTTP routing, JSON serialization, database management, and asynchronous client communication.
*   **Algorithmic Core (C++23):** Implements a high-performance optimization engine (Constraint Programming via Google OR-Tools, Genetic Algorithms, and Simulated Annealing).
*   **FFI Bridge (`pybind11`):** Seamlessly bridges the two environments, executing intensive mathematical loops outside the Python Global Interpreter Lock (GIL) via a native C++ worker thread pool to keep the web API fully responsive.

For detailed architectural justifications, refer to [ADR 001: Backend Architecture](specs/ADR_001_Backend_Architecture.md).

---

## 🚀 Quick Start & Development Setup

We recommend using **Nix** to manage the development environment. It guarantees reproducible builds with all C++ and Python dependencies pre-configured.

### 1. Environment Setup

#### Option A: Using Nix (Recommended)
If you have [Nix](https://nixos.org/) installed with flake support, simply run:
```bash
nix develop
```
This automatically pulls and configures:
- **C++ Tools:** CMake, Ninja, G++, `pkg-config`
- **C++ Libraries:** Google OR-Tools, Eigen, GLPK, CBC, CLP, RE2
- **Python:** Python 3.11+ preloaded with `uv`
- **FFI & Web Tools:** `pybind11`, `scikit-build-core`, `fastapi`, `uvicorn`

A local `.venv` will be automatically generated and activated via the `shellHook`.

#### Option B: Manual Setup (Non-Nix)
Ensure you have the following system dependencies installed:
- CMake (>= 3.15)
- C++ compiler supporting C++23 (e.g., GCC >= 13 or Clang >= 16)
- Python (>= 3.10) and the [`uv` package manager](https://docs.astral.sh/uv/getting-started/installation/#__tabbed_1_2)
- Google OR-Tools C++ library installed globally or discoverable by CMake

Create and activate a virtual environment (refer to the [`uv` installation guide](https://docs.astral.sh/uv/getting-started/installation/#__tabbed_1_2) if you do not have it installed), then install Python requirements:
```bash
uv venv
source .venv/bin/activate
uv pip install -r pyproject.toml
```

### 2. Compiling the C++ Extension Module

To build and compile the native C++ FFI module (`scheduler_core`) and register it in editable mode inside your virtual environment, run:
```bash
uv pip install -e .
```
This uses `scikit-build-core` behind the scenes to invoke CMake, compile `src/cpp/bindings.cpp`, and place the resulting shared object library (`.so` or `.pyd`) directly in `src/kairos/`.

### 3. Running the FastAPI Web Server

Once the extension is compiled, start the local development server:
```bash
uvicorn src.kairos.main:app --reload
```

The server will be available at [http://127.0.0.1:8000](http://127.0.0.1:8000).

### 4. Verifying the Installation

Verify the API and the FFI C++ engine connection by making a quick POST request:
```bash
curl -X POST "http://127.0.0.1:8000/solve?generations=250"
```
**Expected Response:**
```json
{
  "status": "completed",
  "engine": "C++ Algorithmic Core",
  "result": "Optimizing timetable over 250 generations using C++ engine..."
}
```

---

## 📂 Project Structure

```alignment
├── CMakeLists.txt        # CMake build configuration for native C++ extensions
├── flake.nix             # Declarative Nix flake environment (dependencies, shell hook)
├── flake.lock            # Lockfile for reproducible Nix inputs
├── pyproject.toml        # PEP 621 Python package configuration (build-backend, dependencies)
├── specs/                # Documentation & Architecture Specifications
│   ├── ADR_001_Backend_Architecture.md
│   ├── cpp_function_specs.md
│   ├── data_models.md
│   └── endpoints.md
└── src/                  # Source files
    ├── cpp/              # Algorithmic C++ Core
    │   └── bindings.cpp  # pybind11 FFI module definition and implementation
    └── kairos/           # Python Web Package (FastAPI)
        ├── __init__.py   # Packaged imports and fallback gracefully handling FFI compilation
        └── main.py       # FastAPI application entry points and endpoint routing
```

---

## 📘 API Documentation

Once the server is running, you can explore the interactive API documentation at:
- **Swagger UI:** [http://127.0.0.1:8000/docs](http://127.0.0.1:8000/docs)
- **ReDoc:** [http://127.0.0.1:8000/redoc](http://127.0.0.1:8000/redoc)
