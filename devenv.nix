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
    pkgs.ngrok
  ];

  # Enable delta pager for git
  delta.enable = true;

  # Load environment variables from .env (fallback to .env.example)
  dotenv.enable = true;
  dotenv.filename = if builtins.pathExists ./.env then ".env" else ".env.example";

  # Configure git-hooks with formatters
  git-hooks.hooks = {
    nixfmt.enable = true;
  };

  # Helper scripts exposed to the shell
  scripts = {
    clean = {
      exec = "backend:clean && frontend:clean";
      description = "Clean all compiled backend binaries, python caches, and frontend build outputs";
    };
  };
}
