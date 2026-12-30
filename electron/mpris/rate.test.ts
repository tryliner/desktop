import { describe, expect, it, vi } from "vitest";
vi.mock("electron", () => ({
  ipcMain: { on: vi.fn(), handle: vi.fn() },
  shell: { openExternal: vi.fn() },
}));

import { actionsFor, setup, state } from "./test-helpers.js";

describe("MprisManager playback rate", () => {
  it("advertises the rate used to interpolate position and clamps metadata", async () => {
    let now = 1_000;
    const { manager, player, win } = await setup({ now: () => now });
    manager.updateState(state({ positionMs: 5_000 }));
    win.webContents.send.mockClear();

    now = 3_000;
    expect(player!.Position).toBe(7_000_000);
    expect(player!.Rate).toBe(1);
    expect(player!.MinimumRate).toBe(0.5);
    expect(player!.MaximumRate).toBe(2);

    manager.updateState(
      state({ positionMs: 7_000, playbackRate: 1.5, status: "playing" }),
    );
    expect(player!.Rate).toBe(1.5);
    now = 5_000;
    expect(player!.Position).toBe(10_000_000);
    expect(actionsFor(win)).toEqual([]);

    player!.Rate = 2;
    expect(player!.Rate).toBe(1.5);
    expect(actionsFor(win)).toEqual([]);

    manager.updateState(
      state({ positionMs: 10_000, playbackRate: 1.5, status: "paused" }),
    );
    now = 9_000;
    expect(player!.Position).toBe(10_000_000);

    manager.updateState(
      state({ positionMs: 10_000, playbackRate: 9, status: "playing" }),
    );
    expect(player!.Rate).toBe(2);
    manager.updateState(
      state({ positionMs: 10_000, playbackRate: 0.1, status: "playing" }),
    );
    expect(player!.Rate).toBe(0.5);
    manager.dispose();
  });
});
