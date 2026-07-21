# 🗓️ Kairos: AI-Optimized Class Scheduling System

Kairos is a high-performance, hybrid-polyglot class scheduling system designed to solve NP-hard timetabling optimization problems. It features a rapid-development **Python (FastAPI) web layer** married to a bare-metal **C++ optimization core** leveraging OR-Tools via a memory-safe, non-blocking pybind11 Foreign Function Interface (FFI) bridge.

---

## 🛠️ System Architecture

Kairos splits responsibilities across language boundaries to achieve maximum performance and high developer velocity:

- **API & Web Layer (Python / FastAPI):** Handles HTTP routing, JSON serialization, database management, and asynchronous client communication.
- **Algorithmic Core (C++23):** Implements a high-performance optimization engine (Constraint Programming via Google OR-Tools, Genetic Algorithms, and Simulated Annealing).
- **FFI Bridge (`pybind11`):** Seamlessly bridges the two environments, executing intensive mathematical loops outside the Python Global Interpreter Lock (GIL) via a native C++ worker thread pool to keep the web API fully responsive.

For detailed architectural justifications, refer to [Backend Architecture Specification](docs/specs/backend/index.md).

```mermaid
graph LR
    subgraph Frontend [Vite + React UI]
        UI[Dashboard / Gantt View]
    end

    subgraph Backend [FastAPI + C++ Core]
        API[FastAPI Web API]
        FFI[pybind11 FFI Bridge]
        Core[C++ Optimization Engine]
        ThreadPool[C++ Thread Pool]

        API -->|SolverInput| FFI
        FFI -->|Task Dispatch| ThreadPool
        ThreadPool -->|Google OR-Tools / GA / SA| Core
        Core -->|SolverOutput| FFI
        FFI -->|Serialize JSON| API
    end

    UI <-->|HTTP / REST| API
```

---

## 📂 Monorepo Structure

The repository is structured as a clean, composable monorepo separating concerns across frontend, backend, and documentation:

```text
├── backend/                  # Python/C++ Backend Application
│   ├── CMakeLists.txt        # CMake build configuration for native C++ FFI core
│   ├── pyproject.toml        # PEP 621 Python package configuration (scikit-build-core)
│   ├── uv.lock               # Lockfile for Python dependencies
│   └── src/                  # Source files
│       ├── cpp/              # Algorithmic C++ Core (Google OR-Tools, Genetic Algos)
│       └── kairos/           # Python Web Package (FastAPI application & bindings importer)
├── frontend/                 # Vite + React Frontend Application
│   ├── package.json          # Frontend dependencies & running scripts
│   ├── src/                  # React dashboard, charts, context
│   └── vite.config.js        # Vite bundler config
├── docs/                     # Academic Thesis & Technical Specifications
│   ├── thesis/               # Academic Thesis & Formal Typst Research Paper
│   │   ├── main.typ          # Typst Formal Model & Paper
│   │   ├── devenv.nix        # Typst dev environment module (thesis:watch / thesis:compile)
│   │   └── thesis.md         # Markdown Thesis Document
│   └── specs/                # Architectural Specifications
│       └── backend/          # Reconciled Backend Subsystem Specifications
│           ├── index.md      # Primary Master Spec & System Context
│           ├── api.md        # Subsystem 1: REST & GraphQL API Specs
│           ├── persistence-data-models.md # Subsystem 2: SQLAlchemy ORM Models
│           ├── ffi-bridge.md # Subsystem 3: Pybind11 FFI & SolverManager
│           └── algorithmic-solver-core.md # Subsystem 4: C++ Engine & Concurrency
├── devenv.yaml               # Composable devenv root (imports ./backend, ./frontend, ./docs/thesis)
├── devenv.lock               # Nix dependencies lockfile
└── README.md                 # Project instructions
```

---

## 🚀 Quick Start & Development Setup

We use **devenv** to manage the development environment. It guarantees reproducible builds with all C++, Python, and Bun dependencies pre-configured and sandboxed.

### 1. Environment Setup

If you have [devenv](https://devenv.sh/) installed, simply run:

```bash
devenv shell
```

This automatically activates the unified shell containing:

- **C++ Tools:** CMake, Ninja, G++, `pkg-config`
- **C++ Libraries:** Google OR-Tools, Eigen, GLPK, CBC, CLP, RE2
- **Python:** Python 3.11+ preloaded with `uv`
- **Frontend Tools:** Bun.js

> [!TIP]
> The environment automatically generates and maintains symlinks for `.venv` at both the repository root and the `backend/` folder to ensure VS Code/PyCharm syntax highlighting works out-of-the-box.

---

### 2. Initialization & Cleanup (Shell Shortcuts)

Inside your devenv shell, you can use these shortcuts to manage your environment:

- **Initialize environment:** `init` (installs frontend `node_modules` and builds backend C++ module).
- **Clean build artifacts:** `clean` (removes backend C++ build directory, python caches, and frontend build outputs).

---

### 3. Compiling the C++ Extension Module

To build and compile the native C++ FFI module (`scheduler_core`) manually and register it in editable mode inside your virtual environment, run the devenv script shortcut:

```bash
compile-core
```

_(Under the hood, this executes `cd backend && uv pip install -e .`)_

---

### 4. Running the Development Servers

You can start both frontend and backend development servers concurrently with:

```bash
devenv up
```

Alternatively, you can run them manually in the foreground inside your devenv shell:

- **Run Backend:** `run-backend` (executes `uvicorn kairos.main:app` out of `backend/`)
- **Run Frontend:** `run-frontend` (executes `bun run dev` out of `frontend/`)

The web UI will be available at [http://localhost:5173](http://localhost:5173) and the backend API at [http://127.0.0.1:8000](http://127.0.0.1:8000).

---

### 4. Verifying the Installation

Verify the API and the FFI C++ engine connection by making a quick POST request:

```bash
curl -X POST "http://127.0.0.1:8000/solvers" -H "Content-Type: application/json" -d '{
  "timeslots": [1, 2, 3],
  "events": [],
  "faculty": [],
  "rooms": [],
  "subject_categories": {}
}'
```

---

## 📘 API Documentation

Once the backend is running, you can explore the interactive API documentation at:

- **Swagger UI:** [http://127.0.0.1:8000/docs](http://127.0.0.1:8000/docs)
- **ReDoc:** [http://127.0.0.1:8000/redoc](http://127.0.0.1:8000/redoc)
