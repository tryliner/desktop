import { describe, expect, it, vi } from "vitest";

const electron = vi.hoisted(() => {
  const { EventEmitter } =
    require("node:events") as typeof import("node:events");
  const windows: FakeWindow[] = [];

  class FakeContents extends EventEmitter {
    executeJavaScript = vi.fn(async (_code: string) => undefined);
  }

  class FakeWindow extends EventEmitter {
    webContents = new FakeContents();
    destroyed = false;
    bounds = { x: 0, y: 0, width: 0, height: 0 };
    loadFile = vi.fn(async () => {});
    loadURL = vi.fn(async () => {});
    setOpacity = vi.fn();
    setIgnoreMouseEvents = vi.fn();
    setPosition = vi.fn();
    show = vi.fn();
    showInactive = vi.fn();
    focus = vi.fn();
    blur = vi.fn();
    constructor() {
      super();
      windows.push(this);
    }
    isDestroyed() {
      return this.destroyed;
    }
    destroy() {
      this.destroyed = true;
      this.emit("closed");
    }
    isFocused() {
      return false;
    }
    getBounds() {
      return this.bounds;
    }
    setBounds(bounds: { x: number; y: number; width: number; height: number }) {
      this.bounds = bounds;
    }
  }

  const workArea = { x: 0, y: 0, width: 1920, height: 1032 };
  return {
    windows,
    module: {
      BrowserWindow: FakeWindow,
      app: { isPackaged: true },
      screen: {
        getCursorScreenPoint: () => ({ x: 1700, y: 1060 }),
        getDisplayNearestPoint: () => ({ workArea }),
      },
    },
  };
});

vi.mock("electron", () => electron.module);
vi.mock("./ipc-guard.js", () => ({ confineToApp: () => {} }));

import { createTrayMenu } from "./tray-menu";

describe("tray menu", () => {
  it("resyncs the open menu when the overlay changes during the first push", async () => {
    let overlayOpen = false;
    const menu = createTrayMenu("/dist", {
      show: vi.fn(),
      quit: vi.fn(),
      player: vi.fn(),
      toggleOverlay: vi.fn(),
      state: () => ({ player: null, overlayOpen }),
    });
    const win = electron.windows.at(-1)!;
    const pushed: boolean[] = [];
    let releaseFirst = () => {};
    win.webContents.executeJavaScript
      .mockImplementationOnce(async (code: string) => {
        pushed.push(code.includes('"overlayOpen":true'));
        await new Promise<void>((resolve) => {
          releaseFirst = resolve;
        });
        return undefined;
      })
      .mockImplementation(async (code: string) => {
        pushed.push(code.includes('"overlayOpen":true'));
        return undefined;
      });

    win.emit("ready-to-show");
    menu.open();
    overlayOpen = true;
    menu.refresh();
    releaseFirst();

    await vi.waitFor(() => expect(pushed).toEqual([false, true]));
    expect(win.show).toHaveBeenCalled();
    menu.destroy();
  });
});
