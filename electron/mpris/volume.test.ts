import { describe, expect, it, vi } from "vitest";
vi.mock("electron", () => ({
  ipcMain: { on: vi.fn(), handle: vi.fn() },
  shell: { openExternal: vi.fn() },
}));

import { actionsFor, setup, state, watchPlayer } from "./test-helpers.js";

describe("MprisManager volume", () => {
  it("writes Volume through the renderer action and clamps to 0..1", async () => {
    const { manager, player, win } = await setup();
    manager.updateState(state({ volume: 1 }));
    const signals = watchPlayer(player!);
    win.webContents.send.mockClear();

    player!.Volume = 0.5;
    expect(player!.Volume).toBe(0.5);
    expect(signals.changed.at(-1)?.Volume?.value).toBe(0.5);
    expect(actionsFor(win)).toContainEqual({
      type: "setVolume",
      volume: 0.5,
      actionId: 1,
    });

    player!.Volume = 1.5;
    expect(player!.Volume).toBe(1);
    expect(actionsFor(win).at(-1)).toEqual({
      type: "setVolume",
      volume: 1,
      actionId: 2,
    });

    player!.Volume = -0.25;
    expect(player!.Volume).toBe(0);
    expect(actionsFor(win).at(-1)).toEqual({
      type: "setVolume",
      volume: 0,
      actionId: 3,
    });
    manager.dispose();
  });

  it("suppresses stale snapshots and applies ordered renderer acknowledgements", async () => {
    const { manager, player, win } = await setup();
    manager.updateState(state({ volume: 1 }));
    const signals = watchPlayer(player!);
    win.webContents.send.mockClear();

    player!.Volume = 0.2;
    player!.Volume = 0.4;
    player!.Volume = 0.6;
    expect(player!.Volume).toBe(0.6);
    expect(actionsFor(win)).toEqual([
      { type: "setVolume", volume: 0.2, actionId: 1 },
      { type: "setVolume", volume: 0.4, actionId: 2 },
      { type: "setVolume", volume: 0.6, actionId: 3 },
    ]);
    const afterMpris = signals.changed.length;
    win.webContents.send.mockClear();

    manager.updateState(state({ volume: 0.2 }));
    expect(player!.Volume).toBe(0.6);
    expect(signals.changed).toHaveLength(afterMpris);

    manager.updateState(state({ volume: 0.2, volumeAckId: 1 }));
    manager.updateState(state({ volume: 0.4, volumeAckId: 2 }));
    manager.updateState(state({ volume: 0.6, volumeAckId: 3 }));
    expect(player!.Volume).toBe(0.6);
    expect(signals.changed).toHaveLength(afterMpris);

    manager.updateState(state({ volume: 0.15 }));
    expect(player!.Volume).toBe(0.15);
    expect(signals.changed.at(-1)?.Volume?.value).toBe(0.15);
    expect(actionsFor(win)).toHaveLength(0);
    manager.dispose();
  });

  it("coalesces duplicate MPRIS volume targets", async () => {
    const { manager, player, win } = await setup();
    manager.updateState(state({ volume: 1 }));
    const signals = watchPlayer(player!);
    win.webContents.send.mockClear();

    player!.Volume = 0.3;
    player!.Volume = 0.3;
    expect(actionsFor(win)).toEqual([
      { type: "setVolume", volume: 0.3, actionId: 1 },
    ]);
    expect(signals.changed).toHaveLength(1);
    manager.dispose();
  });
});
