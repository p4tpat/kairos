# Root devenv configuration
{
  config,
  pkgs,
  lib,
  ...
}:
{
  # Settings are imported composably from backend/devenv.nix and frontend/devenv.nix

  # Declarative system-level packages
  packages = [
    pkgs.git
  ];

  # Enable delta pager for git
  delta.enable = true;

  # Configure git-hooks with formatters
  git-hooks.hooks = {
    nixfmt.enable = true;
    ruff-format.enable = true;
    clang-format = {
      enable = true;
      types_or = lib.mkForce [
        "c"
        "c++"
      ];
    };
    prettier = {
      enable = true;
      excludes = [
        "package-lock.json"
        "node_modules"
      ];
    };
  };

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
  tasks."project:clean".after = [
    "backend:clean"
    "frontend:clean"
  ];
  tasks."project:init".after = [
    "frontend:install"
    "backend:compile"
  ];
}
