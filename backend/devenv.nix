{
  pkgs,
  lib,
  config,
  ...
}:
let
  dir = lib.escapeShellArg "${config.devenv.root}/backend";
  cmds = {
    compile = ''
      cd ${dir}
      uv pip install --no-build-isolation -e .
      BUILD_DIR="${config.devenv.root}/.devenv/state/cxx-build"
      if [ -f "$BUILD_DIR/compile_commands.json" ]; then
        ln -sf "$BUILD_DIR/compile_commands.json" ${config.devenv.root}/backend/compile_commands.json
        ln -sf "$BUILD_DIR/compile_commands.json" ${config.devenv.root}/compile_commands.json
        echo "🔗 Symlinked C++ compile_commands.json successfully."
      fi
    '';
    run = "cd ${dir} && uv run uvicorn kairos.main:app --reload --port $BACKEND_PORT";
    clean = ''
      rm -rf ${config.devenv.root}/.devenv/state/cxx-build
      rm -f ${dir}/src/kairos/scheduler_core*.so
      rm -f ${dir}/src/kairos/scheduler_core*.pyd
      rm -f ${dir}/compile_commands.json
      rm -f ${config.devenv.root}/compile_commands.json
      find ${dir}/src -type d -name "__pycache__" -exec rm -rf {} + 2>/dev/null || true
    '';
  };
in
{
  # ============================================================================
  # Kairos Backend Development Environment Configuration
  # ============================================================================

  # Enable C++ development tools and language servers
  languages.cplusplus.enable = true;

  # Enable Python and modern packaging with uv
  languages.python = {
    enable = true;
    package = pkgs.python314;
    directory = "backend";
    venv.enable = true;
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
    SKBUILD_BUILD_DIR = "${config.devenv.root}/.devenv/state/cxx-build";
  };

  # Backend specific git hooks for C++ and Python formatting
  git-hooks.hooks = {
    ruff-format.enable = true;
    clang-format = {
      enable = true;
      types_or = lib.mkForce [
        "c"
        "c++"
      ];
    };
  };

  # Helper scripts for backend
  scripts = {
    "backend:compile".exec = cmds.compile;
    "backend:run".exec = cmds.run;
    "backend:db-seed".exec = "cd ${config.devenv.root} && uv run python -m kairos.seed";
    "backend:test".exec = "cd ${config.devenv.root}/backend && uv run pytest tests/";
    "backend:clean".exec = cmds.clean;
  };

  # Automated tasks (DAG) for setting up the environment
  tasks = {
    "backend:compile" = {
      exec = cmds.compile;
    };
  };

  # Background processes
  processes = {
    backend.exec = cmds.run;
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

    # Automatically symlink C++ compile_commands.json from the persistent build cache if it exists (instant, no compile overhead)
    BUILD_DIR="${config.devenv.root}/.devenv/state/cxx-build"
    mkdir -p "$BUILD_DIR"
    if [ -f "$BUILD_DIR/compile_commands.json" ]; then
      ln -sf "$BUILD_DIR/compile_commands.json" ${config.devenv.root}/backend/compile_commands.json 2>/dev/null || true
      ln -sf "$BUILD_DIR/compile_commands.json" ${config.devenv.root}/compile_commands.json 2>/dev/null || true
    fi
  '';
}
