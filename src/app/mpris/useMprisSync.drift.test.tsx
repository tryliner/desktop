import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/features/player", async () => {
  const { usePlayerStore } =
    await import("@/features/player/store/playerStore");
  const { toVolumeGain, toVolumeLevel } =
    await import("@/features/player/engine/volume");
  return {
    playerEngine: {},
    usePlayerStore,
    toVolumeGain,
    toVolumeLevel,
  };
});
import { act } from "react";
import { usePlayerStore } from "@/features/player/store/playerStore";
import {
  createMprisHarness,
  resetPlayerState,
  type MprisHarness,
} from "./test-helpers";

describe("useMprisSync position reconciliation", () => {
  let harness: MprisHarness;

  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(1_000_000);
    resetPlayerState();
    harness = createMprisHarness();
    harness.mount();
  });

  afterEach(() => {
    harness.cleanup();
    vi.useRealTimers();
  });

  it("resyncs on playing seeks but ignores small clock jitter", () => {
    for (let t = 250; t <= 2_000; t += 250) harness.tick(t);
    harness.clearSent();

    act(() => usePlayerStore.getState().setPosition(2_300));
    expect(harness.sent).toHaveLength(0);

    act(() => usePlayerStore.getState().setPosition(60_000));
    expect(harness.sent).toHaveLength(1);
    expect(harness.sent[0]).toMatchObject({
      status: "playing",
      positionMs: 60_000,
    });

    harness.clearSent();
    for (let t = 60_250; t <= 61_000; t += 250) harness.tick(t);
    expect(harness.sent).toHaveLength(0);
  });

  it("resyncs paused drift sooner than playing drift", () => {
    act(() => usePlayerStore.getState().setStatus("paused"));
    act(() => usePlayerStore.getState().setPosition(30_000));
    harness.clearSent();

    act(() => usePlayerStore.getState().setPosition(30_100));
    expect(harness.sent).toHaveLength(0);

    act(() => usePlayerStore.getState().setPosition(30_400));
    expect(harness.sent).toHaveLength(1);
    expect(harness.sent[0]).toMatchObject({
      status: "paused",
      positionMs: 30_400,
    });
  });

  it("notifies explicit small seeks instead of filtering them as drift", () => {
    act(() => usePlayerStore.getState().setStatus("paused"));
    act(() => usePlayerStore.getState().setPosition(10_000));
    harness.clearSent();

    act(() => usePlayerStore.getState().setPosition(10_100, true));
    expect(harness.sent).toHaveLength(1);
    expect(harness.sent[0]).toMatchObject({
      status: "paused",
      positionMs: 10_100,
      explicitSeek: true,
    });
  });
});
