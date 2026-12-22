import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  TrayManager,
  type MainWindowLike,
  type TrayInstanceLike,
  type TrayMenuItemLike,
  type TrayPlaybackAction,
} from "./tray";

class FakeTray implements TrayInstanceLike {
  toolTip = "";
  lastMenu: TrayMenuItemLike[] = [];
  destroyed = false;
  private listeners = new Map<string, Array<() => void>>();

  setToolTip(toolTip: string): void {
    this.toolTip = toolTip;
  }

  setContextMenu(menu: unknown): void {
    this.lastMenu = menu as TrayMenuItemLike[];
  }

  on(event: string, listener: () => void): void {
    const list = this.listeners.get(event) ?? [];
    list.push(listener);
    this.listeners.set(event, list);
  }

  emit(event: string): void {
    for (const listener of this.listeners.get(event) ?? []) {
      listener();
    }
  }

  destroy(): void {
    this.destroyed = true;
  }

  isDestroyed(): boolean {
    return this.destroyed;
  }
}

class FakeWindow implements MainWindowLike {
  visible = true;
  minimized = false;
  maximized = false;
  fullscreen = false;
  skipTaskbar = false;
  destroyed = false;
  focusCount = 0;
  moveTopCount = 0;

  isDestroyed() {
    return this.destroyed;
  }
  isVisible() {
    return this.visible;
  }
  isMinimized() {
    return this.minimized;
  }
  isMaximized() {
    return this.maximized;
  }
  isFullScreen() {
    return this.fullscreen;
  }
  show() {
    this.visible = true;
  }
  hide() {
    this.visible = false;
  }
  focus() {
    this.focusCount += 1;
  }
  restore() {
    this.minimized = false;
  }
  maximize() {
    this.maximized = true;
  }
  moveTop() {
    this.moveTopCount += 1;
  }
  setSkipTaskbar(skip: boolean) {
    this.skipTaskbar = skip;
  }
}

describe("TrayManager", () => {
  let tmpDir: string;
  let settingsPath: string;
  let fakeWindow: FakeWindow;
  let createdTrays: FakeTray[];
  let actions: TrayPlaybackAction[];
  let quitCalls: number;

  beforeEach(async () => {
    tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), "liner-tray-"));
    settingsPath = path.join(tmpDir, "tray-settings.json");
    fakeWindow = new FakeWindow();
    createdTrays = [];
    actions = [];
    quitCalls = 0;
  });

  afterEach(async () => {
    await fs.rm(tmpDir, { recursive: true, force: true });
  });

  function makeManager(platform: NodeJS.Platform = "win32") {
    return new TrayManager({
      settingsPath,
      platform,
      createTray: () => {
        const tray = new FakeTray();
        createdTrays.push(tray);
        return tray;
      },
      buildMenu: (template) => template,
      getMainWindow: () => fakeWindow,
      onPlaybackAction: (action) => actions.push(action),
      onQuit: () => {
        quitCalls += 1;
      },
    });
  }

  it("defaults both tray toggles to false and creates no tray icon until needed", () => {
    const manager = makeManager();
    expect(manager.getSettings()).toEqual({
      minimizeToTray: false,
      closeToTray: false,
    });
    expect(manager.hasTrayIcon()).toBe(false);
    expect(createdTrays).toHaveLength(0);
  });

  it("persists tray settings across restarts", () => {
    const first = makeManager();
    first.setSettings({ minimizeToTray: true, closeToTray: true });
    expect(first.hasTrayIcon()).toBe(true);
    first.dispose();

    const second = makeManager();
    expect(second.getSettings()).toEqual({
      minimizeToTray: true,
      closeToTray: true,
    });
    expect(second.hasTrayIcon()).toBe(true);
    expect(second.shouldHideOnMinimize()).toBe(true);
    expect(second.shouldHideOnClose()).toBe(true);
    second.dispose();
  });

  it("reliably hides and restores the window across repeated cycles and preserves maximized state", () => {
    const manager = makeManager();
    manager.setSettings({ minimizeToTray: true });
    fakeWindow.maximized = true;

    for (let cycle = 0; cycle < 5; cycle++) {
      expect(manager.hideToTray()).toBe(true);
      expect(manager.isHiddenToTray()).toBe(true);
      expect(fakeWindow.visible).toBe(false);
      expect(fakeWindow.skipTaskbar).toBe(true);

      // simulate OS dropping maximized flag while hidden
      fakeWindow.maximized = false;

      expect(manager.restoreFromTray()).toBe(true);
      expect(manager.isHiddenToTray()).toBe(false);
      expect(fakeWindow.visible).toBe(true);
      expect(fakeWindow.skipTaskbar).toBe(false);
      expect(fakeWindow.maximized).toBe(true);
      expect(fakeWindow.focusCount).toBe(cycle + 1);
    }

    // tray click restores when hidden
    manager.hideToTray();
    createdTrays[0].emit("click");
    expect(fakeWindow.visible).toBe(true);
    expect(manager.isHiddenToTray()).toBe(false);
    manager.dispose();
  });

  it("updates menu with live playback controls and executes playback & quit actions", () => {
    const manager = makeManager();
    manager.setSettings({ closeToTray: true });
    const tray = createdTrays[0];

    // Idle state disables playback controls
    expect(tray.lastMenu.find((item) => item.label === "Play")?.enabled).toBe(
      false,
    );

    manager.updatePlaybackState({
      status: "playing",
      track: { title: "Roygbiv", artist: "Boards of Canada" },
    });

    expect(tray.toolTip).toBe("Liner — Roygbiv — Boards of Canada");
    const pauseItem = tray.lastMenu.find((item) => item.label === "Pause");
    const nextItem = tray.lastMenu.find((item) => item.label === "Next Track");
    const prevItem = tray.lastMenu.find(
      (item) => item.label === "Previous Track",
    );
    const quitItem = tray.lastMenu.find((item) => item.label === "Quit Liner");

    expect(pauseItem?.enabled).toBe(true);
    pauseItem?.click?.();
    nextItem?.click?.();
    prevItem?.click?.();
    quitItem?.click?.();

    expect(actions).toEqual(["togglePlay", "next", "prev"]);
    expect(quitCalls).toBe(1);
    manager.dispose();
  });

  it("destroys the tray icon when both settings are turned off while visible", () => {
    const manager = makeManager();
    manager.setSettings({ minimizeToTray: true });
    expect(manager.hasTrayIcon()).toBe(true);

    manager.setSettings({ minimizeToTray: false, closeToTray: false });
    expect(manager.hasTrayIcon()).toBe(false);
    expect(createdTrays[0].destroyed).toBe(true);
  });
});
