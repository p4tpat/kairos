{
  pkgs,
  lib,
  config,
  ...
}:
let
  dir = lib.escapeShellArg "${config.devenv.root}/frontend";
  cmds = {
    serve = "cd ${dir} && bun run dev -- --port $FRONTEND_PORT";
    build = "cd ${dir} && bun run build";
    check = "cd ${dir} && bun run check";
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
    "frontend:serve".exec = cmds.serve;
    "frontend:build".exec = cmds.build;
    "frontend:check".exec = cmds.check;
    "frontend:clean".exec = cmds.clean;
  };

  # Background processes
  processes = {
    frontend.exec = cmds.serve;
  };

  enterShell = ''
    echo "=========================================================="
    echo "⚙️  Kairos Bun Frontend Environment Loaded             ⚙️"
    echo "=========================================================="
    echo "Bun:          $(bun --version)"
    echo "=========================================================="
  '';
}
