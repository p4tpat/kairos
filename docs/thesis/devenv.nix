{
  pkgs,
  lib,
  config,
  ...
}:
let
  dir = lib.escapeShellArg "${config.devenv.root}/docs/thesis";
  docsDir = lib.escapeShellArg "${config.devenv.root}/docs";
  cmds = {
    compile = "cd ${dir} && typst compile main.typ ${docsDir}/thesis.pdf";
    watch = "cd ${dir} && typst watch main.typ ${docsDir}/thesis.pdf";
    clean = "rm -f ${docsDir}/thesis.pdf ${dir}/main.pdf";
  };
in
{
  # ============================================================================
  # Kairos Typst Thesis Development Environment Configuration
  # ============================================================================

  # Enable Typst language support natively in devenv
  languages.typst.enable = true;

  # Declarative packages for Typst thesis documentation environment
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

  # Helper scripts for thesis compilation and live reloading
  scripts = {
    "docs:thesis:compile".exec = cmds.compile;
    "docs:thesis:watch".exec = cmds.watch;
    "docs:thesis:clean".exec = cmds.clean;
  };

  # Background process for watching Typst live edits
  processes = {
    thesis.exec = cmds.watch;
  };

  enterShell = ''
    echo "=========================================================="
    echo "⚙️  Kairos Typst Thesis Environment Loaded             ⚙️"
    echo "=========================================================="
    echo "Typst:        $(typst --version)"
    echo "Tinymist:     $(tinymist --version)"
    echo "=========================================================="
  '';
}
