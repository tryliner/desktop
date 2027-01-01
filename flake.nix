{
  description = "Liner music player — built from tryliner/desktop";

  inputs = {
    nixpkgs.url = "github:NixOS/nixpkgs?ref=nixos-unstable";
    flake-utils.url = "github:numtide/flake-utils";
  };

  outputs = { self, nixpkgs, flake-utils }:
    flake-utils.lib.eachDefaultSystem (system:
      let
        pkgs = import nixpkgs { inherit system; config = { allowUnfree = true; }; };
        lib = pkgs.lib;

        # Pull the upstream source directly from GitHub (no flake.nix there)
        src = pkgs.fetchFromGitHub {
          owner = "tryliner";
          repo = "desktop";
          rev = "c886e2f6508e6920b64de137de129f05ff2f104b"; # v2.3.0
          hash = "sha256-P2WczNR4OhEUgm0T+ez3qqWjRf6Y3x2D8mwvj8JJZEU=";
        };

        pkgJson = builtins.fromJSON (builtins.readFile "${src}/package.json");
        version = pkgJson.version;

        # Fixed Output Derivation to fetch pnpm dependencies with network access
        pnpmStore = pkgs.stdenv.mkDerivation {
          pname = "liner-pnpm-store";
          version = "1";

          nativeBuildInputs = [
            pkgs.nodejs_22
            pkgs.pnpm
          ];

          # Allow network access for this derivation
          preferLocalBuild = true;

          # We need to output the hash for reproducibility
          outputHashMode = "recursive";
          outputHashAlgo = "sha256";
          # This hash will be updated on first build
          outputHash = "sha256-AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=";

          buildPhase = ''
            # Create a temporary directory for the project
            mkdir -p $out/project
            cd $out/project

            # Copy lockfiles and package.json for workspace
            cp ${src}/pnpm-lock.yaml .
            cp ${src}/package.json .
            cp ${src}/pnpm-workspace.yaml .
            # Copy all package.json files for workspace packages
            find ${src}/packages -name "package.json" -exec cp --parents {} . \;

            # Configure pnpm to use our store directory
            export PNPM_HOME=$out/store
            export PNPM_STORE_PATH=$out/store
            export PATH=$PNPM_HOME:$PATH
            export HOME=$out/home
            mkdir -p $HOME

            # Fetch all dependencies (this has network access)
            pnpm fetch --frozen-lockfile
          '';

          installPhase = ''
            # The store is already in $out/store
            # Nothing more to do - outputHash will capture the store contents
          '';
        };

        desktopEntry = pkgs.writeText "liner.desktop" ''
          [Desktop Entry]
          Name=Liner
          Exec=liner %u
          Icon=liner
          Type=Application
          Terminal=false
          Categories=Audio;
          MimeType=x-scheme-handler/liner;
        '';

        appPackage = pkgs.stdenv.mkDerivation {
          pname = "liner";
          inherit version;
          inherit src;

          nativeBuildInputs = [
            pkgs.nodejs_22
            pkgs.pnpm
            pkgs.makeWrapper
            pkgs.electron_44-bin
          ];

          buildInputs = [
            pkgs.libnotify
            pkgs.glib
            pkgs.gtk3
            pkgs.nss
            pkgs.libsecret
            pkgs.alsa-lib
            pkgs.libXScrnSaver
            pkgs.libxtst
            pkgs.at-spi2-core
          ];

          # We need to copy the pnpm-lock.yaml and package.json files to the build directory
          preBuild = ''
            # Copy lockfiles and package.json for workspace
            cp ${src}/pnpm-lock.yaml .
            cp ${src}/package.json .
            cp ${src}/pnpm-workspace.yaml .
            # Copy all package.json files for workspace packages
            find ${src}/packages -name "package.json" -exec cp --parents {} . \;

            # Link the pre-fetched pnpm store
            ln -s ${pnpmStore}/store $PWD/.pnpm-store
          '';

          buildPhase = ''
            export PNPM_HOME=$PWD/.pnpm-store
            export PATH=$PNPM_HOME:$PATH
            export HOME=$PWD/.home
            mkdir -p $HOME

            # Install dependencies using the pre-fetched store (offline mode)
            pnpm install --frozen-lockfile --offline

            # Build the app
            pnpm run build

            # Build electron app (linux)
            pnpm run electron:build:linux
          '';

          installPhase = ''
            # Find the built AppImage or unpacked app
            APP_DIR=$(find release -type d -name "linux-unpacked" | head -1)
            if [ -z "$APP_DIR" ]; then
              # Try AppImage
              APPIMAGE=$(find release -name "*.AppImage" | head -1)
              if [ -n "$APPIMAGE" ]; then
                mkdir -p linux-unpacked
                cd linux-unpacked
                # Extract AppImage
                ../$APPIMAGE --appimage-extract > /dev/null 2>&1
                cd ..
                APP_DIR="linux-unpacked/squashfs-root"
              fi
            fi

            if [ -z "$APP_DIR" ] || [ ! -d "$APP_DIR" ]; then
              echo "Could not find built app directory"
              find release -type f
              exit 1
            fi

            mkdir -p $out/bin
            mkdir -p $out/lib
            mkdir -p $out/share/applications
            mkdir -p $out/share/icons/hicolor

            # Copy the app contents
            cp -r $APP_DIR/* $out/lib/

            # Create wrapper script
            makeWrapper ${pkgs.electron_44-bin}/bin/electron $out/bin/liner \
              --add-flags "$out/lib/resources/app.asar" \
              --set-environment ELECTRON_RUN_AS_NODE=0

            # Install desktop entry
            cp ${desktopEntry} $out/share/applications/

            # Install icons
            for f in ${src}/build/icons/*.png; do
              size="$(basename "$f" .png)"
              dir="$out/share/icons/hicolor/$size/apps"
              mkdir -p "$dir"
              cp "$f" "$dir/liner.png"
            done
          '';

          meta = with pkgs.lib; {
            description = "Liner Music Player";
            homepage = "https://github.com/tryliner/desktop";
            license = licenses.unfreeRedistributable; # Source-available, non-commercial license
            maintainers = with maintainers; [ ];
            platforms = [ "x86_64-linux" ];
          };
        };

        apps = rec {
          default = liner;
          liner = flake-utils.lib.mkApp { drv = appPackage; };
        };

        devShells.default = pkgs.mkShell {
          name = "liner-dev";
          nativeBuildInputs = [
            pkgs.nodejs_22
            pkgs.pnpm
            pkgs.pnpmConfigHook
            pkgs.electron_44-bin
            pkgs.makeWrapper
          ];
          shellHook = ''
            export NIX_ENFORCE_PURITY=0
            export ELECTRON_RUN_AS_NODE=0
            echo "Liner dev shell ready. Run 'pnpm install' then 'pnpm dev'"
          '';
        };
      in
      {
        packages = {
          liner = appPackage;
        };
        inherit apps;
        inherit devShells;
      }
    );
}