import { BrowserWindow, app } from "electron";
import path from "node:path";
import { confineToApp } from "./ipc-guard.js";

export const OVERLAY_TITLE = "Liner Overlay";
const CRASH_WINDOW_MS = 60_000;
const MAX_CRASHES_PER_WINDOW = 3;

export function createOverlayBrowserWindow(options: {
  bounds: { x: number; y: number; width: number; height: number };
  alwaysOnTop: boolean;
  preloadPath: string;
}): BrowserWindow {
  const win = new BrowserWindow({
    title: OVERLAY_TITLE,
    width: options.bounds.width,
    height: options.bounds.height,
    x: options.bounds.x,
    y: options.bounds.y,
    frame: false,
    transparent: true,
    backgroundColor: "#00000000",
    show: false,
    alwaysOnTop: options.alwaysOnTop,
    resizable: false,
    skipTaskbar: true,
    hasShadow: false,
    webPreferences: {
      preload: options.preloadPath,
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: true,
      devTools: !app.isPackaged,
      backgroundThrottling: false,
    },
  });
  confineToApp(win.webContents);
  return win;
}

export function loadOverlayRoute(win: BrowserWindow, rendererDist: string) {
  if (process.env.VITE_DEV_SERVER_URL) {
    void win.loadURL(`${process.env.VITE_DEV_SERVER_URL}#/overlay`);
  } else {
    void win.loadFile(path.join(rendererDist, "index.html"), {
      hash: "/overlay",
    });
  }
}

export class CrashGuard {
  private crashTimes: number[] = [];
  private cooldownUntil = 0;

  isCoolingDown(): boolean {
    return Date.now() < this.cooldownUntil;
  }

  recordCrash(): boolean {
    const now = Date.now();
    this.crashTimes = this.crashTimes.filter((t) => now - t < CRASH_WINDOW_MS);
    this.crashTimes.push(now);
    if (this.crashTimes.length <= MAX_CRASHES_PER_WINDOW) return false;
    this.crashTimes = [];
    this.cooldownUntil = now + CRASH_WINDOW_MS;
    return true;
  }
}
