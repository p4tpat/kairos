# 🗓️ Kairos: AI-Optimized Class Scheduling System

> [!NOTE]
> **Upstream Attribution:** This repository is adapted and extended from [**`SEG21-Kouretes Kairos`**](<https://github.com/SEG21-Kouretes/kairos>), originally created by **Team Kouretes**. See [Credits and Attribution](#credits-and-attribution) below for full details.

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

Kairos supports both reproducible **Nix + devenv** environments and native Linux setups (e.g., **CachyOS / Arch Linux**).

### Option A: Reproducible Environment (`devenv` / Nix)

If you have [devenv](https://devenv.sh/) installed:

```bash
devenv shell
```

Inside `devenv shell` (loads `.env.example`: `BACKEND_PORT=5174`, `FRONTEND_PORT=5173`):

- **Compile C++23 Extension (`scheduler_core`):** `backend:compile`
- **Seed Sample Data:** `backend:db-seed`
- **Run Integration Tests:** `backend:test`
- **Start Backend:** `backend:run` (`uvicorn kairos.main:app --reload --port 5174`)
- **Start Frontend:** `frontend:serve` (`bun run dev -- --port 5173`)
- **Start Everything Concurrently:** `devenv up`

---

### Option B: Native Linux Setup (Arch)

Ensure system packages are installed (`python` >= 3.14, `uv`, `cmake`, `ninja`, `gcc`, `bun`):

1. **Install Python dependencies & compile C++23 solver core (`scheduler_core`):**

   ```bash
   cd backend
   uv sync --reinstall-package kairos
   ```

2. **Install Frontend dependencies:**

   ```bash
   cd ../frontend
   bun install
   ```

3. **Run the Development Servers (two terminals from repo root):**

   ```bash
   # Terminal 1 — FastAPI + GraphQL + C++ Solver Backend (port 5174)
   cd backend && uv run uvicorn kairos.main:app --reload --port 5174

   # Terminal 2 — Vite + React Frontend (port 5173, proxies /api -> 5174)
   cd frontend && BACKEND_PORT=5174 bun run dev -- --port 5173
   ```

> [!IMPORTANT]
> Set `KAIROS_SECRET_KEY` in production deployments before signing JWT tokens. Default admin account on first startup: `admin@kairos.edu` / `12345678`.

---

### Verifying Installation & Tests

```bash
# Backend integration & C++ solver suite
cd backend && uv run pytest tests/ -v

# Frontend TypeScript check & production build
cd frontend && bun run check && bun run build
```

---

## 📘 API Documentation

Once the backend is running on port `5174`:

- **Swagger UI:** [http://127.0.0.1:5174/docs](http://127.0.0.1:5174/docs)
- **ReDoc:** [http://127.0.0.1:5174/redoc](http://127.0.0.1:5174/redoc)
- **GraphiQL / GraphQL Endpoint (JWT protected):** [http://127.0.0.1:5174/api/graphql](http://127.0.0.1:5174/api/graphql)

---

## Credits and Attribution

This public repository was mirrored from a fork of an existing project and preserves the original Git commit history. All foundational architecture, core C++ optimization engine, and initial thesis work belong to the original creator(s):

- **Original Repository:** [`SEG21-Kouretes Kairos`](<https://github.com/SEG21-Kouretes/kairos>)
- **Original Team / Co-Authors:** Team Kouretes — iACADEMY

### Fork

- **Maintained & Extended By:** James Mervyn Patricio [`@p4tpat`](<https://github.com/p4tpat>)
- **Context:** CSELEC10-AI project
- **Showcase Demo Video (Optional):** [Kairos AI Video Showcase](<https://drive.google.com/file/d/1ONLX8dyM2Ivc1PQPVzchl9UbRFi7y_SJ/view?usp=sharing>)
