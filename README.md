# Liner

A native GPUI starter for Liner. It opens a resizable window with the system
appearance and native window controls.

## Build and run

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
cargo run --locked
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

## Checks

```sh
cargo fmt --all --check
cargo clippy --locked --all-targets -- -D warnings
cargo build --locked
cargo test --locked
```

See [LICENSE](LICENSE) for terms.
