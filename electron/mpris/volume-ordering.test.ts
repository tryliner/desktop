import { describe, expect, it, vi } from "vitest";
vi.mock("electron", () => ({
  ipcMain: { on: vi.fn(), handle: vi.fn() },
  shell: { openExternal: vi.fn() },
}));

import { actionsFor, setup, state, watchPlayer } from "./test-helpers.js";

describe("MprisManager volume ordering", () => {
  it("does not discard pending writes when an older snapshot arrives first", async () => {
    const { manager, player, win } = await setup();
    manager.updateState(state({ volume: 0.8 }));
    const signals = watchPlayer(player!);
    win.webContents.send.mockClear();

    player!.Volume = 0.2;
    player!.Volume = 0.4;
    expect(player!.Volume).toBe(0.4);
    const changedAfterWrites = signals.changed.length;

    manager.updateState(state({ volume: 0.8, handledVolumeActionId: 0 }));
    expect(player!.Volume).toBe(0.4);
    expect(signals.changed).toHaveLength(changedAfterWrites);

    manager.updateState(state({ volume: 0.2, volumeAckId: 1 }));
    manager.updateState(state({ volume: 0.4, volumeAckId: 2 }));
    expect(player!.Volume).toBe(0.4);
    expect(signals.changed).toHaveLength(changedAfterWrites);
    manager.dispose();
  });

  it("keeps long rapid bursts stable when echoes outpace the pending bound", async () => {
    const { manager, player, win } = await setup();
    manager.updateState(state({ volume: 1 }));
    const signals = watchPlayer(player!);
    win.webContents.send.mockClear();

    for (let i = 1; i <= 80; i++) {
      player!.Volume = i / 100;
    }
    const sent = actionsFor(win);
    expect(sent).toHaveLength(80);
    const changedAfterWrites = signals.changed.length;

    for (const action of sent) {
      if (action.type !== "setVolume") continue;
      manager.updateState(
        state({ volume: action.volume, volumeAckId: action.actionId }),
      );
    }
    expect(player!.Volume).toBe(0.8);
    expect(signals.changed).toHaveLength(changedAfterWrites);
    manager.dispose();
  });

  it("keeps returning to an earlier volume value stable", async () => {
    const { manager, player, win } = await setup();
    manager.updateState(state({ volume: 1 }));
    const signals = watchPlayer(player!);
    win.webContents.send.mockClear();

    for (let i = 1; i <= 64; i++) player!.Volume = i / 100;
    player!.Volume = 0.01;
    const sent = actionsFor(win);
    expect(sent).toHaveLength(65);
    expect(player!.Volume).toBe(0.01);
    const changedAfterWrites = signals.changed.length;

    for (const action of sent) {
      if (action.type !== "setVolume") continue;
      manager.updateState(
        state({ volume: action.volume, volumeAckId: action.actionId }),
      );
    }
    expect(player!.Volume).toBe(0.01);
    expect(signals.changed).toHaveLength(changedAfterWrites);
    manager.dispose();
  });
});
