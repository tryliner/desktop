# GPUI migration

The [original migration plan](https://github.com/tryliner/desktop/blob/613267fac088e1b68115d3bc2460fadc3b440c7b/docs/GPUI.md)
covers the reference captures, representative slice, window and input, playback,
and release milestones. This branch starts with a fresh GPUI project. For the
window, the reference is [Electron on main at 188cbe88](https://github.com/tryliner/desktop/blob/188cbe889f20bf2ea6b03e33db93008d095b6298/electron/main.ts).

## Desktop window

- Default size is 1200 × 780 and minimum size is 1100 × 705 logical pixels.
  Both are fitted to the display work area when the window opens.
- The custom titlebar uses the Liner control icons and proportions. It provides
  drag and double-click, minimize, maximize and restore, and close. On Linux
  the client-owned frame has resize hit regions on its available edges and
  corners. Windows uses native hit testing for drag and edge resize.
- F11 toggles fullscreen on Linux and Windows. Escape exits fullscreen. The
  minimize control is unavailable in fullscreen and under Hyprland.
- Set `LINER_REMEMBER_WINDOW=1` to save the normal bounds and maximize state on
  close. The file is `window-v1.json` in the GPUI app's OS config directory.
  Staging uses a separate directory. On Wayland the compositor chooses placement.
  On other desktops the restored bounds must overlap an available display and
  are fitted to its work area.

The starter uses native macOS window controls. Window animations, the minimize
overlay, tray behavior and migration of Electron's saved settings still belong
to later work. Windows and macOS need runtime validation.

On X11 with Xfwm4, the starter was exercised with keyboard and pointer input.
Fullscreen, minimize, maximize, restore, drag, corner resize and close worked.
The window was resized to 1290 × 840 and reopened at the saved size. On native
Wayland with Hyprland, the custom controls, drag, close, and F11/Escape were
exercised. Hyprland controls the result of maximize and resize requests.

## First visual fixture

`library-mini-player` captures the production Electron renderer from
`188cbe889f20bf2ea6b03e33db93008d095b6298` and the GPUI AppFrame.
The fixture uses English, a dark palette, a 1200 × 780 client area at 100%,
synthetic account and playlist data, and a paused track at 0:40. Playwright
serves the fixture responses locally inside the Electron session. Both apps use
temporary profiles.

The capture needs a composited X11 desktop at 100% scale, such as Xvfb with
Xfwm4, and a working Vulkan driver for GPUI. Install Node.js, pnpm, `xdotool`
and ImageMagick for the capture tools.

```sh
git worktree add --detach ../desktop-electron-reference 188cbe88
(cd ../desktop-electron-reference && pnpm install --frozen-lockfile && pnpm build)

parity_tools=$(mktemp -d)
npm install --prefix "$parity_tools" --save-exact playwright@1.66.0
PLAYWRIGHT_MODULE="$parity_tools/node_modules/playwright" \
  tools/ui-parity/capture.sh ../desktop-electron-reference /tmp/liner-ui-parity
```

The output contains the two PNGs, a 50% overlay, an amplified pixel difference
and `geometry-diff.json`. The runner reads Electron's DOM bounds and GPUI's
actual layout bounds independently. Geometry is checked at 0.5 logical px.

| Region | X | Y | Width | Height | Observed geometry delta |
| --- | ---: | ---: | ---: | ---: | ---: |
| Header | 68 | 6 | 1126 | 28 | 0 px |
| Sidebar | 6 | 6 | 56 | 768 | 0 px |
| Content | 68 | 38 | 1126 | 666 | 0 px |
| Mini-player | 68 | 708 | 1126 | 66 | 0 px |

The fixture reserves the mini-player slot for the geometry comparison. A normal
launch has no mini-player until playback is wired. Pixel differences are saved
for inspection.

## AppShell

The normal GPUI app opens on Home. The sidebar links to Home, Library and the
three built-in library collections. The header has back and forward history.
The sidebar magnifier and `/` open search. Press `Escape` to dismiss search
or settings. The input selects the previous query when reopened within one
minute. Enter saves a trimmed query in the current channel's history, with
up to 30 unique queries. Clear the input to recall or remove a recent search.
All and Playlists currently match the built-in collections. Online media
and user results depend on the catalog and account integrations.

Library renders the built-in collection cards and filter tabs. These
collections stay empty until the catalog and playback are connected.

### Settings

Settings opens on Playback. Search filters the sidebar and matching rows
across Account, Playback, Shortcuts, Appearance, Overlay, YouTube, Discord RPC,
Cache & Storage and About. Page transitions and controls use the shared
motion primitives used by Search.

The new controls are in-memory previews. They do not connect accounts, start
services, register system shortcuts or persist preview choices. To inspect
the synthetic signed-in Account layout, launch with
`LINER_SETTINGS_FIXTURE=account-signed-in`. No real credentials are needed.
Manual visual checks compared all nine tabs at 1200 × 780 (light theme,
1× scale) with the Electron UI using synthetic data, including the menu
position and shortcut recorder. Cache & Storage remains functional.

Storage preferences live in `storage.json` in the channel's OS config
directory. Media lives under `<local data>/<app id>/media` or
`<chosen folder>/<app id>/media`. This leaves the Electron profile untouched.
The panel measures the cache and downloaded files on disk. A second click
confirms removal of the selected category. Lowering the cache limit evicts
the oldest files by modification time. A folder change stages a copy before
updating the saved path. Reset moves the files back to the default location.

Show cached songs updates both the library and the sidebar. Automatic
downloads, their size limit and the sign-out choice are saved for the
download and account services, which are still pending.

### Motion

`src/shared/motion` drives page and dialog presence. Each keyed layer has
one track. All layers share a monotonic timestamp. The first render and
reduced motion adopt the destination immediately. On reversal, the layer
resumes at its sampled position with its spring velocity. The frame requests
stop once all tracks finish.

Pages fade out in place over 75 ms. The incoming page rises 4 px as a
single unit and settles within 130 ms without overshoot. Covers keep their
final size. Separate Bézier curves control opacity and focus. Single-line
labels soften through weighted glyph samples, and covers blend between
prefiltered and sharp textures. The settings dialog uses a separate spring
and duration preset. Sidebar covers are filtered and cached at the display's
physical thumbnail size.

Search uses one spring for the field and the list as they move from the
sidebar. Each panel clips its children in local coordinates. The same
progress controls the panel bounds, opacity and text focus. When the query
changes, the list blends history and results as its height changes. Local
matches appear immediately. Only the empty state waits for a pause in typing.

The navigation glyphs are from MingCute, as used in the Electron reference.
The Apache 2.0 notice is in [assets/navigation/LICENSE](../assets/navigation/LICENSE).

The settings glyphs include MingCute and [Solar by 480 Design](https://www.figma.com/community/file/1166831539721848736),
adapted for monochrome display. Solar icons use [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
See the [Solar notice](../assets/settings/LICENSE-THIRD-PARTY) and
[package license](../assets/settings/LICENSE-Solar).

## Next milestone work

Connect the library collections to Rust data and port the mini-player against
the library fixture. Add playback interaction and motion traces, login and
fullscreen player fixtures, and light theme, localization and DPI variants.
Continue window acceptance on each platform.
