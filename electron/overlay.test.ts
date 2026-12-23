import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const electron = vi.hoisted(() => {
  const { EventEmitter } =
    require("node:events") as typeof import("node:events");
  const ipcOn = new Map<string, (...args: unknown[]) => unknown>();
  const handlers = new Map<string, (...args: unknown[]) => unknown>();
  const windows: FakeWindow[] = [];
  let nextId = 1;

  class FakeContents extends EventEmitter {
    id = nextId++;
    send = vi.fn();
    executeJavaScript = vi.fn(async () => 1);
  }

  class FakeWindow extends EventEmitter {
    webContents = new FakeContents();
    visible: boolean;
    focusable: boolean;
    destroyed = false;
    bounds: { x: number; y: number; width: number; height: number };
    loadFile = vi.fn(async () => {});
    loadURL = vi.fn(async () => {});
    showInactive = vi.fn(() => {
      this.visible = true;
    });
    hide = vi.fn(() => {
      this.visible = false;
    });
    setIgnoreMouseEvents = vi.fn();
    setFocusable = vi.fn((value: boolean) => {
      this.focusable = value;
    });
    constructor(
      options: {
        show?: boolean;
        focusable?: boolean;
        x?: number;
        y?: number;
        width?: number;
        height?: number;
      } = {},
    ) {
      super();
      this.visible = options.show ?? true;
      this.focusable = options.focusable ?? true;
      this.bounds = {
        x: options.x ?? 0,
        y: options.y ?? 0,
        width: options.width ?? 0,
        height: options.height ?? 0,
      };
      windows.push(this);
    }
    isDestroyed() {
      return this.destroyed;
    }
    destroy() {
      this.destroyed = true;
      this.emit("closed");
    }
    isVisible() {
      return this.visible;
    }
    focused = false;
    isFocused() {
      return this.focused;
    }
    getBounds() {
      return this.bounds;
    }
    setBounds(b: { x: number; y: number; width: number; height: number }) {
      this.bounds = b;
    }
    opacity = 1;
    setOpacity = vi.fn((value: number) => {
      this.opacity = value;
    });
    setAlwaysOnTop() {}
    moveTop = vi.fn(() => {
      this.visible = true;
    });
    setVisibleOnAllWorkspaces() {}
  }

  const display = { workArea: { x: 0, y: 0, width: 1920, height: 1080 } };
  const defaultUserData = () =>
    require("node:os").tmpdir() + "/liner-overlay-test-missing";
  let userDataDir = defaultUserData();
  const globalShortcut = {
    register: vi.fn((_accelerator: string, _callback: () => void) => true),
    unregister: vi.fn((_accelerator: string) => {}),
  };
  return {
    ipcOn,
    handlers,
    windows,
    FakeWindow,
    globalShortcut,
    setUserDataDir: (dir?: string) => {
      userDataDir = dir ?? defaultUserData();
    },
    module: {
      BrowserWindow: FakeWindow,
      ipcMain: {
        on: (channel: string, handler: (...args: unknown[]) => unknown) =>
          ipcOn.set(channel, handler),
        handle: (channel: string, handler: (...args: unknown[]) => unknown) =>
          handlers.set(channel, handler),
      },
      screen: {
        getPrimaryDisplay: () => display,
        getDisplayMatching: () => display,
        getCursorScreenPoint: () => ({ x: 0, y: 0 }),
      },
      globalShortcut,
      app: {
        getPath: () => userDataDir,
      },
    },
  };
});

vi.mock("electron", () => electron.module);
vi.mock("./ipc-guard.js", () => ({
  confineToApp: () => {},
  handleTrusted: electron.module.ipcMain.handle,
  onTrusted: electron.module.ipcMain.on,
}));
vi.mock("./compositor/index.js", () => ({
  createCompositorBridge: () => null,
}));

import { OverlayManager } from "./overlay";

type Win = InstanceType<typeof electron.FakeWindow>;

let current: OverlayManager | null = null;

// the pointer reached the window controls: the overlay gets built ahead of a minimize
async function warm() {
  current?.warmForMinimize();
  await vi.advanceTimersByTimeAsync(0);
}

function setup(signedIn = true) {
  const manager = new OverlayManager("/preload.cjs", "/dist");
  current = manager;
  const main = new electron.FakeWindow({ show: true }) as Win;
  manager.setMainWindow(main as never);
  manager.bindAuthSource(
    () => signedIn,
    () => {},
  );
  const overlays = () => electron.windows.filter((w) => w !== main) as Win[];
  const ready = (win: Win) =>
    electron.ipcOn.get("overlay:ready")?.({ sender: win.webContents });
  return { manager, main, overlays, ready };
}

describe("OverlayManager", () => {
  const tempDirs: string[] = [];

  function useTempUserData() {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "liner-overlay-test-"));
    tempDirs.push(dir);
    electron.setUserDataDir(dir);
    return dir;
  }

  beforeEach(() => {
    vi.useFakeTimers();
    electron.windows.length = 0;
    electron.setUserDataDir();
    electron.globalShortcut.register.mockClear();
    electron.globalShortcut.unregister.mockClear();
    vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    electron.setUserDataDir();
    while (tempDirs.length > 0) {
      const dir = tempDirs.pop()!;
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it("does not build a hidden overlay just for being signed in", async () => {
    const { main, overlays } = setup();
    main.focused = true;
    main.emit("focus");
    await vi.advanceTimersByTimeAsync(5 * 60_000);
    expect(overlays()).toHaveLength(0);
  });

  it("builds a hidden overlay once the pointer heads for minimize", async () => {
    const { overlays } = setup();
    await warm();
    expect(overlays()).toHaveLength(1);
    expect(overlays()[0].isVisible()).toBe(false);
  });

  it("shows on the first minimize right after launch, before the main window reports sign-in", async () => {
    const { main, overlays, ready } = setup();
    main.emit("minimize");
    await vi.advanceTimersByTimeAsync(50);
    const [overlay] = overlays();
    expect(overlay).toBeDefined();
    expect(overlay.showInactive).not.toHaveBeenCalled();
    ready(overlay);
    expect(overlay.isVisible()).toBe(true);
  });

  it("never reveals a half-loaded window, and the warm one shows at once", async () => {
    const { manager, overlays, ready } = setup();
    await warm();
    const [overlay] = overlays();
    ready(overlay);
    await vi.advanceTimersByTimeAsync(100);
    expect(overlay.isVisible()).toBe(false);
    manager.showOverlay();
    expect(overlay.isVisible()).toBe(true);
    expect(overlays()).toHaveLength(1);
  });

  it("still shows when the page loads but never signals ready", async () => {
    const { manager, overlays } = setup();
    manager.showOverlay();
    const [overlay] = overlays();
    overlay.webContents.emit("did-finish-load");
    await vi.advanceTimersByTimeAsync(1_499);
    expect(overlay.isVisible()).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    expect(overlay.isVisible()).toBe(true);
  });

  it("closing before the overlay is ready cancels the show", async () => {
    const { manager, overlays, ready } = setup();
    manager.showOverlay();
    manager.closeOverlay();
    const [overlay] = overlays();
    ready(overlay);
    await vi.advanceTimersByTimeAsync(5_000);
    expect(overlay.isVisible()).toBe(false);
  });

  it("rebuilds the overlay after its renderer crashes and still shows it", async () => {
    const { manager, overlays, ready } = setup();
    manager.showOverlay();
    const [first] = overlays();
    first.webContents.emit("render-process-gone", {}, { reason: "crashed" });
    expect(first.isDestroyed()).toBe(true);
    const second = overlays().find((w) => !w.isDestroyed())!;
    expect(second).toBeDefined();
    ready(second);
    expect(second.isVisible()).toBe(true);
  });

  it("stops rebuilding a renderer that keeps crashing", async () => {
    const { manager, overlays } = setup();
    manager.showOverlay();
    for (let i = 0; i < 4; i++) {
      const live = overlays().find((w) => !w.isDestroyed());
      live?.webContents.emit("render-process-gone", {}, { reason: "crashed" });
    }
    await vi.advanceTimersByTimeAsync(5_000);
    expect(overlays().filter((w) => !w.isDestroyed())).toHaveLength(0);

    await vi.advanceTimersByTimeAsync(60_000);
    manager.showOverlay();
    expect(overlays().filter((w) => !w.isDestroyed())).toHaveLength(1);
  });

  it("primes a new overlay invisibly so the first minimize hand-off has a painted surface", async () => {
    const platform = Object.getOwnPropertyDescriptor(process, "platform")!;
    Object.defineProperty(process, "platform", { value: "win32" });
    try {
      const { manager, overlays, ready } = setup();
      await warm();
      const [overlay] = overlays();
      expect(manager.isReadyForTransition()).toBe(false);
      ready(overlay);
      expect(overlay.setOpacity).toHaveBeenCalledWith(0);
      expect(overlay.isVisible()).toBe(true);
      expect(manager.isReadyForTransition()).toBe(false);
      await vi.advanceTimersByTimeAsync(100);
      expect(overlay.isVisible()).toBe(false);
      expect(overlay.opacity).toBe(1);
      expect(manager.isReadyForTransition()).toBe(true);
    } finally {
      Object.defineProperty(process, "platform", platform);
    }
  });

  it("a show that lands while priming stays on screen at full opacity", async () => {
    const platform = Object.getOwnPropertyDescriptor(process, "platform")!;
    Object.defineProperty(process, "platform", { value: "win32" });
    try {
      const { manager, overlays, ready } = setup();
      await warm();
      const [overlay] = overlays();
      ready(overlay);
      manager.showOverlay();
      await vi.advanceTimersByTimeAsync(100);
      expect(overlay.isVisible()).toBe(true);
      expect(overlay.opacity).toBe(1);
    } finally {
      Object.defineProperty(process, "platform", platform);
    }
  });

  it("a hidden overlay never pops up from the always-on-top setup or a settings sync", async () => {
    const { overlays, ready } = setup();
    await warm();
    const [overlay] = overlays();
    electron.ipcOn.get("overlay:update-settings")?.(
      {},
      { alwaysOnTop: true, position: "top-right" },
    );
    ready(overlay);
    await vi.advanceTimersByTimeAsync(1_000);
    expect(overlay.moveTop).not.toHaveBeenCalled();
    expect(overlay.isVisible()).toBe(false);
  });

  it("revealing always really shows the window, even if windows already reports it visible", async () => {
    const { manager, overlays, ready } = setup();
    await warm();
    const [overlay] = overlays();
    ready(overlay);
    await vi.advanceTimersByTimeAsync(1_000);
    overlay.visible = true;
    overlay.showInactive.mockClear();
    manager.showOverlay();
    expect(overlay.showInactive).toHaveBeenCalledTimes(1);
  });

  it("never shows while signed out", async () => {
    const { main, overlays } = setup(false);
    main.emit("minimize");
    await vi.advanceTimersByTimeAsync(5_000);
    expect(overlays()).toHaveLength(0);
  });
  it("forwards player state only while the overlay is on screen and replays the latest on show", async () => {
    const { manager, overlays, ready } = setup();
    await warm();
    const [overlay] = overlays();
    ready(overlay);
    await vi.advanceTimersByTimeAsync(1_000);
    const update = electron.ipcOn.get("overlay:update-state")!;
    const track = { id: "t1", title: "Song" };
    const stateSends = () =>
      overlay.webContents.send.mock.calls.filter(
        ([channel]) => channel === "overlay:state",
      );
    overlay.webContents.send.mockClear();
    for (let i = 0; i < 40; i++)
      update({}, { status: "playing", track, positionMs: i * 250 });
    const hiddenForwards = stateSends().length;

    manager.showOverlay();
    const onShow = stateSends();
    update({}, { status: "paused", track, positionMs: 12_000 });
    const visibleForwards = stateSends().length - onShow.length;

    manager.closeOverlay();
    await vi.advanceTimersByTimeAsync(100);
    overlay.webContents.send.mockClear();
    update({}, { status: "playing", track, positionMs: 13_000 });
    process.stdout.write(
      `[perf] overlay main forwards to hidden window: ${hiddenForwards} of 40 updates\n`,
    );

    expect(hiddenForwards).toBe(0);
    expect(onShow).toHaveLength(1);
    expect(onShow[0][1]).toEqual({
      status: "playing",
      track,
      positionMs: 9_750,
    });
    expect(visibleForwards).toBe(1);
    expect(stateSends()).toHaveLength(0);
    expect(
      await electron.handlers.get("overlay:get-initial-state")?.(),
    ).toEqual({ status: "playing", track, positionMs: 13_000, visible: false });
  });

  it("stays closed on minimize and shortcut while nothing is playing", async () => {
    const { manager, main, overlays, ready } = setup();
    await warm();
    const [overlay] = overlays();
    ready(overlay);
    await vi.advanceTimersByTimeAsync(200);
    electron.ipcOn.get("overlay:update-state")!(
      {},
      { status: "idle", track: null },
    );

    main.emit("minimize");
    await vi.advanceTimersByTimeAsync(1_000);
    const toggled = manager.toggleOverlay();
    await vi.advanceTimersByTimeAsync(1_000);

    expect(toggled).toBe(false);
    expect(overlay.isVisible()).toBe(false);
  });

  it("skips the animated minimize hand-off while nothing is playing", async () => {
    const { manager, overlays, ready } = setup();
    await warm();
    const [overlay] = overlays();
    ready(overlay);
    await vi.advanceTimersByTimeAsync(200);
    const update = electron.ipcOn.get("overlay:update-state")!;
    update({}, { status: "idle", track: null });
    const beforeShow = vi.fn();

    expect(manager.willShowOnMinimize()).toBe(false);
    expect(await manager.openForTransition(beforeShow)).toBeNull();
    expect(beforeShow).not.toHaveBeenCalled();
    expect(overlay.isVisible()).toBe(false);

    update({}, { status: "paused", track: { id: "t1", title: "Song" } });
    expect(manager.willShowOnMinimize()).toBe(true);
  });

  it("opens again once a track is loaded", async () => {
    const { manager, overlays, ready } = setup();
    await warm();
    const [overlay] = overlays();
    ready(overlay);
    await vi.advanceTimersByTimeAsync(200);
    const update = electron.ipcOn.get("overlay:update-state")!;
    update({}, { status: "idle", track: null });
    update({}, { status: "playing", track: { id: "t1", title: "Song" } });

    expect(manager.toggleOverlay()).toBe(true);
    await vi.advanceTimersByTimeAsync(1_000);
    expect(overlay.isVisible()).toBe(true);
  });

  it("closes an open overlay when playback is cleared", async () => {
    const { manager, overlays, ready } = setup();
    await warm();
    const [overlay] = overlays();
    ready(overlay);
    const update = electron.ipcOn.get("overlay:update-state")!;
    update({}, { status: "playing", track: { id: "t1", title: "Song" } });
    manager.showOverlay();
    await vi.advanceTimersByTimeAsync(1_000);
    expect(overlay.isVisible()).toBe(true);

    update({}, { status: "idle", track: null });
    await vi.advanceTimersByTimeAsync(1_000);

    expect(overlay.isVisible()).toBe(false);
  });

  it("does not warm a hidden overlay when auto-show on minimize is off", async () => {
    const { overlays } = setup();
    electron.ipcOn.get("overlay:update-settings")?.(
      {},
      { autoShowOnMinimize: false },
    );
    await warm();
    expect(overlays()).toHaveLength(0);

    electron.ipcOn.get("overlay:update-settings")?.(
      {},
      { autoShowOnMinimize: true },
    );
    await warm();
    expect(overlays()).toHaveLength(1);
  });

  it("drops an idle hidden overlay after a few minutes unless it is kept warm", async () => {
    const { manager, overlays, ready } = setup();
    electron.ipcOn.get("overlay:update-settings")?.(
      {},
      { autoShowOnMinimize: false },
    );
    manager.showOverlay();
    const [overlay] = overlays();
    ready(overlay);
    expect(overlay.isVisible()).toBe(true);
    manager.closeOverlay();
    await vi.advanceTimersByTimeAsync(60_000);
    expect(overlay.isDestroyed()).toBe(false);
    manager.showOverlay();
    expect(overlay.isVisible()).toBe(true);
    manager.closeOverlay();
    await vi.advanceTimersByTimeAsync(5 * 60_000);
    expect(overlay.isDestroyed()).toBe(true);

    manager.showOverlay();
    const fresh = overlays().find((w) => !w.isDestroyed())!;
    ready(fresh);
    expect(fresh.isVisible()).toBe(true);
  });

  it("drops a warmed overlay after a minute when the user did not minimize", async () => {
    const { overlays, ready } = setup();
    await warm();
    const [overlay] = overlays();
    ready(overlay);
    await vi.advanceTimersByTimeAsync(59_999);
    expect(overlay.isDestroyed()).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    expect(overlay.isDestroyed()).toBe(true);
  });

  it("another hint keeps the warmed overlay for another minute", async () => {
    const { overlays, ready } = setup();
    await warm();
    const [overlay] = overlays();
    ready(overlay);
    await vi.advanceTimersByTimeAsync(50_000);
    await warm();
    await vi.advanceTimersByTimeAsync(50_000);
    expect(overlay.isDestroyed()).toBe(false);
    expect(overlays()).toHaveLength(1);
    await vi.advanceTimersByTimeAsync(10_000);
    expect(overlay.isDestroyed()).toBe(true);
  });

  it("releases a closed overlay a few minutes later, even with the main window focused", async () => {
    const { manager, main, overlays, ready } = setup();
    main.focused = true;
    await warm();
    const [overlay] = overlays();
    ready(overlay);
    manager.showOverlay();
    manager.closeOverlay();
    await vi.advanceTimersByTimeAsync(3 * 60_000);
    expect(overlay.isDestroyed()).toBe(true);
  });

  it("coming back to the main window never builds an overlay by itself", async () => {
    const { manager, main, overlays, ready } = setup();
    await warm();
    ready(overlays()[0]);
    await vi.advanceTimersByTimeAsync(60_000);
    expect(overlays()[0].isDestroyed()).toBe(true);

    manager.noteMainPresence();
    main.focused = true;
    main.emit("focus");
    await vi.advanceTimersByTimeAsync(5_000);
    expect(overlays().filter((w) => !w.isDestroyed())).toHaveLength(0);
  });

  it("never releases the overlay while it is on screen", async () => {
    const { manager, overlays, ready } = setup();
    await warm();
    const [overlay] = overlays();
    ready(overlay);
    manager.showOverlay();
    await vi.advanceTimersByTimeAsync(10 * 60_000);
    expect(overlay.isDestroyed()).toBe(false);
  });

  it("defaults click-through to false and creates a focusable overlay window", async () => {
    const { manager, overlays, ready } = setup();
    expect(
      await electron.handlers.get("overlay:get-settings")?.(),
    ).toMatchObject({ clickThrough: false });
    manager.showOverlay();
    const [overlay] = overlays();
    ready(overlay);
    expect(overlay.focusable).toBe(true);
    expect(overlay.setIgnoreMouseEvents).not.toHaveBeenCalledWith(
      true,
      expect.anything(),
    );
  });

  it("applies click-through and non-focusable state when creating and showing the overlay", async () => {
    const { manager, overlays, ready } = setup();
    electron.ipcOn.get("overlay:update-settings")?.({}, { clickThrough: true });
    expect(
      await electron.handlers.get("overlay:get-settings")?.(),
    ).toMatchObject({ clickThrough: true });

    manager.showOverlay();
    const [overlay] = overlays();
    expect(overlay.focusable).toBe(false);
    expect(overlay.setIgnoreMouseEvents).toHaveBeenCalledWith(true, {
      forward: true,
    });
    expect(overlay.setFocusable).toHaveBeenCalledWith(false);

    overlay.setIgnoreMouseEvents.mockClear();
    ready(overlay);
    expect(overlay.showInactive).toHaveBeenCalledTimes(1);
    expect(overlay.setIgnoreMouseEvents).toHaveBeenCalledWith(true, {
      forward: true,
    });
  });

  it("toggles mouse ignore and focusable dynamically on an existing overlay", () => {
    const { manager, main, overlays, ready } = setup();
    manager.showOverlay();
    const [overlay] = overlays();
    ready(overlay);

    main.webContents.send.mockClear();
    overlay.webContents.send.mockClear();

    electron.ipcOn.get("overlay:update-settings")?.({}, { clickThrough: true });
    expect(overlay.setIgnoreMouseEvents).toHaveBeenLastCalledWith(true, {
      forward: true,
    });
    expect(overlay.setFocusable).toHaveBeenLastCalledWith(false);
    expect(main.webContents.send).toHaveBeenCalledWith(
      "overlay:settings-changed",
      { clickThrough: true },
    );
    expect(overlay.webContents.send).toHaveBeenCalledWith(
      "overlay:settings-changed",
      { clickThrough: true },
    );

    electron.ipcOn.get("overlay:update-settings")?.(
      {},
      { clickThrough: false },
    );
    expect(overlay.setIgnoreMouseEvents).toHaveBeenLastCalledWith(false);
    expect(overlay.setFocusable).toHaveBeenLastCalledWith(true);
    expect(main.webContents.send).toHaveBeenCalledWith(
      "overlay:settings-changed",
      { clickThrough: false },
    );
    expect(overlay.webContents.send).toHaveBeenCalledWith(
      "overlay:settings-changed",
      { clickThrough: false },
    );
  });

  it("persists click-through in overlay-settings.json and restores it on launch", async () => {
    const dir = useTempUserData();
    setup();
    electron.ipcOn.get("overlay:update-settings")?.({}, { clickThrough: true });

    const saved = JSON.parse(
      fs.readFileSync(path.join(dir, "overlay-settings.json"), "utf8"),
    );
    expect(saved.clickThrough).toBe(true);

    electron.windows.length = 0;
    const { manager, overlays, ready } = setup();
    expect(
      await electron.handlers.get("overlay:get-settings")?.(),
    ).toMatchObject({ clickThrough: true });
    manager.showOverlay();
    const [overlay] = overlays();
    ready(overlay);
    expect(overlay.focusable).toBe(false);
    expect(overlay.setIgnoreMouseEvents).toHaveBeenCalledWith(true, {
      forward: true,
    });
  });

  it("toggles click-through via the global shortcut and persists the state", async () => {
    const dir = useTempUserData();
    const { manager, main, overlays, ready } = setup();
    manager.showOverlay();
    const [overlay] = overlays();
    ready(overlay);

    electron.ipcOn.get("overlay:update-settings")?.(
      {},
      { mediaShortcuts: { toggleOverlayClickThrough: "Alt+Shift+C" } },
    );
    const registration = electron.globalShortcut.register.mock.calls.find(
      ([accelerator]) => accelerator === "Alt+Shift+C",
    );
    expect(registration).toBeDefined();
    const trigger = registration![1];

    main.webContents.send.mockClear();
    overlay.webContents.send.mockClear();
    trigger();
    expect(
      await electron.handlers.get("overlay:get-settings")?.(),
    ).toMatchObject({ clickThrough: true });
    expect(overlay.setIgnoreMouseEvents).toHaveBeenLastCalledWith(true, {
      forward: true,
    });
    expect(overlay.setFocusable).toHaveBeenLastCalledWith(false);
    expect(main.webContents.send).toHaveBeenCalledWith(
      "overlay:settings-changed",
      { clickThrough: true },
    );
    expect(
      JSON.parse(
        fs.readFileSync(path.join(dir, "overlay-settings.json"), "utf8"),
      ).clickThrough,
    ).toBe(true);

    trigger();
    expect(
      await electron.handlers.get("overlay:get-settings")?.(),
    ).toMatchObject({ clickThrough: false });
    expect(overlay.setIgnoreMouseEvents).toHaveBeenLastCalledWith(false);
    expect(overlay.setFocusable).toHaveBeenLastCalledWith(true);
    expect(
      JSON.parse(
        fs.readFileSync(path.join(dir, "overlay-settings.json"), "utf8"),
      ).clickThrough,
    ).toBe(false);

    electron.ipcOn.get("overlay:update-settings")?.({}, { enabled: false });
    trigger();
    expect(
      await electron.handlers.get("overlay:get-settings")?.(),
    ).toMatchObject({ clickThrough: false });
  });
});
