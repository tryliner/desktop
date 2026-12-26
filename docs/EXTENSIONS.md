# Liner feature pack

The Windows patch attaches the customized features to an existing Liner installation.
It updates application resources, including app.asar, native modules and the terminal
installer. It supports the lyrics pop-up, appearance settings, recommendations, local
music and playlist tools. The executable, Electron runtime, Windows registration and
user-data directory stay in place.
The Extensions page links to the same settings used by the rest of the app.

## Build a distributable pack

Run these commands from the desktop repository on Windows.

```powershell
pnpm build
pnpm exec electron-builder --win dir --x64 --publish never --config.directories.output=release/extensions
pnpm extensions:package
```

The last command creates a ZIP, `liner-pack.json`, and `install.ps1` in
`release/extension-patch`. The manifest records the ZIP size and SHA-256 digest.
The ZIP contains app.asar, app.asar.unpacked, the installer and a pack marker.
The installer checks the installed Electron major version and architecture before
applying the patch. Builds with embedded ASAR integrity enforcement require a
compatible patching mechanism and are rejected before any installed files change.

Publish these three files together at an HTTPS location. No hosting or publishing
occurs during packaging. The manifest's relative archive URL resolves beside it.

## Install

Download `install.ps1` from the pack author and run it in a PowerShell terminal.

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\install.ps1
```

Select install, paste the hosted manifest URL, and confirm the displayed package.
Quit Liner from its tray menu when prompted. The installer verifies and extracts
the patch before staging and swapping the resources folder inside the existing
installation and opening Extensions. Unrelated resource files are copied into
the staged folder.
Local manifest paths are supported for testing a pack before publishing it.

After installation, Settings > Extensions opens the same installer in a terminal.
The terminal supports installation, configuration, and restoration. An installation
in Program Files requires a terminal with write access to that directory.

## Restoration and updates

The original resources folder is saved as `resources.liner-backup` inside the
installation. Further patches preserve the replaced resources in
`resources.liner-previous-<id>`. Restore puts the original resources back and
preserves the removed patch in a previous folder. These backups occupy disk space.

The pack uses its bundled interface and updates through the extension installer.
Upstream application and interface updates are disabled for packaged feature packs
to prevent replacement of the added features. Normal builds retain their existing
update behavior.

Only install a pack from an author you trust. The manifest checksum verifies the
download matches that author's manifest. It does not authenticate the author.

The installer currently supports Windows x64. This is Liner's native feature-pack
format. Spicetify's Spotify-specific JavaScript extensions require a separate port.
