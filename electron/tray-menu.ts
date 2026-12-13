import path from "node:path";
import { app, BrowserWindow, screen } from "electron";
import { confineToApp } from "./ipc-guard.js";
import { trayMenuPosition, trayMenuSize } from "./tray-menu-position.js";
import type { TrayMenuState } from "./tray-menu-state.js";

export type TrayMenuPlayerAction = "prev" | "togglePlay" | "next";

export type TrayMenuActions = {
  show: () => void;
  quit: () => void;
  player: (action: TrayMenuPlayerAction) => void;
  toggleOverlay: () => void;
  state: () => TrayMenuState;
};

const TRAY_MENU_TITLE = "Liner Tray Menu";
const PARKED = -32000;
const KEEPS_OPEN: Record<string, TrayMenuPlayerAction> = {
  prev: "prev",
  toggle: "togglePlay",
  next: "next",
};

export function createTrayMenu(rendererDist: string, actions: TrayMenuActions) {
  let win: BrowserWindow | null = null;
  let ready = false;
  let isOpen = false;
  let openWhenReady = false;

  function park() {
    if (!win || win.isDestroyed()) return;
    win.setOpacity(0);
    win.setIgnoreMouseEvents(true);
    win.setPosition(PARKED, PARKED);
  }

  function close() {
    if (!isOpen) return;
    isOpen = false;
    park();
    if (win && !win.isDestroyed() && win.isFocused()) win.blur();
  }

  async function pushState(): Promise<boolean> {
    if (!win || win.isDestroyed()) return false;
    const state = actions.state();
    try {
      await win.webContents.executeJavaScript(
        `window.dispatchEvent(new CustomEvent("liner:tray-menu-state", { detail: ${JSON.stringify(state)} }))`,
      );
    } catch {}
    return Boolean(state.player);
  }

  function place(hasTrack: boolean) {
    if (!win || win.isDestroyed()) return;
    const size = trayMenuSize(hasTrack);
    const anchor = isOpen ? win.getBounds() : null;
    const cursor = anchor
      ? { x: anchor.x, y: anchor.y + anchor.height }
      : screen.getCursorScreenPoint();
    const area = screen.getDisplayNearestPoint(cursor).workArea;
    win.setBounds({ ...trayMenuPosition(cursor, area, size), ...size });
  }

  async function reveal() {
    const target = win;
    if (!target || target.isDestroyed()) return;
    const hasTrack = await pushState();
    if (win !== target || target.isDestroyed()) return;
    place(hasTrack);
    target.setIgnoreMouseEvents(false);
    target.setOpacity(1);
    target.show();
    target.focus();
    isOpen = true;
    void pushState().then(place);
  }

  function create() {
    ready = false;
    const next = new BrowserWindow({
      title: TRAY_MENU_TITLE,
      ...trayMenuSize(false),
      x: PARKED,
      y: PARKED,
      frame: false,
      transparent: true,
      backgroundColor: "#00000000",
      show: false,
      alwaysOnTop: true,
      resizable: false,
      skipTaskbar: true,
      hasShadow: false,
      ...(process.platform === "win32" ? { type: "toolbar" } : {}),
      webPreferences: {
        nodeIntegration: false,
        contextIsolation: true,
        sandbox: true,
        devTools: !app.isPackaged,
        backgroundThrottling: false,
      },
    });
    win = next;
    confineToApp(next.webContents);
    next.on("page-title-updated", (event) => event.preventDefault());
    next.on("blur", close);
    next.on("closed", () => {
      if (win === next) win = null;
    });
    next.webContents.on("render-process-gone", () => {
      if (!next.isDestroyed()) next.destroy();
    });
    next.webContents.on("did-navigate-in-page", (_event, url) => {
      const action = new URL(url).hash.split("/")[2]?.split("-")[0];
      if (!action) return;
      const playerAction = KEEPS_OPEN[action];
      if (playerAction) {
        actions.player(playerAction);
        return;
      }
      close();
      if (action === "show") actions.show();
      else if (action === "quit") actions.quit();
      else if (action === "overlay") actions.toggleOverlay();
    });
    next.once("ready-to-show", () => {
      ready = true;
      park();
      next.showInactive();
      if (openWhenReady) {
        openWhenReady = false;
        void reveal();
      }
    });
    if (process.env.VITE_DEV_SERVER_URL) {
      void next.loadURL(`${process.env.VITE_DEV_SERVER_URL}#/tray-menu`);
    } else {
      void next.loadFile(path.join(rendererDist, "index.html"), {
        hash: "/tray-menu",
      });
    }
  }

  create();

  return {
    open() {
      if (!win || win.isDestroyed()) create();
      if (!ready) {
        openWhenReady = true;
        return;
      }
      void reveal();
    },
    refresh() {
      if (!isOpen) return;
      void pushState().then(place);
    },
    destroy() {
      if (win && !win.isDestroyed()) win.destroy();
      win = null;
    },
  };
}
