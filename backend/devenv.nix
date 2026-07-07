{
  pkgs,
  lib,
  config,
  ...
}:
{
  # ============================================================================
  # Kairos Backend Development Environment Configuration
  # ============================================================================

  # Enable C++ development tools and language servers
  languages.cplusplus.enable = true;

  # Enable Python and modern packaging with uv
  languages.python = {
    enable = true;
    uv.enable = true;
  };

  # Declarative system-level packages and dependencies for backend
  packages = with pkgs; [
    # C++ Compilers and Build Orchestrators
    cmake
    pkg-config
    ninja

    # C++ Core optimization dependencies
    pkgs."or-tools"
    zlib
    bzip2
    re2
    clp
    cbc
    glpk
    eigen
  ];

  # Global environment variables
  env = {
    CMAKE_PREFIX_PATH = "${pkgs."or-tools"}:${pkgs.python3Packages.pybind11}";
  };

  # Helper scripts for backend
  scripts = {
    compile-core.exec = "cd ${config.devenv.root}/backend && uv pip install -e .";
    run-backend.exec = "cd ${config.devenv.root}/backend && uv run uvicorn kairos.main:app --reload --port $BACKEND_PORT";
    test-backend.exec = "cd ${config.devenv.root}/backend && uv run pytest tests/";

    clean-backend = {
      exec = ''
        echo "🧹 Cleaning backend build artifacts..."
        rm -rf "${config.devenv.root}/backend/build"
        rm -f ${config.devenv.root}/backend/src/kairos/scheduler_core*.so
        rm -f ${config.devenv.root}/backend/src/kairos/scheduler_core*.pyd
        find "${config.devenv.root}/backend/src" -type d -name "__pycache__" -exec rm -rf {} + 2>/dev/null || true
        echo "✅ Backend clean complete!"
      '';
      description = "Clean compiled backend FFI binaries, python cache directories, and build targets";
    };
  };

  # Automated tasks (DAG) for setting up the backend environment
  tasks = {
    "backend:compile" = {
      exec = "cd ${config.devenv.root}/backend && uv pip install -e .";
    };
    "backend:clean" = {
      exec = ''
        rm -rf "${config.devenv.root}/backend/build"
        rm -f ${config.devenv.root}/backend/src/kairos/scheduler_core*.so
        rm -f ${config.devenv.root}/backend/src/kairos/scheduler_core*.pyd
      '';
    };
  };

  # Background processes
  processes = {
    backend.exec = "cd ${config.devenv.root}/backend && uv run uvicorn kairos.main:app --reload --port $BACKEND_PORT";
  };

  # Bind backend process to its compilation prerequisite
  tasks."devenv:processes:backend".after = [ "backend:compile" ];

  enterShell = ''
    echo "=========================================================="
    echo "⚙️  Kairos C++ & Python Backend Environment Loaded     ⚙️"
    echo "=========================================================="
    echo "Compiler:     $(g++ --version | head -n1)"
    echo "CMake:        $(cmake --version | head -n1)"
    echo "Python:       $(python --version)"
    echo "OR-Tools:     linked automatically from Nixpkgs store."
    echo "=========================================================="

    # Create a symlink from the devenv-managed venv to backend/.venv for IDE integration
    if [ ! -L ${config.devenv.root}/backend/.venv ] && [ ! -d ${config.devenv.root}/backend/.venv ]; then
      ln -sf ${config.devenv.root}/.devenv/state/venv ${config.devenv.root}/backend/.venv
      echo "🔗 Created backend/.venv symlink pointing to devenv virtual environment."
    fi

    # Create a symlink at the root level for IDE integration
    if [ ! -L ${config.devenv.root}/.venv ] && [ ! -d ${config.devenv.root}/.venv ]; then
      ln -sf ${config.devenv.root}/.devenv/state/venv ${config.devenv.root}/.venv
      echo "🔗 Created root .venv symlink pointing to devenv virtual environment."
    fi
  '';
}
