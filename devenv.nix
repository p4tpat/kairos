# Root devenv configuration
{ config, ... }: {
  # Settings are imported composably from backend/devenv.nix and frontend/devenv.nix

  # Helper scripts exposed to the shell
  scripts = {
    clean = {
      exec = ''
        echo "🧹 Cleaning project build artifacts..."
        rm -rf "${config.git.root}/backend/build"
        rm -f ${config.git.root}/backend/src/kairos/scheduler_core*.so
        rm -f ${config.git.root}/backend/src/kairos/scheduler_core*.pyd
        find "${config.git.root}/backend/src" -type d -name "__pycache__" -exec rm -rf {} + 2>/dev/null || true
        rm -rf "${config.git.root}/frontend/dist"
        echo "✨ Clean complete!"
      '';
      description = "Clean all compiled backend binaries, python caches, and frontend build outputs";
    };

    init = {
      exec = ''
        echo "🚀 Initializing project environment..."
        echo "📦 Installing frontend dependencies..."
        cd "${config.git.root}/frontend" && npm install
        echo "⚙️ Compiling C++ backend extension module..."
        cd "${config.git.root}/backend" && uv pip install -e .
        echo "✅ Project initialization complete!"
      '';
      description = "Initialize the development environment (install frontend dependencies and compile FFI module)";
    };
  };

  # Declarative tasks
  tasks = {
    "project:clean" = {
      exec = ''
        rm -rf "${config.git.root}/backend/build"
        rm -f ${config.git.root}/backend/src/kairos/scheduler_core*.so
        rm -f ${config.git.root}/backend/src/kairos/scheduler_core*.pyd
        rm -rf "${config.git.root}/frontend/dist"
      '';
    };
    "project:init" = {
      exec = ''
        cd "${config.git.root}/frontend" && npm install
        cd "${config.git.root}/backend" && uv pip install -e .
      '';
    };
  };
}
