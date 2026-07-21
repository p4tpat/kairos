{
  pkgs,
  lib,
  config,
  ...
}:
let
  dir = lib.escapeShellArg "${config.devenv.root}/docs/theory";
  docsDir = lib.escapeShellArg "${config.devenv.root}/docs";
  cmds = {
    compile = "cd ${dir} && typst compile main.typ ${docsDir}/theory.pdf";
    watch = "cd ${dir} && typst watch main.typ ${docsDir}/theory.pdf";
    clean = "rm -f ${docsDir}/theory.pdf ${dir}/main.pdf";
  };
in
{
  # ============================================================================
  # Kairos Typst Theory Development Environment Configuration
  # ============================================================================

  # Enable Typst language support natively in devenv
  languages.typst.enable = true;

  # Declarative packages for Typst theory documentation environment
  packages = with pkgs; [
    typstyle
    tinymist
  ];

  # Format .typ files on git commit
  git-hooks.hooks.typstyle = {
    enable = true;
    name = "typstyle";
    entry = "${pkgs.typstyle}/bin/typstyle -i";
    files = "\\.typ$";
  };

  # Helper scripts for formal theory compilation and live reloading
  scripts = {
    "docs:theory:compile".exec = cmds.compile;
    "docs:theory:watch".exec = cmds.watch;
    "docs:theory:clean".exec = cmds.clean;
  };

  # Background process for watching formal theory Typst edits
  processes = {
    theory.exec = cmds.watch;
  };

  enterShell = ''
    echo "=========================================================="
    echo "⚙️  Kairos Typst Theory Environment Loaded             ⚙️"
    echo "=========================================================="
    echo "Typst:        $(typst --version)"
    echo "Tinymist:     $(tinymist --version)"
    echo "=========================================================="
  '';
}
