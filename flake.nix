{
  description = "Development environment for Kairos - AI Optimized Class Scheduling System";

  inputs = {
    nixpkgs.url = "github:NixOS/nixpkgs/nixos-unstable";
    utils.url = "github:numtide/flake-utils";
  };

  outputs =
    {
      self,
      nixpkgs,
      utils,
    }:
    utils.lib.eachDefaultSystem (
      system:
      let
        pkgs = import nixpkgs {
          inherit system;
          config.allowUnfree = true;
        };
      in
      {
        devShells.default = pkgs.mkShell {
          name = "kairos-development-shell";

          nativeBuildInputs = with pkgs; [
            cmake
            pkg-config
            ninja
          ];

          buildInputs = with pkgs; [
            # C++ Core optimization dependencies
            pkgs."or-tools"
            zlib
            bzip2
            re2
            clp
            cbc
            glpk
            eigen

            # Python development environment with required packages
            (python3.withPackages (
              ps: with ps; [
                fastapi
                uvicorn
                pybind11
                scikit-build-core
              ]
            ))

            # Modern packaging and environment tooling
            uv
          ];

          shellHook = ''
            echo "=========================================================="
            echo "⚙️  Welcome to the Kairos C++/Python Development Shell  ⚙️"
            echo "=========================================================="
            echo "Compiler:     $(g++ --version | head -n1)"
            echo "CMake:        $(cmake --version | head -n1)"
            echo "Python:       $(python --version)"
            echo "OR-Tools:     linked automatically from Nixpkgs store."
            echo "=========================================================="
            echo ""

            # Ensure local virtual environment exists
            if [ ! -d ".venv" ]; then
              echo "Creating local .venv environment with uv..."
              uv venv .venv
            fi
            source .venv/bin/activate

            # Propagate Nix package paths to CMake prefix search paths
            export CMAKE_PREFIX_PATH="${pkgs."or-tools"}:${pkgs.python3Packages.pybind11}:$CMAKE_PREFIX_PATH"
          '';
        };
      }
    );
}
