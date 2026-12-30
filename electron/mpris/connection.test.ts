import { describe, expect, it, vi } from "vitest";
vi.mock("electron", () => ({
  ipcMain: { on: vi.fn(), handle: vi.fn() },
  shell: { openExternal: vi.fn() },
}));

import * as dbus from "dbus-next";
import { MprisManager } from "../mpris.js";
import { FakeBus, dbusModuleFor } from "./test-dbus.js";
import { setup } from "./test-helpers.js";

const MPRIS_PATH = "/org/mpris/MediaPlayer2";

describe("MprisManager connection", () => {
  it("exports the service on the session bus and owns the primary name", async () => {
    const { bus, root, player, manager } = await setup();
    expect(bus.requestName).toHaveBeenCalledWith(
      "org.mpris.MediaPlayer2.liner",
      dbus.NameFlag.DO_NOT_QUEUE,
    );
    expect(bus.exported.has(MPRIS_PATH)).toBe(true);
    expect(root?.$name).toBe("org.mpris.MediaPlayer2");
    expect(player?.$name).toBe("org.mpris.MediaPlayer2.Player");
    manager.dispose();
  });

  it("connects unix bus addresses through net sockets instead of usocket", async () => {
    const previous = process.env.DBUS_SESSION_BUS_ADDRESS;
    process.env.DBUS_SESSION_BUS_ADDRESS =
      "unix:path=/run/user/1000/bus;unix:abstract=liner";
    const bus = new FakeBus();
    const sessionBus = vi.fn((_options?: { busAddress?: string }) => bus);
    const logger = { warn: vi.fn() };
    const manager = new MprisManager({
      getMainWindow: () => null,
      loadDbus: async () => dbusModuleFor(bus, sessionBus),
      logger,
    });
    try {
      await manager.start();
      expect(sessionBus).toHaveBeenCalledWith({
        busAddress: "unix:socket=/run/user/1000/bus;unix:socket=\u0000liner",
      });
      expect(bus.exported.has(MPRIS_PATH)).toBe(true);
      expect(logger.warn).not.toHaveBeenCalled();
    } finally {
      manager.dispose();
      if (previous === undefined) delete process.env.DBUS_SESSION_BUS_ADDRESS;
      else process.env.DBUS_SESSION_BUS_ADDRESS = previous;
    }
  });

  it("falls back to an instance name when the primary name is taken", async () => {
    const bus = new FakeBus();
    bus.requestName
      .mockResolvedValueOnce(dbus.RequestNameReply.EXISTS)
      .mockResolvedValueOnce(dbus.RequestNameReply.PRIMARY_OWNER);
    const { manager } = await setup({ bus, processId: 987 });
    expect(bus.requestName).toHaveBeenNthCalledWith(
      1,
      "org.mpris.MediaPlayer2.liner",
      dbus.NameFlag.DO_NOT_QUEUE,
    );
    expect(bus.requestName).toHaveBeenNthCalledWith(
      2,
      "org.mpris.MediaPlayer2.liner.instance987",
      dbus.NameFlag.DO_NOT_QUEUE,
    );
    manager.dispose();
  });

  it("stays quiet when no name can be acquired or the bus module fails to load", async () => {
    const bus = new FakeBus();
    bus.requestName.mockResolvedValue(dbus.RequestNameReply.EXISTS);
    const { manager, logger } = await setup({ bus });
    expect(bus.exported.has(MPRIS_PATH)).toBe(false);
    expect(bus.disconnect).toHaveBeenCalledTimes(1);
    expect(logger.warn).toHaveBeenCalled();
    manager.dispose();

    const failedLogger = { warn: vi.fn() };
    const failed = new MprisManager({
      getMainWindow: () => null,
      logger: failedLogger,
      loadDbus: async () => {
        throw new Error("no bus");
      },
    });
    await expect(failed.start()).resolves.toBeUndefined();
    expect(failedLogger.warn).toHaveBeenCalled();
    failed.dispose();
  });
});
