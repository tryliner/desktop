import {
  app,
  BrowserWindow,
  globalShortcut,
  screen,
  session,
  powerSaveBlocker,
} from "electron";
import { registerAppIconIpc } from "./app-icon-ipc.js";
import { installSessionHooks } from "./session-hooks.js";
import { registerDownloadsIpc } from "./downloads-ipc.js";
import { registerCacheStorageIpc } from "./cache-storage-ipc.js";
import { registerSignerIpc } from "./signer-ipc.js";
import { registerNetDiagnoseIpc } from "./net-diagnose-ipc.js";
import { registerUpdaterIpc } from "./updater-ipc.js";
import { killSpawnedChildren } from "./spawn-tracker.js";
import type { Display, Rectangle } from "electron";
import path from "node:path";
import fs from "node:fs";
import os from "node:os";
import { fileURLToPath } from "node:url";
import { setDevSigningSecret } from "./crypto.js";
import {
  DEEP_LINK_SCHEME,
  findDeeplinkArg,
  parseDeeplink,
  type DeeplinkTarget,
} from "./deeplink.js";
import { TouchBarManager } from "./touchbar.js";
import { registerAuthSessionIpc } from "./auth-session-ipc.js";
import { ThumbarController } from "./thumbar.js";
import { OverlayManager } from "./overlay.js";
import { detectCompositor } from "./compositor/index.js";
import { createSleepBlocker } from "./sleep-blocker.js";
import { useChannelData } from "./channel.js";
import {
  applyStorageLocation,
  setupStorageLocation,
} from "./storage-location.js";
import { createShutdown } from "./shutdown.js";
import {
  clampResizeToArea,
  computeDragBounds,
  isInTopSnapZone,
  minimumSizeFor,
  restoreUnderCursor,
} from "./window-drag.js";
import {
  createWindowStateStore,
  restorableBounds,
  type WindowSnapshot,
} from "./window-state.js";
import { DiscordRpcManager } from "./discord.js";
import { PoTokenService } from "./youtube/potoken.js";
import { confineToApp, handleTrusted, onTrusted } from "./ipc-guard.js";
import { setupLocalTracks } from "./local-tracks/ipc.js";
import {
  createSavedTrackLibrary,
  setupSavedTracks,
} from "./saved-tracks/ipc.js";
import { setupNetProbe } from "./netprobe/ipc.js";
import { installNetSimulation } from "./netsim/install.js";
import { registerLocalTrackScheme } from "./local-tracks/protocol.js";
import { attachZoomControls } from "./zoom.js";

// root error handling for main process
process.on("uncaughtException", (error) => {
  console.error("\x1b[41;37m main error \x1b[0m uncaught exception:", error);
});

process.on("unhandledRejection", (reason) => {
  console.error("\x1b[41;37m main error \x1b[0m unhandled rejection:", reason);
});

// gpu & performance switches (keeps cpu low inside vms / budget laptops)
app.commandLine.appendSwitch("enable-gpu-rasterization");
app.commandLine.appendSwitch("enable-zero-copy");
app.commandLine.appendSwitch("ignore-gpu-blocklist");
app.commandLine.appendSwitch("enable-native-gpu-memory-buffers");
// grayscale antialiasing instead of coloured subpixel (ClearType-style) text,
// the soft macOS look; macOS itself has dropped subpixel text already
if (process.platform !== "darwin") {
  app.commandLine.appendSwitch("disable-lcd-text");
}
// forces resilient http/1.1 to prevent chromium err_http2_ping_failed on dropped network frames
app.commandLine.appendSwitch("disable-http2");
// one enable-features switch: appending it twice keeps only the last value
const enabledFeatures: string[] = [];
// liner never opens a camera, but enumerating audio outputs (output device
// picker) makes chromium start a separate video capture utility process that
// then idles at ~60 MB for the whole session. hosted in the browser process it
// costs a few MB instead. windows only: that is where it was measured, and
// chromium ran it in-process there for years
if (process.platform === "win32") {
  enabledFeatures.push("RunVideoCaptureServiceInBrowserProcess");
}
if (detectCompositor() !== "none") {
  enabledFeatures.push("GlobalShortcutsPortal");
}
if (enabledFeatures.length > 0) {
  app.commandLine.appendSwitch("enable-features", enabledFeatures.join(","));
}
registerLocalTrackScheme();

const __dirname = path.dirname(fileURLToPath(import.meta.url));

process.env.APP_ROOT = path.join(__dirname, "..");

export const MAIN_DIST = path.join(process.env.APP_ROOT, "dist-electron");
export const RENDERER_DIST = path.join(process.env.APP_ROOT, "dist");

process.env.VITE_PUBLIC = process.env.VITE_DEV_SERVER_URL
  ? path.join(process.env.APP_ROOT, "public")
  : RENDERER_DIST;

let mainWindow: BrowserWindow | null = null;
let touchBarManager: TouchBarManager | null = null;
let overlayManager: OverlayManager | null = null;
let thumbar: ThumbarController | null = null;
let discordRpcManager: DiscordRpcManager | null = null;
let poTokenService: PoTokenService | null = null;
let windowStateStore: ReturnType<typeof createWindowStateStore> | null = null;

function getWindowStateStore() {
  windowStateStore ??= createWindowStateStore(
    path.join(app.getPath("userData"), "window-state.json"),
  );
  return windowStateStore;
}

function mainWindowSnapshot(): WindowSnapshot | null {
  if (!mainWindow || mainWindow.isDestroyed()) return null;
  if (windowFullscreen) {
    return {
      bounds: windowFullscreen.normal,
      maximized: windowFullscreen.maximized,
    };
  }
  return {
    bounds: mainWindow.getNormalBounds(),
    maximized: mainWindow.isMaximized(),
  };
}

// every helper process we spawn (tracert, icon cache refresh, ...) is tracked so
// quitting can kill whatever is still running instead of leaving orphans behind

let fullscreenReturn: { bounds: Rectangle; maximized: boolean } | null = null;
let windowFullscreen: {
  normal: Rectangle;
  maximized: boolean;
  onTop: boolean;
} | null = null;
let notifyWindowState: () => void = () => {};

function isWindowFullscreen() {
  if (windowFullscreen) return true;
  return Boolean(
    mainWindow && !mainWindow.isDestroyed() && mainWindow.isFullScreen(),
  );
}

function enterWindowFullscreen() {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  windowFullscreen = {
    normal: mainWindow.getNormalBounds(),
    maximized: mainWindow.isMaximized(),
    onTop: mainWindow.isAlwaysOnTop(),
  };
  const display = screen.getDisplayMatching(mainWindow.getBounds());
  if (mainWindow.isMaximized()) mainWindow.unmaximize();
  mainWindow.setResizable(true);
  mainWindow.setBounds(display.bounds);
  mainWindow.setAlwaysOnTop(true, "screen-saver");
  syncResizable();
  notifyWindowState();
}

function leaveWindowFullscreen(bounds?: Rectangle) {
  const saved = windowFullscreen;
  windowFullscreen = null;
  if (!saved || !mainWindow || mainWindow.isDestroyed()) return;
  mainWindow.setAlwaysOnTop(saved.onTop);
  mainWindow.setResizable(true);
  mainWindow.setBounds(bounds ?? saved.normal);
  if (!bounds && saved.maximized) maximizeWindow();
  syncResizable();
  notifyWindowState();
}

function toggleWindowFullscreen() {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  if (process.platform === "win32") {
    if (windowFullscreen) leaveWindowFullscreen();
    else enterWindowFullscreen();
    return;
  }
  if (mainWindow.isFullScreen()) {
    mainWindow.setFullScreen(false);
    return;
  }
  fullscreenReturn = {
    bounds: mainWindow.getBounds(),
    maximized: mainWindow.isMaximized(),
  };
  mainWindow.setFullScreen(true);
}

function restoreAfterFullscreen() {
  const back = fullscreenReturn;
  fullscreenReturn = null;
  if (!back || process.platform === "darwin") return;
  if (!mainWindow || mainWindow.isDestroyed()) return;
  if (back.maximized) {
    if (!mainWindow.isMaximized()) maximizeWindow();
    return;
  }
  mainWindow.setBounds(back.bounds);
}

function syncResizable() {
  if (process.platform !== "win32" || !mainWindow || mainWindow.isDestroyed())
    return;
  const locked = mainWindow.isMaximized() || isWindowFullscreen();
  if (mainWindow.isResizable() === locked) mainWindow.setResizable(!locked);
}

function maximizeWindow() {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  mainWindow.maximize();
  syncResizable();
}

function unmaximizeWindow() {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  mainWindow.unmaximize();
  syncResizable();
}

// single owner of "the app is going away": releases the overlay, shortcuts,
// helper processes and every window, then quits and force-exits if that stalls
const shutdown = createShutdown({
  cleanup: [
    () => touchBarManager?.unregisterShortcut(),
    () => overlayManager?.dispose(),
    () => {
      // drop the discord ipc socket so presence clears and nothing keeps the process alive
      discordRpcManager?.destroy();
      discordRpcManager = null;
    },
    () => {
      poTokenService?.destroy();
      poTokenService = null;
    },
    () => globalShortcut.unregisterAll(),
    () => killSpawnedChildren(),
    () => windowStateStore?.flush(mainWindowSnapshot),
    () => {
      // destroy() skips close handlers, so a hidden or stuck window cannot veto the quit
      for (const win of BrowserWindow.getAllWindows()) {
        if (!win.isDestroyed()) win.destroy();
      }
    },
  ],
  quit: () => app.quit(),
  forceExit: () => app.exit(0),
  watchdogMs: 4000,
});

// liner:// deeplink support (share links bounce here from link.tryliner.fun)

// cold-start url arrives before the window exists, stash it until renderer is ready
let pendingDeeplink: DeeplinkTarget | null = findDeeplinkArg(process.argv)
  ? parseDeeplink(findDeeplinkArg(process.argv)!)
  : null;

function deliverDeeplink(target: DeeplinkTarget | null) {
  if (!target) return;
  if (mainWindow && deeplinkRendererReady) {
    mainWindow.webContents.send("deeplink:open", target);
  } else {
    pendingDeeplink = target;
  }
}

let deeplinkRendererReady = false;

handleTrusted("deeplink:take", () => {
  deeplinkRendererReady = true;
  const target = pendingDeeplink;
  pendingDeeplink = null;
  return target;
});

const DEFAULT_WINDOW_WIDTH = 1200;
const DEFAULT_WINDOW_HEIGHT = 780;
const MIN_WINDOW_WIDTH = 1100;
const MIN_WINDOW_HEIGHT = 705;

function createWindow() {
  const windowState = getWindowStateStore();
  const restoredBounds = restorableBounds(
    windowState.get(),
    screen.getAllDisplays().map((display) => display.workArea),
    { width: MIN_WINDOW_WIDTH, height: MIN_WINDOW_HEIGHT },
  );
  mainWindow = new BrowserWindow({
    title: "Liner",
    icon: path.join(process.env.VITE_PUBLIC!, "icon.png"),
    ...(restoredBounds ?? {
      width: DEFAULT_WINDOW_WIDTH,
      height: DEFAULT_WINDOW_HEIGHT,
    }),
    minWidth: MIN_WINDOW_WIDTH,
    minHeight: MIN_WINDOW_HEIGHT,
    // macos only reveals the menu bar on hover in native fullscreen for titled windows,
    // so keep the native frame there with its title bar and traffic lights hidden
    ...(process.platform === "darwin"
      ? { titleBarStyle: "hidden" as const }
      : { frame: false }),
    transparent: true,
    backgroundColor: "#00000000",
    hasShadow: false,
    roundedCorners: false,
    fullscreenable: true,
    webPreferences: {
      preload: path.join(__dirname, "preload.cjs"),
      nodeIntegration: false,
      contextIsolation: true,
      // the preload only needs electron's sandbox-safe modules (contextBridge, ipcRenderer,
      // webUtils) and process.env/platform; the hidden youtube worker runs it sandboxed too
      sandbox: true,
      devTools: !app.isPackaged,
      backgroundThrottling: false, // keeps audio timer and playback ticks running when app is in background or another workspace
      webSecurity: true,
    },
  });

  // the custom window controls replace the native traffic lights
  if (process.platform === "darwin")
    mainWindow.setWindowButtonVisibility(false);
  mainWindow.on("focus", () => poTokenService?.warm());

  // sync window state changes to renderer
  const broadcastWindowState = () => {
    if (!mainWindow || mainWindow.isDestroyed()) return;
    mainWindow.webContents.send("window:state-changed", {
      isMaximized: mainWindow.isMaximized(),
      isFullScreen: isWindowFullscreen(),
      isVisible: mainWindow.isVisible() && !mainWindow.isMinimized(),
    });
  };

  notifyWindowState = broadcastWindowState;

  // no edge resizing while maximized / fullscreen: the top edge would otherwise show the
  // resize cursor and grabbing it to drag the window down resizes it instead
  const onMaximizeStateChanged = () => {
    syncResizable();
    broadcastWindowState();
  };
  mainWindow.on("maximize", onMaximizeStateChanged);
  mainWindow.on("unmaximize", onMaximizeStateChanged);
  mainWindow.on("enter-full-screen", onMaximizeStateChanged);
  mainWindow.on("leave-full-screen", onMaximizeStateChanged);
  mainWindow.on("leave-full-screen", restoreAfterFullscreen);
  if (process.platform === "darwin") {
    mainWindow.on("enter-full-screen", () =>
      mainWindow?.setWindowButtonVisibility(true),
    );
    mainWindow.on("leave-full-screen", () =>
      mainWindow?.setWindowButtonVisibility(false),
    );
  }
  // transparent windows "maximize" by filling the work area, so catch it on resize too
  mainWindow.on("resize", syncResizable);

  const fitMinimumToDisplay = () => {
    if (!mainWindow || mainWindow.isDestroyed()) return;
    const area = screen.getDisplayMatching(mainWindow.getBounds()).workArea;
    const min = minimumSizeFor(
      { width: MIN_WINDOW_WIDTH, height: MIN_WINDOW_HEIGHT },
      area,
    );
    const [width, height] = mainWindow.getMinimumSize();
    if (width !== min.width || height !== min.height) {
      mainWindow.setMinimumSize(min.width, min.height);
    }
  };

  const keepInsideWorkArea = () => {
    if (
      !mainWindow ||
      mainWindow.isDestroyed() ||
      mainWindow.isMaximized() ||
      isWindowFullscreen()
    ) {
      return;
    }
    fitMinimumToDisplay();
    const bounds = mainWindow.getBounds();
    const area = screen.getDisplayMatching(bounds).workArea;
    const next = clampResizeToArea(bounds, area);
    if (
      next.x !== bounds.x ||
      next.y !== bounds.y ||
      next.width !== bounds.width ||
      next.height !== bounds.height
    ) {
      mainWindow.setBounds(next);
    }
  };

  mainWindow.on("resized", keepInsideWorkArea);
  mainWindow.on("moved", fitMinimumToDisplay);
  screen.on("display-metrics-changed", fitMinimumToDisplay);
  screen.on("display-added", fitMinimumToDisplay);
  screen.on("display-removed", fitMinimumToDisplay);
  mainWindow.once("closed", () => {
    screen.off("display-metrics-changed", fitMinimumToDisplay);
    screen.off("display-added", fitMinimumToDisplay);
    screen.off("display-removed", fitMinimumToDisplay);
  });
  keepInsideWorkArea();
  if (restoredBounds && windowState.get().maximized) {
    mainWindow.maximize();
    syncResizable();
  }
  const trackWindowState = () => windowState.track(mainWindowSnapshot);
  mainWindow.on("resize", trackWindowState);
  mainWindow.on("move", trackWindowState);
  mainWindow.on("maximize", trackWindowState);
  mainWindow.on("unmaximize", trackWindowState);
  mainWindow.on("close", () => windowState.flush(mainWindowSnapshot));
  mainWindow.on("minimize", () => {
    broadcastWindowState();
    if (!mainWindow || mainWindow.isDestroyed()) return;
    mainWindow.webContents.send("window:minimized");
  });
  mainWindow.on("restore", () => {
    broadcastWindowState();
    if (!mainWindow || mainWindow.isDestroyed()) return;
    mainWindow.webContents.send("window:restored");
  });
  mainWindow.on("hide", broadcastWindowState);
  mainWindow.on("show", broadcastWindowState);

  confineToApp(mainWindow.webContents);

  mainWindow.webContents.on("render-process-gone", (_event, details) => {
    console.error(
      `\x1b[41;37m crash \x1b[0m renderer process gone (reason: ${details.reason}, exitCode: ${details.exitCode})`,
    );
  });

  mainWindow.webContents.on("unresponsive", () => {
    console.warn(
      "\x1b[43;30m window \x1b[0m window is temporarily unresponsive",
    );
  });

  mainWindow.webContents.on("responsive", () => {
    console.log("\x1b[42;30m window \x1b[0m window became responsive");
  });

  mainWindow.webContents.on("console-message", (_event, level, message) => {
    // clean devtools format directives for terminal readability
    const cleanMsg = message.replace(/%c/g, "").trim();
    if (!app.isPackaged) {
      try {
        fs.appendFileSync(
          path.join(process.cwd(), "renderer.log"),
          `[${level}] ${cleanMsg}\n`,
        );
      } catch {}
    }
    if (level >= 3) {
      console.error(`\x1b[41;37m renderer error \x1b[0m ${cleanMsg}`);
    } else if (level === 2) {
      console.warn(`\x1b[43;30m renderer warn \x1b[0m ${cleanMsg}`);
    } else if (process.env.VITE_DEV_SERVER_URL) {
      console.log(`\x1b[44;37m renderer \x1b[0m ${cleanMsg}`);
    }
  });

  mainWindow.webContents.on("before-input-event", (event, input) => {
    if (input.type !== "keyDown") return;
    if (
      input.key === "F11" &&
      process.platform !== "darwin" &&
      !input.isAutoRepeat &&
      !input.control &&
      !input.alt &&
      !input.shift &&
      !input.meta
    ) {
      event.preventDefault();
      toggleWindowFullscreen();
      return;
    }
    if (app.isPackaged) return;
    if (
      input.key === "F12" ||
      ((input.control || input.meta) &&
        input.shift &&
        input.key.toLowerCase() === "i")
    ) {
      mainWindow?.webContents.toggleDevTools();
    }
  });
  attachZoomControls(mainWindow, MIN_WINDOW_WIDTH, MIN_WINDOW_HEIGHT);

  if (process.env.VITE_DEV_SERVER_URL) {
    mainWindow.loadURL(process.env.VITE_DEV_SERVER_URL);
  } else {
    mainWindow.loadFile(path.join(RENDERER_DIST, "index.html"));
  }

  mainWindow.once("ready-to-show", () => {
    mainWindow?.show();
    mainWindow?.focus();
  });

  mainWindow.webContents.on("did-start-loading", () => {
    deeplinkRendererReady = false;
  });

  mainWindow.on("closed", () => {
    poTokenService?.destroy();
    mainWindow = null;
    if (process.platform === "darwin") {
      // macOS keeps the app alive without windows; the overlay can be rebuilt on activate
      overlayManager?.destroy();
    } else {
      // closing the main window (title bar button, taskbar, alt+f4) ends the whole app
      shutdown.quit();
    }
  });

  touchBarManager?.setMainWindow(mainWindow);
  overlayManager?.setMainWindow(mainWindow);
  mainWindow.on("show", () => thumbar?.refresh());
  mainWindow.on("restore", () => thumbar?.refresh());
}

useChannelData(app);
applyStorageLocation();

// Single instance lock
const gotTheLock = app.requestSingleInstanceLock();
if (!gotTheLock) {
  console.warn(
    "\n\x1b[33m[Liner]\x1b[0m Another instance of Liner is already running in the background. Exiting development instance.\nTo run in development mode, please close the running Liner application first.\n",
  );
  app.quit();
} else {
  app.on("second-instance", (_event, argv) => {
    // running instance gets here when xdg-open / os launches liner:// again
    const raw = findDeeplinkArg(argv);
    if (shutdown.isQuitting()) {
      // this process is on its way out and can no longer show a window; the new
      // launch already handed over to us and exited, so start a fresh instance
      // once we are gone instead of swallowing the launch
      app.relaunch({
        args: process.argv.slice(1).filter((a) => !a.startsWith("--inspect")),
      });
      app.exit(0);
      return;
    }
    if (!mainWindow || mainWindow.isDestroyed()) {
      createWindow();
    } else {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.show();
      mainWindow.focus();
    }
    if (raw) deliverDeeplink(parseDeeplink(raw));
  });

  // macos cold-start / running deeplink delivery
  app.on("open-url", (event, url) => {
    event.preventDefault();
    deliverDeeplink(parseDeeplink(url));
  });

  app.whenReady().then(() => {
    if (!app.isPackaged && process.env.LINER_DEV_SIGNING_SECRET) {
      setDevSigningSecret(process.env.LINER_DEV_SIGNING_SECRET);
      console.log(
        "\x1b[43;30m signer \x1b[0m dev signing secret active (unpackaged build only)",
      );
    }

    // register liner:// so browsers / xdg-open route share links to us
    // (on linux the packaged .desktop carries the mime handler too)
    if (process.defaultApp && process.argv.length >= 2) {
      app.setAsDefaultProtocolClient(DEEP_LINK_SCHEME, process.execPath, [
        path.resolve(process.argv[1]!),
      ]);
    } else {
      app.setAsDefaultProtocolClient(DEEP_LINK_SCHEME);
    }
    setupStorageLocation();
    const savedTracks = createSavedTrackLibrary();
    setupLocalTracks(savedTracks);
    setupSavedTracks(savedTracks);
    installNetSimulation(session.defaultSession);
    setupNetProbe();
    touchBarManager = new TouchBarManager(
      path.join(__dirname, "preload.cjs"),
      RENDERER_DIST,
    );
    touchBarManager.registerShortcut();

    const updateSleepBlocker = createSleepBlocker(powerSaveBlocker);
    thumbar = new ThumbarController(
      () => mainWindow,
      (type) => {
        if (mainWindow && !mainWindow.isDestroyed())
          mainWindow.webContents.send("overlay:action", { type });
      },
    );
    onTrusted(
      "touchbar:update-state",
      (_event, state: { status: string; track?: unknown }) => {
        updateSleepBlocker(state.status);
        poTokenService?.setPlaybackActive(
          state.status === "playing" || state.status === "loading",
        );
        thumbar?.update(state);
      },
    );

    overlayManager = new OverlayManager(
      path.join(__dirname, "preload.cjs"),
      RENDERER_DIST,
    );
    overlayManager.setMainWindow(mainWindow);
    overlayManager.registerShortcut();
    overlayManager.registerMediaShortcuts();

    discordRpcManager = new DiscordRpcManager();
    poTokenService = new PoTokenService(path.join(__dirname, "preload.cjs"));
    onTrusted("window:presence", (event) => {
      if (event.sender !== mainWindow?.webContents) return;
      overlayManager?.noteMainPresence();
      poTokenService?.warm();
    });
    // pointer reached the window controls: build the overlay before a minimize
    onTrusted("overlay:warm", (event) => {
      if (event.sender !== mainWindow?.webContents) return;
      overlayManager?.warmForMinimize();
    });

    const isHyprland = Boolean(
      process.env.HYPRLAND_INSTANCE_SIGNATURE ||
      process.env.XDG_CURRENT_DESKTOP?.toLowerCase().includes("hyprland") ||
      process.env.XDG_SESSION_DESKTOP?.toLowerCase().includes("hyprland"),
    );

    // window controls
    handleTrusted("window:minimize", () => {
      // cannot minimize a native fullscreen window or under hyprland tiling wm
      if (!mainWindow || mainWindow.isFullScreen() || isHyprland) return;
      mainWindow.minimize();
    });

    handleTrusted("window:toggle-maximize", () => {
      if (!mainWindow) return;
      // on macos, frameless windows enter native fullscreen mode
      if (process.platform === "darwin") {
        mainWindow.setFullScreen(!mainWindow.isFullScreen());
      } else {
        if (isWindowFullscreen()) {
          toggleWindowFullscreen();
        } else if (mainWindow.isMaximized()) {
          unmaximizeWindow();
        } else {
          maximizeWindow();
        }
      }
    });

    handleTrusted("window:toggle-fullscreen", () => {
      toggleWindowFullscreen();
    });

    handleTrusted("window:close", () => {
      mainWindow?.close();
    });

    handleTrusted("window:is-maximized", () => {
      return mainWindow?.isMaximized() ?? false;
    });

    handleTrusted("window:is-fullscreen", () => {
      return isWindowFullscreen();
    });

    handleTrusted("window:get-remember-bounds", () =>
      getWindowStateStore().remembers(),
    );

    handleTrusted("window:set-remember-bounds", (_event, enabled: unknown) => {
      const remember = enabled === true;
      getWindowStateStore().setRemember(
        remember,
        remember ? mainWindowSnapshot() : null,
      );
      return remember;
    });

    handleTrusted("app:get-version", () => {
      return app.getVersion();
    });

    registerAppIconIpc(() => mainWindow);

    installSessionHooks();

    registerDownloadsIpc();

    registerCacheStorageIpc();

    // manual window move for windows/macos, anchored on the system cursor.
    // linux uses css app-region instead (see useWindowDrag): wayland ignores setPosition.
    // moves go through setBounds with the size locked at drag start: setPosition
    // on scaled / mixed-dpi windows displays rounds the size and grows the window
    // (see window-drag.ts)
    let dragStartCursor: { x: number; y: number } | null = null;
    let dragging = false; // between the renderer's drag-start and drag-end
    let dragStartBounds: {
      x: number;
      y: number;
      width: number;
      height: number;
    } | null = null;

    const beginDrag = () => {
      if (!mainWindow) return;
      dragStartCursor = screen.getCursorScreenPoint();
      dragStartBounds = mainWindow.getBounds();
    };

    // drag-to-top snap (windows only). the custom drag bypasses aero snap, so we
    // mirror it: touching the top edge arms it, dropping there maximizes instantly.
    // a windows 11 exclusive (elsewhere dragging to the top just moves the window)
    const winBuild =
      process.platform === "win32"
        ? Number(os.release().split(".")[2] ?? 0)
        : 0;
    const snapEnabled = winBuild >= 22000;
    const SNAP_RELEASE_PX = 24; // armed snap holds until the cursor is this far below the edge
    let snapArmed = false;
    let snapDisplay: Display | null = null;
    const armSnap = (display: Display) => {
      snapArmed = true;
      snapDisplay = display;
    };

    const disarmSnap = () => {
      snapArmed = false;
      snapDisplay = null;
    };

    const settleSnap = () => {
      const display = snapEnabled && snapArmed ? snapDisplay : null;
      if (
        !display ||
        !mainWindow ||
        mainWindow.isDestroyed() ||
        mainWindow.isMaximized()
      ) {
        if (snapArmed) disarmSnap();
        return;
      }
      snapArmed = false;
      snapDisplay = null;
      const area = display.workArea;
      const from = mainWindow.getBounds();
      // park the window inside the target display first (same size, no resize) so
      // electron maximizes onto the display under the cursor
      const parked = {
        ...from,
        x:
          from.width >= area.width
            ? area.x
            : Math.min(
                Math.max(from.x, area.x),
                area.x + area.width - from.width,
              ),
        y: Math.max(from.y, area.y),
      };
      if (parked.x !== from.x || parked.y !== from.y)
        mainWindow.setBounds(parked);
      mainWindow.maximize();
      syncResizable();
    };

    const trackSnap = (cursor: { x: number; y: number }) => {
      const display = screen.getDisplayNearestPoint(cursor);
      // arms on the very top edge; once armed it holds until the cursor clearly
      // leaves (like windows), so a small wobble doesn't flicker it away
      const holding =
        snapArmed &&
        snapDisplay?.id === display.id &&
        isInTopSnapZone(cursor, display.bounds, SNAP_RELEASE_PX);
      if (holding || isInTopSnapZone(cursor, display.bounds)) {
        if (!snapArmed || snapDisplay?.id !== display.id) armSnap(display);
      } else if (snapArmed) {
        disarmSnap();
      }
    };

    // dragging a maximized window out: restore it under the cursor instead of
    // jumping back to wherever it was before maximize (instant, like windows)
    const restoreForDrag = () => {
      if (!mainWindow) return;
      const maximized = mainWindow.getBounds();
      const normal = mainWindow.getNormalBounds();
      const restoredSize =
        normal.width > 0 &&
        normal.height > 0 &&
        (normal.width < maximized.width || normal.height < maximized.height)
          ? normal
          : null;
      const targetUnderCursor = (size: { width: number; height: number }) =>
        restoreUnderCursor(maximized, size, screen.getCursorScreenPoint());
      mainWindow.unmaximize();
      mainWindow.setBounds(
        targetUnderCursor(restoredSize ?? mainWindow.getBounds()),
      );
      syncResizable();
      // the drag continues from where the window landed
      if (dragging) beginDrag();
    };

    const exitFullscreenForDrag = () => {
      if (!mainWindow) return;
      const full = mainWindow.getBounds();
      const size = fullscreenReturn?.bounds ?? full;
      const target = restoreUnderCursor(
        full,
        { width: size.width, height: size.height },
        screen.getCursorScreenPoint(),
      );
      fullscreenReturn = null;
      mainWindow.once("leave-full-screen", () => {
        if (!mainWindow || mainWindow.isDestroyed()) return;
        if (mainWindow.isMaximized()) mainWindow.unmaximize();
        mainWindow.setBounds(target);
        syncResizable();
        if (dragging) beginDrag();
      });
      mainWindow.setFullScreen(false);
    };

    onTrusted("window:drag-start", () => {
      if (!mainWindow) return;
      dragging = true;
      if (windowFullscreen) {
        const full = mainWindow.getBounds();
        const size = windowFullscreen.normal;
        leaveWindowFullscreen(
          restoreUnderCursor(
            full,
            { width: size.width, height: size.height },
            screen.getCursorScreenPoint(),
          ),
        );
        beginDrag();
        return;
      }
      if (mainWindow.isFullScreen()) {
        exitFullscreenForDrag();
        return;
      }
      if (mainWindow.isMaximized()) restoreForDrag();
      beginDrag();
    });

    onTrusted("window:drag-end", () => {
      dragging = false;
      dragStartCursor = null;
      dragStartBounds = null;
      if (snapEnabled) settleSnap();
    });

    onTrusted("window:drag-move", () => {
      if (!mainWindow || isWindowFullscreen()) return;
      if (mainWindow.isMaximized()) {
        restoreForDrag();
        beginDrag();
      }
      if (!dragStartCursor || !dragStartBounds) beginDrag();
      if (!dragStartCursor || !dragStartBounds) return;

      const cursor = screen.getCursorScreenPoint();
      const next = computeDragBounds(dragStartBounds, dragStartCursor, cursor);
      const cur = mainWindow.getBounds();
      if (
        next.x !== cur.x ||
        next.y !== cur.y ||
        next.width !== cur.width ||
        next.height !== cur.height
      ) {
        mainWindow.setBounds(next);
      }
      if (snapEnabled) trackSnap(cursor);
    });

    registerSignerIpc();

    const authSessions = registerAuthSessionIpc();
    overlayManager?.bindAuthSource(
      () => Boolean(authSessions.get()),
      (listener) => authSessions.onChange(() => listener()),
    );

    createWindow();

    registerNetDiagnoseIpc();

    registerUpdaterIpc(() => mainWindow);

    app.on("activate", () => {
      if (
        !shutdown.isQuitting() &&
        BrowserWindow.getAllWindows().length === 0
      ) {
        createWindow();
      }
    });
  });
}

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") {
    shutdown.quit();
  }
});

// covers every other way out: cmd+q, the updater's quitAndInstall, os shutdown
app.on("before-quit", () => shutdown.begin());
app.on("will-quit", () => shutdown.begin());
