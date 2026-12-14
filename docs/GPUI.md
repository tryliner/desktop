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

## Next milestone work

Create replayable captures for login, library and player at the pinned reference
revisions, then compare the GPUI AppFrame and the first player slice using those
fixtures. Continue window acceptance with display changes, high-DPI input,
keyboard and accessibility checks on each platform.
