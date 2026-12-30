import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act } from "react";

const engine = vi.hoisted(() => ({
  resume: vi.fn(),
  pause: vi.fn(),
  togglePlayPause: vi.fn(),
  stop: vi.fn(),
  skipNextPreservingState: vi.fn(),
  skipPreviousPreservingState: vi.fn(),
  seekFromMpris: vi.fn(),
  setVolume: vi.fn(),
  setShuffle: vi.fn(),
  setRepeat: vi.fn(),
}));

vi.mock("@/features/player", async () => {
  const { usePlayerStore } =
    await import("@/features/player/store/playerStore");
  const { toVolumeGain, toVolumeLevel } =
    await import("@/features/player/engine/volume");
  return { playerEngine: engine, usePlayerStore, toVolumeGain, toVolumeLevel };
});

import { usePlayerStore } from "@/features/player";
import {
  createMprisHarness,
  resetPlayerState,
  type MprisHarness,
} from "./test-helpers";

describe("useMprisSync action dispatch", () => {
  let harness: MprisHarness;

  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(1_000_000);
    resetPlayerState();
    for (const fn of Object.values(engine)) fn.mockClear();
    harness = createMprisHarness();
    harness.mount();
  });

  afterEach(() => {
    harness.cleanup();
    vi.useRealTimers();
  });

  it("forwards transport and control actions with perceptual volume conversion", () => {
    harness.emit({ type: "play" });
    expect(engine.resume).toHaveBeenCalledTimes(1);

    harness.emit({ type: "pause" });
    expect(engine.pause).toHaveBeenCalledTimes(1);

    harness.emit({ type: "playPause" });
    expect(engine.togglePlayPause).toHaveBeenCalledTimes(1);

    harness.emit({ type: "stop" });
    expect(engine.stop).toHaveBeenCalledTimes(1);

    harness.emit({ type: "next" });
    expect(engine.skipNextPreservingState).toHaveBeenCalledTimes(1);

    harness.emit({ type: "previous" });
    expect(engine.skipPreviousPreservingState).toHaveBeenCalledTimes(1);

    harness.emit({ type: "seek", positionMs: 5_000, trackId: "a" });
    expect(engine.seekFromMpris).toHaveBeenLastCalledWith(5_000);

    harness.emit({ type: "seek", positionMs: -10, trackId: "a" });
    expect(engine.seekFromMpris).toHaveBeenLastCalledWith(0);

    harness.emit({ type: "seek", positionMs: 4_000, trackId: "stale" });
    expect(engine.seekFromMpris).toHaveBeenCalledTimes(2);

    harness.emit({ type: "setVolume", volume: 0.5, actionId: 1 });
    expect(engine.setVolume).toHaveBeenLastCalledWith(0.25);

    harness.emit({ type: "setShuffle", shuffle: true });
    expect(engine.setShuffle).toHaveBeenLastCalledWith(true);

    harness.emit({ type: "setRepeat", repeat: "all" });
    expect(engine.setRepeat).toHaveBeenLastCalledWith("all");
  });

  it("acknowledges volume actions by id and keeps the handled id in later snapshots", () => {
    harness.clearSent();
    harness.emit({ type: "setVolume", volume: 0.5, actionId: 7 });
    expect(harness.sent.at(-1)).toMatchObject({
      volumeAckId: 7,
      handledVolumeActionId: 7,
    });

    harness.clearSent();
    act(() => usePlayerStore.getState().setStatus("paused"));
    expect(harness.sent.at(-1)).toMatchObject({
      status: "paused",
      handledVolumeActionId: 7,
    });
    expect(harness.sent.at(-1)).not.toHaveProperty("volumeAckId");
  });

  it("ignores malformed actions", () => {
    const before = {
      seek: engine.seekFromMpris.mock.calls.length,
      volume: engine.setVolume.mock.calls.length,
      shuffle: engine.setShuffle.mock.calls.length,
      repeat: engine.setRepeat.mock.calls.length,
    };
    harness.emit({ type: "seek", positionMs: Number.NaN, trackId: "a" });
    harness.emit({ type: "seek", positionMs: "5000", trackId: "a" });
    harness.emit({ type: "setVolume", volume: Number.NaN });
    harness.emit({ type: "setVolume", volume: Infinity });
    harness.emit({ type: "setShuffle", shuffle: "yes" });
    harness.emit({ type: "setRepeat", repeat: "bad" });
    harness.emit(null);
    harness.emit({ type: "unknown" });

    expect(engine.seekFromMpris).toHaveBeenCalledTimes(before.seek);
    expect(engine.setVolume).toHaveBeenCalledTimes(before.volume);
    expect(engine.setShuffle).toHaveBeenCalledTimes(before.shuffle);
    expect(engine.setRepeat).toHaveBeenCalledTimes(before.repeat);
  });
});
