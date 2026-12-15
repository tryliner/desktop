# Liner Desktop · Rust + GPUI

The `rust-gpui` branch builds Liner as a native Rust application. It runs
without Electron or a webview. **Audio playback isn't connected yet.**
For the released player, see [Downloads](https://github.com/tryliner/desktop/releases/latest)
or the [Electron source on `main`](https://github.com/tryliner/desktop/tree/main).

You can browse Home and Library, search the built-in collections, edit a
local profile and try the settings UI. Home and profile modules use sample
data. Search history, profile edits and storage preferences persist locally.
Storage actions operate on real files.

## Getting started

Install stable Rust with Cargo. The [manifest](Cargo.toml) uses Rust 2024
and pins GPUI to 0.3.0. Run Cargo with `--locked` to use the versions in [Cargo.lock](Cargo.lock).

- **macOS:** Install the Xcode Command Line Tools.
- **Windows:** Use the MSVC Rust toolchain, Visual Studio C++ Build Tools
  and the Windows SDK.
- **Linux:** Use X11 or Wayland with a working Vulkan driver. On Debian
  or Ubuntu, install the build dependencies used by CI:

```sh
sudo apt-get update
sudo apt-get install -y build-essential pkg-config cmake ninja-build \
  libxcb1-dev libxkbcommon-dev libxkbcommon-x11-dev libfontconfig1-dev libwayland-dev
```

```sh
git clone --branch rust-gpui https://github.com/tryliner/desktop.git
cd desktop
cargo run --locked
```

Try pressing `/` on Home, typing `liked`, and clicking **Liked Songs**.
The collection opens even when it has no tracks. Use `Alt+Left` to go back
and `Alt+Right` to go forward.

For an optimized binary, run `cargo build --locked --release`. The default
output is `target/release/liner` (`liner.exe` on Windows).

### Preview the cover shader

```sh
cargo run --locked --example kawarp
```

Left-click to switch between two bundled covers. Right-click to hide the
background and pause rendering, then right-click again to resume. This
[example](examples/kawarp.rs) runs the [wgpu renderer and WGSL shader](src/shared/ui/kawarp/)
in its own window. The regular app does not load it.

## Architecture

Start at [`main.rs`](src/main.rs). It calls [`app::run`](src/app/mod.rs),
which reads configuration, registers assets and fonts, and opens a GPUI
window. Each window gets its own navigation history and page state.
The app passes a page renderer to [`AppFrame`](src/widgets/app_frame.rs),
so the frame can animate pages without importing their implementations.

The crate follows a feature-sliced layout. Higher layers can import lower
ones. Use the exports in each module’s `mod.rs` to cross those boundaries.

| Layer | What belongs here |
| --- | --- |
| [`app`](src/app/) | Startup, window composition and the mapping from destinations to pages. |
| [`pages`](src/pages/) | Home and its feed, Library, and the shared collection detail view. |
| [`widgets`](src/widgets/) | The frame, sidebar, overlays, mini-player and queue drawer. |
| [`features`](src/features/) | Navigation actions and history, desktop window behavior, search history and media storage. |
| [`entities`](src/entities/) | Collection identity, titles and artwork shared by multiple screens. |
| [`shared`](src/shared/) | Configuration, atomic file writes, assets, colors, UI primitives and motion. |

For example, if you change the artwork for Liked Songs, edit
[`Collection::themed_cover`](src/entities/collection.rs). Library and the
detail page use the same cover definitions, so neither needs to import the
other page.

### How a search result opens

1. [Search](src/widgets/app_frame/search/) matches the query against local
   collection titles. Clicking a result records the query in
   [history](src/features/search/) and sends
   `NavigationAction::Open(Destination::Collection(kind))`.
2. [Navigation](src/features/navigation/model.rs) updates the history,
   dismisses the overlay and notifies observers. Search, Settings and
   Profile are overlays, not entries in the page history.
3. `AppFrame` restores focus and uses [`Presence`](src/shared/motion/) to
   keep the outgoing page alive during the transition. The page renderer
   builds [the collection view](src/pages/collection_detail.rs) with the
   current theme and accent from `PageContext`.

### Playback UI

The [mini-player](src/widgets/app_frame/mini_player/) renders a `Snapshot`
and sends actions such as seek, gain and speed changes through a dispatch
callback. The [queue](src/widgets/app_frame/queue.rs) takes its tracks and
current index separately. No playback controller supplies that data on
startup, so the mini-player stays hidden and the queue starts empty.

## Configuration

Run `cargo run --locked -- --print-config` to inspect the effective channel,
URLs and app ID without opening a window. [Configuration](src/shared/config.rs)
reads the process environment. Cargo does not load the checked-in
`.env` files automatically.

| Variable | Effect |
| --- | --- |
| `LINER_CHANNEL` | Defaults to `production`. Set `staging` for a separate app ID, window title and API default. |
| `LINER_REMEMBER_WINDOW` | Set to `1` to save and restore window bounds and maximized state. |
| `VITE_API_URL`, `VITE_COVERS_PROXY_URL`, `VITE_SHARE_BASE_URL` | Endpoint settings inherited from the Electron app. Setting them does not connect a live catalog or player. |

Search history and storage preferences live in the platform configuration
directory under the app ID. [Media storage](src/features/storage/)
uses `<local data directory>/<app ID>/media` by default. Choosing a custom
location changes the base directory, not the app ID or the `media` suffix.

## Testing

These are the [CI checks](.github/workflows/ci.yml) for Linux, macOS and
Windows. If you use rustup, install the tools once with
`rustup component add rustfmt clippy`.

```sh
cargo fmt --all --check
cargo clippy --locked --all-targets -- -D warnings
cargo build --locked
cargo test --locked
```

Tests live alongside the code. To run just the navigation tests, use
`cargo test --locked features::navigation`. Run `cargo test --locked --all-targets`
to include the Kawarp example tests. For UI changes, also run the app and
check the interaction you changed.

## Contributing and license

Target `rust-gpui` for native changes. Read the [contribution guide](CONTRIBUTING.md)
and [repository guidelines](AGENTS.md) before opening a pull request.
Report security issues through [SECURITY.md](SECURITY.md).

Liner is source-available under the [Liner Source-Available & Non-Commercial
Contribution License](LICENSE). See the license for the terms of personal
use, contributions and access to official Liner services.

The cover effect is based on [Kawarp](https://github.com/better-lyrics/kawarp).
Bundled asset notices: [Roboto Flex](assets/fonts/LICENSE),
[navigation icons](assets/navigation/LICENSE), [profile icons](assets/profile/LICENSE-MODULE-ICONS),
[Solar](assets/settings/LICENSE-Solar) and [third-party settings icons](assets/settings/LICENSE-THIRD-PARTY).
