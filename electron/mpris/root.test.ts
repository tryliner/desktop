import { describe, expect, it, vi } from "vitest";
vi.mock("electron", () => ({
  ipcMain: { on: vi.fn(), handle: vi.fn() },
  shell: { openExternal: vi.fn() },
}));

import {
  actionsFor,
  fakeWindow,
  setup,
  state,
  watchPlayer,
} from "./test-helpers.js";

describe("MprisManager interfaces", () => {
  it("exposes the minimal root interface and forwards Raise and Quit", async () => {
    const quit = vi.fn();
    const win = fakeWindow();
    const { root, manager } = await setup({ window: win, quit });

    expect(root).toBeDefined();
    expect(root!.Identity).toBe("Liner");
    expect(root!.DesktopEntry).toBe("liner");
    expect(root!.CanQuit).toBe(true);
    expect(root!.CanRaise).toBe(true);
    expect(root!.HasTrackList).toBe(false);
    expect(root!.SupportedUriSchemes).toEqual([]);
    expect(root!.SupportedMimeTypes).toEqual([]);

    (root!.Raise as () => void)();
    expect(win.restore).toHaveBeenCalled();
    expect(win.show).toHaveBeenCalled();
    expect(win.focus).toHaveBeenCalled();

    (root!.Quit as () => void)();
    expect(quit).not.toHaveBeenCalled();
    await new Promise((resolve) => setImmediate(resolve));
    expect(quit).toHaveBeenCalledTimes(1);
    manager.dispose();
  });

  it("forwards transport actions to the main window", async () => {
    const { manager, player, win } = await setup();
    (player!.Next as () => void)();
    (player!.Previous as () => void)();
    (player!.Pause as () => void)();
    (player!.PlayPause as () => void)();
    (player!.Stop as () => void)();
    (player!.Play as () => void)();

    expect(actionsFor(win)).toEqual([
      { type: "next" },
      { type: "previous" },
      { type: "pause" },
      { type: "playPause" },
      { type: "stop" },
      { type: "play" },
    ]);
    manager.dispose();
  });

  it("supports shuffle and loop status control", async () => {
    const { manager, player, win } = await setup();
    manager.updateState(state());
    const signals = watchPlayer(player!);
    win.webContents.send.mockClear();

    player!.Shuffle = true;
    expect(player!.Shuffle).toBe(true);
    expect(signals.changed.at(-1)?.Shuffle?.value).toBe(true);
    expect(actionsFor(win).at(-1)).toEqual({
      type: "setShuffle",
      shuffle: true,
    });

    player!.LoopStatus = "Track";
    expect(player!.LoopStatus).toBe("Track");
    expect(signals.changed.at(-1)?.LoopStatus?.value).toBe("Track");
    expect(actionsFor(win).at(-1)).toEqual({
      type: "setRepeat",
      repeat: "one",
    });
    manager.dispose();
  });
});
