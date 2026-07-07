{
  pkgs,
  lib,
  config,
  ...
}:
let
  dir = lib.escapeShellArg "${config.devenv.root}/frontend";
  cmds = {
    run = "cd ${dir} && bun run dev -- --port $FRONTEND_PORT";
    clean = "rm -rf ${dir}/dist";
  };
in
{
  # ============================================================================
  # Kairos Frontend Development Environment Configuration
  # ============================================================================

  # Enable JavaScript/Bun environment with automatic package installation
  languages.javascript = {
    enable = true;
    directory = "frontend";
    nodejs.enable = false;
    lsp.enable = false;
    bun = {
      enable = true;
      install.enable = true;
    };
  };

  # Frontend specific git hooks
  git-hooks.hooks.prettier = {
    enable = true;
    excludes = [
      "bun.lock"
      "node_modules"
    ];
  };

  # Helper scripts for frontend
  scripts = {
    "frontend:run".exec = cmds.run;
    "frontend:clean".exec = cmds.clean;
  };

  # Background processes
  processes = {
    frontend.exec = cmds.run;
  };

  enterShell = ''
    echo "=========================================================="
    echo "⚙️  Kairos Bun Frontend Environment Loaded             ⚙️"
    echo "=========================================================="
    echo "Bun:          $(bun --version)"
    echo "=========================================================="
  '';
}
