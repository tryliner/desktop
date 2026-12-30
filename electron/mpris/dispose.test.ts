import { describe, expect, it, vi } from "vitest";
vi.mock("electron", () => ({
  ipcMain: { on: vi.fn(), handle: vi.fn() },
  shell: { openExternal: vi.fn() },
}));

import { setup, state, watchPlayer } from "./test-helpers.js";

const MPRIS_PATH = "/org/mpris/MediaPlayer2";

describe("MprisManager disposal", () => {
  it("cleans up the service on dispose and is idempotent", async () => {
    const { manager, bus, player } = await setup();
    manager.updateState(state());
    const signals = watchPlayer(player!);
    const changedBefore = signals.changed.length;

    manager.dispose();
    manager.dispose();

    expect(bus.unexport).toHaveBeenCalledWith(MPRIS_PATH);
    expect(bus.releaseName).toHaveBeenCalledWith(
      "org.mpris.MediaPlayer2.liner",
    );
    expect(bus.disconnect).toHaveBeenCalledTimes(1);

    manager.updateState(state({ status: "paused", volume: 0.2 }));
    expect(signals.changed).toHaveLength(changedBefore);
  });
});
