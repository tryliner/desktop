import { describe, expect, it, vi } from "vitest";
vi.mock("electron", () => ({
  ipcMain: { on: vi.fn(), handle: vi.fn() },
  shell: { openExternal: vi.fn() },
}));

import {
  actionsFor,
  setup,
  state,
  track,
  trackPath,
  watchPlayer,
} from "./test-helpers.js";

describe("MprisManager seek notifications", () => {
  it("emits Seeked for explicit jumps, large drift and track changes", async () => {
    const { manager, player } = await setup();
    manager.updateState(state({ positionMs: 10_000 }));
    const signals = watchPlayer(player!);

    manager.updateState(state({ positionMs: 10_500 }));
    expect(signals.seeked).toHaveLength(0);

    manager.updateState(state({ positionMs: 10_600, explicitSeek: true }));
    expect(signals.seeked).toEqual([10_600_000]);

    manager.updateState(state({ positionMs: 12_000 }));
    expect(signals.seeked.at(-1)).toBe(12_000_000);

    manager.updateState(
      state({ track: track({ id: "track-2" }), positionMs: 0 }),
    );
    expect(signals.seeked.at(-1)).toBe(0);
    expect(player!.Metadata).toBeDefined();
    manager.dispose();
  });

  it("ignores out-of-range SetPosition and stale track paths", async () => {
    const { manager, player, win } = await setup();
    manager.updateState(state({ positionMs: 10_000 }));
    const signals = watchPlayer(player!);
    win.webContents.send.mockClear();

    const oldPath = trackPath("abcdefghij-");
    const newPath = trackPath("abcdefghij_");
    manager.updateState(
      state({ track: track({ id: "abcdefghij_" }), positionMs: 10_000 }),
    );
    const seekedBefore = signals.seeked.length;
    win.webContents.send.mockClear();

    (player!.SetPosition as (id: string, pos: number) => void)(
      oldPath,
      50_000_000,
    );
    expect(signals.seeked).toHaveLength(seekedBefore);
    expect(actionsFor(win)).toHaveLength(0);

    (player!.SetPosition as (id: string, pos: number) => void)(
      newPath,
      999_000_000,
    );
    (player!.SetPosition as (id: string, pos: number) => void)(newPath, -1);
    expect(signals.seeked).toHaveLength(seekedBefore);
    expect(actionsFor(win)).toHaveLength(0);

    (player!.SetPosition as (id: string, pos: number) => void)(
      newPath,
      50_000_000,
    );
    expect(signals.seeked.at(-1)).toBe(50_000_000);
    expect(actionsFor(win).at(-1)).toEqual({
      type: "seek",
      positionMs: 50_000,
      trackId: "abcdefghij_",
    });

    (player!.SetPosition as (id: string, pos: unknown) => void)(
      newPath,
      "not-a-number",
    );
    expect(actionsFor(win)).toHaveLength(1);
    manager.dispose();
  });

  it("clamps in-range Seek offsets and routes past-end offsets to Next", async () => {
    const { manager, player, win } = await setup({ now: () => 5_000 });
    manager.updateState(state({ positionMs: 10_000 }));
    const signals = watchPlayer(player!);
    win.webContents.send.mockClear();

    (player!.Seek as (offsetUs: number) => void)(0);
    expect(signals.seeked).toHaveLength(0);

    (player!.Seek as (offsetUs: number) => void)(5_000_000);
    expect(signals.seeked.at(-1)).toBe(15_000_000);
    expect(actionsFor(win).at(-1)).toEqual({
      type: "seek",
      positionMs: 15_000,
      trackId: "track-1",
    });

    (player!.Seek as (offsetUs: number) => void)(-100_000_000);
    expect(signals.seeked.at(-1)).toBe(0);
    expect(actionsFor(win).at(-1)).toEqual({
      type: "seek",
      positionMs: 0,
      trackId: "track-1",
    });

    const seekedBefore = signals.seeked.length;
    (player!.Seek as (offsetUs: number) => void)(250_000_000);
    expect(signals.seeked).toHaveLength(seekedBefore);
    expect(actionsFor(win).at(-1)).toEqual({ type: "next" });
    manager.dispose();
  });
});
