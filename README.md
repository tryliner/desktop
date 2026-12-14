<div align="center">

# Liner

**Modern desktop music streaming player with syllable-synced lyrics and reactive dynamic visuals.**

[![CI](https://img.shields.io/github/actions/workflow/status/tryliner/desktop/ci.yml?branch=rust-gpui&style=flat-square&label=CI&labelColor=0d0d10&logo=githubactions&logoColor=white)](https://github.com/tryliner/desktop/actions/workflows/ci.yml) [![Release](https://img.shields.io/github/v/release/tryliner/desktop?style=flat-square&label=release&labelColor=0d0d10&color=7a4dff)](https://github.com/tryliner/desktop/releases/latest) [![Downloads](https://img.shields.io/github/downloads/tryliner/desktop/total?style=flat-square&label=downloads&labelColor=0d0d10&color=4d71ff)](https://github.com/tryliner/desktop/releases) [![Platforms](https://img.shields.io/badge/platforms-Windows%20·%20macOS%20·%20Linux-2ec4b6?style=flat-square&labelColor=0d0d10)](https://github.com/tryliner/desktop/releases/latest) [![Discussions](https://img.shields.io/github/discussions/tryliner/desktop?style=flat-square&label=discussions&labelColor=0d0d10&color=3ddc97)](https://github.com/tryliner/desktop/discussions) [![Discord](https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Fdiscord.com%2Fapi%2Fv10%2Finvites%2Fliner%3Fwith_counts%3Dtrue&query=%24.approximate_member_count&suffix=%20members&label=discord&style=flat-square&labelColor=0d0d10&color=5865f2&logo=discord&logoColor=white)](https://discord.gg/liner) [![License](https://img.shields.io/badge/license-source--available-534dff?style=flat-square&labelColor=0d0d10)](./LICENSE)

[Preview](#preview) • [Architecture](#architecture) • [Getting Started](#getting-started) • [Building](#building) • [Docs](#docs) • [Contributing](#contributing) • [License](#license)

This branch contains the native GPUI starter. The screenshots and downloads show the released Liner app.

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
> The released Liner app connects to the official Liner API for music catalog, streaming playback and synchronized lyrics.

---

## Architecture

```
src/
├── app/        # Startup, platform setup and composition
├── pages/      # Top-level screens
├── widgets/    # App frame and other screen sections
├── features/   # User interactions, including the desktop window
└── shared/     # Configuration, theme and reusable UI assets
```

Layers follow Feature-Sliced Design. Imports go toward lower layers and cross
slice boundaries through public `mod.rs` exports. Add an `entities/` layer
when the app has shared domain models.

See the [GPUI migration notes](docs/GPUI.md) for the window behavior and reference.

---

## Getting Started

Install stable Rust with Cargo. Linux supports X11 and Wayland and needs a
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

## Configuration

The starter uses the product name, version, application IDs and window sizes
from the Electron app on `main`. The default window is 1200 × 780 with a
minimum of 1100 × 705 logical pixels. The starter uses the original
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
without opening a window. Endpoints are configuration only at this stage.
Installer packaging, automatic updates and OS registration for the `liner:`
scheme are outside the starter.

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

Bug fixes, small features, translations and docs fixes are welcome. Read [CONTRIBUTING.md](./CONTRIBUTING.md) and [AGENTS.md](./AGENTS.md) before you open a pull request, and report bugs with the [issue forms](https://github.com/tryliner/desktop/issues/new/choose). Questions and ideas go to [Discussions](https://github.com/tryliner/desktop/discussions), security issues to [SECURITY.md](./SECURITY.md). The [license](./LICENSE) limits what a fork is allowed to do.

---

## Special Thanks

- [`@braccato/core`](https://github.com/better-lyrics/braccato) & `@braccato/parsers` — Synced lyrics components and format parsers.
- [Kawarp](https://github.com/better-lyrics/kawarp) — WebGL background shader the fullscreen background is based on.
- [Solar Icons](https://solar-icons.com) & [MingCute Icons](https://www.mingcute.com) — Icon collections.

---

## License

Liner is distributed under the **Liner Source-Available & Non-Commercial Contribution License**.

- **Allowed**: Personal non-commercial usage, local builds, and upstream contributions.
- **Prohibited**: Commercial distribution, public competing forks, extracting core algorithms for third-party products, or running any build (a private one included) against servers other than the official Liner services.

See [LICENSE](./LICENSE) for details.
