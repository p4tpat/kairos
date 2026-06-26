{ pkgs, lib, config, ... }: {
  # ============================================================================
  # Kairos Development Environment Configuration (devenv)
  # ============================================================================

  # Enable C++ development tools and language servers
  languages.cplusplus.enable = true;

  # Enable Python and modern packaging with uv
  languages.python = {
    enable = true;
    uv.enable = true;
  };

  # Declarative system-level packages and dependencies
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

    # Node.js for frontend development
    nodejs
  ];

  # Global environment variables
  env = {
    CMAKE_PREFIX_PATH = "${pkgs."or-tools"}:${pkgs.python3Packages.pybind11}";
  };
  # Helper scripts for manual developer workflows
  scripts = {
    compile-core.exec = "uv pip install -e .";
    run-backend.exec = "uv run uvicorn src.kairos.main:app --reload";
    run-frontend.exec = "cd Kairos-frontend && npm run dev";
  };

  # Automated tasks (DAG) for setting up the environment
  tasks = {
    # 1. Compile and install the C++ scheduler FFI module in editable mode
    "backend:compile" = {
      exec = "uv pip install -e .";
    };

    # 2. Install frontend dependencies if they are missing
    "frontend:install" = {
      exec = "cd Kairos-frontend && npm install";
      status = "test -d Kairos-frontend/node_modules";
    };
  };

  # Long-running background processes (orchestrated via 'devenv up')
  processes = {
    backend.exec = "uv run uvicorn src.kairos.main:app --reload";
    frontend.exec = "cd Kairos-frontend && npm run dev";
  };

  # Bind processes to their prerequisites
  tasks."devenv:processes:backend".after = [ "backend:compile" ];
  tasks."devenv:processes:frontend".after = [ "frontend:install" ];

  # Shell startup script and environment initialization
  enterShell = ''
    echo "=========================================================="
    echo "⚙️  Welcome to the Kairos C++/Python Development Shell  ⚙️"
    echo "=========================================================="
    echo "Compiler:     $(g++ --version | head -n1)"
    echo "CMake:        $(cmake --version | head -n1)"
    echo "Python:       $(python --version)"
    echo "Node.js:      $(node --version)"
    echo "OR-Tools:     linked automatically from Nixpkgs store."
    echo "=========================================================="
    echo ""

    # Create a symlink from the devenv-managed venv to .venv for IDE integration (VS Code, etc.)
    if [ ! -L .venv ] && [ ! -d .venv ]; then
      ln -s .devenv/state/venv .venv
      echo "🔗 Created .venv symlink pointing to devenv virtual environment."
    fi

    echo "💡 Helpful commands:"
    echo "   - 'devenv up'          : Start both frontend and backend dev servers concurrently"
    echo "   - 'compile-core'       : Manually compile the C++ FFI module"
    echo "   - 'run-backend'        : Run the FastAPI server in the foreground"
    echo "   - 'run-frontend'       : Run the React Vite server in the foreground"
    echo "=========================================================="
  '';
}
