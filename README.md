<div align="center">

# Liner

**Modern desktop music streaming player with syllable-synced lyrics and reactive dynamic visuals.**

[![CI](https://img.shields.io/github/actions/workflow/status/tryliner/desktop/ci.yml?branch=rust-gpui&style=flat-square&label=CI&labelColor=0d0d10&logo=githubactions&logoColor=white)](https://github.com/tryliner/desktop/actions/workflows/ci.yml) [![Release](https://img.shields.io/github/v/release/tryliner/desktop?style=flat-square&label=release&labelColor=0d0d10&color=7a4dff)](https://github.com/tryliner/desktop/releases/latest) [![Downloads](https://img.shields.io/github/downloads/tryliner/desktop/total?style=flat-square&label=downloads&labelColor=0d0d10&color=4d71ff)](https://github.com/tryliner/desktop/releases) [![Platforms](https://img.shields.io/badge/platforms-Windows%20·%20macOS%20·%20Linux-2ec4b6?style=flat-square&labelColor=0d0d10)](https://github.com/tryliner/desktop/releases/latest) [![Discussions](https://img.shields.io/github/discussions/tryliner/desktop?style=flat-square&label=discussions&labelColor=0d0d10&color=3ddc97)](https://github.com/tryliner/desktop/discussions) [![Discord](https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Fdiscord.com%2Fapi%2Fv10%2Finvites%2Fliner%3Fwith_counts%3Dtrue&query=%24.approximate_member_count&suffix=%20members&label=discord&style=flat-square&labelColor=0d0d10&color=5865f2&logo=discord&logoColor=white)](https://discord.gg/liner) [![License](https://img.shields.io/badge/license-source--available-534dff?style=flat-square&labelColor=0d0d10)](./LICENSE)

[Preview](#preview) • [Architecture](#architecture) • [Getting Started](#getting-started) • [Building](#building) • [Docs](#docs) • [Contributing](#contributing) • [License](#license)

This branch is the native Rust + GPUI desktop app. The screenshots and release badges above show the released Electron app on `main`, not a GPUI release.

<br/>

<img src="./.github/assets/home.png" alt="Liner Home with My Wave" width="100%" />

</div>

---

## Preview

<div align="center">
  <table>
    <tr>
      <td align="center" width="50%">
        <img src="./.github/assets/album-v2.png" alt="Liner Album Page" />
        <br/>
        <sub><b>Album</b></sub>
      </td>
      <td align="center" width="50%">
        <img src="./.github/assets/lyrics-v2.png" alt="Liner Fullscreen Lyrics" />
        <br/>
        <sub><b>Fullscreen lyrics</b></sub>
      </td>
    </tr>
  </table>
</div>

---

> [!NOTE]
> Home, Library, Search, Profile and Settings are available in GPUI. Home and Profile include sample content; search matches the built-in collections. The mini-player, queue and speed popup are UI only until a playback controller is connected.

---

## Architecture

[`src/main.rs`](src/main.rs) starts [`app::run`](src/app/mod.rs), which loads configuration and assets and opens a GPUI window. Each window owns its navigation history and page state. The app supplies a page renderer to [`AppFrame`](src/widgets/app_frame.rs), so the frame can animate transitions without importing individual screens.

```text
src/
├── app/        # Startup, window setup and route-to-page composition
├── pages/      # Home, Library and collection detail screens
├── widgets/    # Frame, sidebar, overlays, mini-player and queue
├── features/   # Navigation, window behavior, search history and media storage
└── shared/     # Configuration, theme, assets and reusable UI/motion
```

The layout is inspired by Feature-Sliced Design: app code composes the lower layers, and modules expose their public entry points through `mod.rs`. Search sends a destination to [navigation](src/features/navigation/model.rs); the app renders that page while [shared motion](src/shared/motion/) keeps the outgoing screen alive during the transition.

The [settings UI](src/widgets/app_frame/settings/) includes local preferences and real storage actions. Playback controls send actions through a callback, but no controller supplies a track at startup. The [native Kawarp renderer](src/shared/ui/kawarp/) runs as a standalone example (`cargo run --locked --example kawarp`), not inside the regular player yet.

---

## Getting Started

Install stable Rust with Cargo. This branch uses Rust 2024 and GPUI 0.3.0; see [Cargo.toml](Cargo.toml) and use `--locked` for the checked-in dependency versions. Linux supports X11 and Wayland and needs a
working Vulkan driver or a software Vulkan implementation. On Debian or Ubuntu,
install the build dependencies with:

```sh
sudo apt-get install build-essential pkg-config cmake ninja-build \
  libxcb1-dev libxkbcommon-dev libxkbcommon-x11-dev libfontconfig1-dev libwayland-dev
```

On Windows use the Rust MSVC toolchain and Visual Studio C++ Build Tools with
the Windows SDK. On macOS install the Xcode Command Line Tools.

```sh
git clone --branch rust-gpui https://github.com/tryliner/desktop.git
cd desktop
cargo run --locked
```

## Building

```sh
cargo build --locked --release
```

The release executable is `target/release/liner` (`liner.exe` on Windows).

The GPUI build workflow also produces test installers for Windows and Linux.
On Linux, extract `LinerSetup.tar.gz` and run `./LinerSetup` from a terminal as
your regular user. Setup does not open a window.
It installs Liner under `$XDG_DATA_HOME/liner-gpui` (normally
`~/.local/share/liner-gpui`), adds a menu entry and starts the app. Run
`./LinerSetup --no-launch` to skip starting the app, or
`./LinerSetup --uninstall` to remove it. CI packages target Ubuntu 24.04.

To package and smoke-test your local Linux build in an isolated home, install
`desktop-file-utils` and run:

```sh
bash tools/installer/build.sh target/release/liner target/LinerSetup
bash tools/installer/smoke.sh target/LinerSetup target/release/liner
```

## Configuration

The native app uses the Liner product name, application IDs and window settings. The default window is 1200 × 780 with a
minimum of 1100 × 705 logical pixels. The app uses the original
[Liner icon](assets/icon.png).

| Variable | Default |
| --- | --- |
| `LINER_CHANNEL` | `production` |
| `LINER_REMEMBER_WINDOW` | Unset. Set to `1` to remember the window size and state. |
| `VITE_API_URL` | `https://api.tryliner.fun` in production and `https://staging.tryliner.fun` in staging |
| `VITE_COVERS_PROXY_URL` | `https://covers.tryliner.fun` |
| `VITE_SHARE_BASE_URL` | `https://liner.wtf` |

The environment variable names are shared with `main`. Export them before
starting the binary. In Bash or another compatible shell, the checked-in
profiles can be loaded explicitly:

```sh
# Local API as described by main's .env.example
(set -a; . ./.env.example; cargo run --locked -- --print-config)

# Staging title, application ID and endpoints
(set -a; . ./.env.staging; cargo run --locked)
```

Use `cargo run --locked -- --print-config` to inspect the effective configuration
without opening a window. These endpoints are configuration only; setting them does not connect a live catalog or playback. Automatic updates and OS registration for the `liner:` scheme are not provided by this branch.

## Testing

```sh
cargo fmt --all --check
cargo clippy --locked --all-targets -- -D warnings
cargo build --locked
cargo test --locked
```

---

## Docs

Documentation for the released app lives on `main`.

- [Storage](https://github.com/tryliner/desktop/blob/main/docs/STORAGE.md): where data lives on your device and what "Clear cache" removes
- [Privacy](https://github.com/tryliner/desktop/blob/main/docs/PRIVACY.md): everything the app sends off your device
- [Translations](https://github.com/tryliner/desktop/blob/main/docs/I18N.md): adding strings, plurals and languages
- [FAQ](https://github.com/tryliner/desktop/blob/main/docs/FAQ.md): answers to the most common problems

---

## Contributing

Target `rust-gpui` for native changes. Bug fixes, small features, translations and docs fixes are welcome. Read [CONTRIBUTING.md](./CONTRIBUTING.md) and [AGENTS.md](./AGENTS.md) before you open a pull request, and report bugs with the [issue forms](https://github.com/tryliner/desktop/issues/new/choose). Questions and ideas go to [Discussions](https://github.com/tryliner/desktop/discussions), security issues to [SECURITY.md](./SECURITY.md). The [license](./LICENSE) limits what a fork is allowed to do.

---

## Special Thanks

- [`@braccato/core`](https://github.com/better-lyrics/braccato) & `@braccato/parsers` — Synced lyrics components and format parsers.
- [Kawarp](https://github.com/better-lyrics/kawarp) — Original WebGL cover effect, ported to Rust/wgpu as a standalone example.
- [Solar Icons](https://solar-icons.com) & [MingCute Icons](https://www.mingcute.com) — Icon collections.

---

## License

Liner is distributed under the **Liner Source-Available & Non-Commercial Contribution License**.

- **Allowed**: Personal non-commercial usage, local builds, and upstream contributions.
- **Prohibited**: Commercial distribution, public competing forks, extracting core algorithms for third-party products, or running any build (a private one included) against servers other than the official Liner services.

See [LICENSE](./LICENSE) for details.
