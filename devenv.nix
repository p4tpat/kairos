# Root devenv configuration
{ config, ... }: {
  # Settings are imported composably from backend/devenv.nix and frontend/devenv.nix

  # Helper scripts exposed to the shell
  scripts = {
    clean = {
      exec = "clean-backend && clean-frontend";
      description = "Clean all compiled backend binaries, python caches, and frontend build outputs";
    };

    init = {
      exec = "init-frontend && compile-core";
      description = "Initialize the development environment (install frontend dependencies and compile FFI module)";
    };
  };

  # Declarative tasks (DAG)
  tasks = {
    "project:clean" = {
      exec = "echo '✨ Project cleanup finished!'";
    };
    "project:init" = {
      exec = "echo '🚀 Project initialization finished!'";
    };
  };

  # Compose task DAG dependencies
  tasks."project:clean".after = [ "backend:clean" "frontend:clean" ];
  tasks."project:init".after = [ "frontend:install" "backend:compile" ];
}
