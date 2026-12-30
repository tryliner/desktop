import { afterEach, describe, expect, it, vi } from "vitest";
vi.mock("electron", () => ({
  ipcMain: { on: vi.fn(), handle: vi.fn() },
  shell: { openExternal: vi.fn() },
}));

import { MprisManager } from "../mpris.js";
import { FakeBus, dbusModuleFor } from "./test-dbus.js";

describe("MprisManager reconnection", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("retries a failed startup with bounded backoff and stops after dispose", async () => {
    vi.useFakeTimers();
    const bus = new FakeBus();
    const logger = { warn: vi.fn() };
    const loadDbus = vi
      .fn()
      .mockRejectedValueOnce(new Error("no bus"))
      .mockRejectedValueOnce(new Error("still no bus"))
      .mockImplementation(async () => dbusModuleFor(bus));
    const manager = new MprisManager({
      getMainWindow: () => null,
      logger,
      loadDbus,
    });

    await manager.start();
    expect(loadDbus).toHaveBeenCalledTimes(1);
    expect(bus.exported.size).toBe(0);

    await vi.advanceTimersByTimeAsync(1_000);
    expect(loadDbus).toHaveBeenCalledTimes(2);
    expect(bus.exported.size).toBe(0);

    await vi.advanceTimersByTimeAsync(1_999);
    expect(loadDbus).toHaveBeenCalledTimes(2);

    await vi.advanceTimersByTimeAsync(1);
    expect(loadDbus).toHaveBeenCalledTimes(3);
    expect(bus.exported.has("/org/mpris/MediaPlayer2")).toBe(true);

    manager.dispose();
  });

  it("cancels a scheduled retry when disposed", async () => {
    vi.useFakeTimers();
    const loadDbus = vi.fn().mockRejectedValue(new Error("no bus"));
    const manager = new MprisManager({
      getMainWindow: () => null,
      logger: { warn: vi.fn() },
      loadDbus,
    });

    await manager.start();
    expect(loadDbus).toHaveBeenCalledTimes(1);
    manager.dispose();
    await vi.advanceTimersByTimeAsync(60_000);
    expect(loadDbus).toHaveBeenCalledTimes(1);
  });
});
