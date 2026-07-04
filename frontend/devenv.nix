{
  pkgs,
  lib,
  config,
  ...
}:
{
  # ============================================================================
  # Kairos Frontend Development Environment Configuration
  # ============================================================================

  # Declarative system-level packages and dependencies for frontend
  packages = with pkgs; [
    nodejs
  ];

  # Helper scripts for frontend
  scripts = {
    run-frontend.exec = "cd ${config.git.root}/frontend && npm run dev";

    init-frontend = {
      exec = "cd ${config.git.root}/frontend && npm install";
      description = "Install frontend dependencies";
    };

    clean-frontend = {
      exec = ''
        echo "🧹 Cleaning frontend build artifacts..."
        rm -rf "${config.git.root}/frontend/dist"
        echo "✅ Frontend clean complete!"
      '';
      description = "Clean compiled frontend production build outputs";
    };
  };

  # Automated tasks (DAG) for setting up the frontend environment
  tasks = {
    "frontend:install" = {
      exec = "cd ${config.git.root}/frontend && npm install";
      status = "test -d ${config.git.root}/frontend/node_modules";
    };
    "frontend:clean" = {
      exec = "rm -rf ${config.git.root}/frontend/dist";
    };
  };

  # Background processes
  processes = {
    frontend.exec = "cd ${config.git.root}/frontend && npm run dev";
  };

  # Bind frontend process to its install prerequisite
  tasks."devenv:processes:frontend".after = [ "frontend:install" ];

  enterShell = ''
    echo "=========================================================="
    echo "⚙️  Kairos Node.js Frontend Environment Loaded         ⚙️"
    echo "=========================================================="
    echo "Node.js:      $(node --version)"
    echo "NPM:          $(npm --version)"
    echo "=========================================================="
  '';
}
