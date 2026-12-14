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
Use `/` to find and open a section, or `Escape` to dismiss search and settings.
Settings includes the system, light and dark appearance choices for the
current session. Library renders the built-in collection cards and filter
tabs. These collections are empty until storage and playback are connected.

Routes fade in and rise 6 logical pixels over 200 ms on the Electron curve.
The transition follows the system's reduced-motion preference. Sidebar covers
are filtered and cached at the display's physical thumbnail size.

### Search motion

The reference is the search popup in `src/features/navigation/ui/AppFrame.tsx`
at `188cbe88`. GPUI measures the sidebar trigger at layout time, then grows the
bar and results toward their open bounds using the reference spring
(stiffness 520, damping 41, mass 0.8). The results trail the bar. On close the
surfaces return toward the trigger while focus is restored immediately.
Reopening mid-close preserves the spring's velocity. Reduced motion snaps to
the target.

This is the first spring and presence implementation from the motion plan.
The offset between bar and results and the content fade use GPUI's spring
progress. They still need a paired timing trace against Electron. GPUI draws
soft shadows and a dim layer here. Text-filter and backdrop blur require
renderer work. Keep the route transition separate from popup motion so the
sidebar and window controls remain stationary during page navigation.

The navigation glyphs are from MingCute, as used in the Electron reference.
The Apache 2.0 notice is in [assets/navigation/LICENSE](../assets/navigation/LICENSE).

## Next milestone work

Connect the library collections to Rust data and port the mini-player against
the library fixture. Add playback interaction and motion traces, login and
fullscreen player fixtures, and light theme, localization and DPI variants.
Continue window acceptance on each platform.
