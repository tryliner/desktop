# Porting from Electron

The Electron app is complete at commit `5e7fdd6` (on `main`). Nothing from it needs to
be copied into this branch to stay reachable:

```bash
git show 5e7fdd6:electron/cors.ts          # read one old file
git grep -n "ipcMain" 5e7fdd6 -- electron  # search the old main process
git diff 5e7fdd6 HEAD -- src/shared/api    # see what was cut from a folder
git worktree add ../liner-electron 5e7fdd6 # keep the old tree open beside this one
```

## Where each feature lived

| Feature                 | Old code at `5e7fdd6`                                                       | Kept in this branch                                    |
| ----------------------- | --------------------------------------------------------------------------- | ------------------------------------------------------ |
| Window, drag, controls  | `electron/main.ts`, `window-drag.ts`, `window-state.ts`, `src/shared/hooks` | `WindowControls` (handler props)                       |
| Bridge contract         | `electron/preload.ts`                                                       | nothing                                                |
| Request headers, CORS   | `electron/cors.ts`, `edge-headers.ts`, `youtube/request-origin.ts`          | nothing                                                |
| YouTube PO token, n/sig | `electron/youtube/`                                                         | `shared/youtube` (host calls throw 501)                |
| Auth storage            | `electron/auth-session-*.ts`                                                | `localStorage` only                                    |
| Mini-player, hotkeys    | `electron/overlay.ts`, `mediaShortcuts.ts`, `compositor/`, `useOverlaySync` | `OverlayPlayer`, `applyOverlayAction`, settings stores |
| Discord                 | `electron/discord.ts`, `useDiscordSync`, `useDiscordStatus`                 | `discordCover`, settings store and card                |
| Touch Bar               | `electron/touchbar.ts`, `useTouchBarSync`                                   | `touchbarLyrics`                                       |
| Local files             | `electron/local-tracks/`, `useLocalImport`                                  | store, pages, `announceImport`                         |
| Offline tracks          | `electron/saved-tracks/`, `savedTracksStore` wiring                         | `savedTrackSync`, `prepareSavedTrack`                  |
| Deeplinks               | `electron/deeplink.ts`                                                      | `DeeplinkHandler` (in-app links)                       |
| Network diagnostics     | `electron/netprobe/`, `netdiag.ts`, `netsim/`                               | `connectivity` (browser checks)                        |
| Updates                 | `electron/main.ts`, `.github/workflows/release.yml`                         | `updaterStore` transitions, dialogs                    |
| Storage location, cache | `electron/storage-location.ts`, `main.ts`                                   | browser caches only                                    |

Request signing (`electron/crypto.ts`, `signer.ts`) is dropped on purpose: the server
does not check it.

Listening rooms are not on `main`; they are on the `dev-beta` branch.
