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
  track,
  type MprisHarness,
} from "./test-helpers";

describe("useMprisSync state publication", () => {
  let harness: MprisHarness;

  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(1_000_000);
    resetPlayerState();
    harness = createMprisHarness();
  });

  afterEach(() => {
    harness.cleanup();
    vi.useRealTimers();
  });

  it("does nothing on non-linux platforms or when the preload api is missing", () => {
    harness.mount({ platform: "win32" });
    expect(harness.sent).toHaveLength(0);
    expect(harness.actionListener).toBeNull();
    act(() => usePlayerStore.getState().setVolume(0.5));
    expect(harness.sent).toHaveLength(0);

    harness.unmount();
    harness.mount({ update: false, listen: false });
    act(() => usePlayerStore.getState().setVolume(0.75));
    expect(harness.sent).toHaveLength(0);
  });

  it("sends the initial state with perceptual volume and stays quiet during playback ticks", () => {
    harness.mount();
    expect(harness.sent).toHaveLength(1);
    expect(harness.sent[0]).toMatchObject({
      status: "playing",
      track: {
        id: "a",
        title: "Title a",
        artist: "Artist A, Artist B",
        album: "Album",
        coverUrl: "https://cdn/a.jpg",
        durationMs: 200_000,
      },
      positionMs: 0,
      durationMs: 200_000,
      volume: 0.5,
      playbackRate: 1,
      shuffle: false,
      repeat: "off",
    });
    harness.clearSent();
    for (let t = 250; t <= 10_000; t += 250) harness.tick(t);
    expect(harness.sent).toHaveLength(0);
  });

  it("syncs playback status, metadata, volume, shuffle, repeat and rate changes", () => {
    harness.mount();
    harness.clearSent();

    act(() => usePlayerStore.getState().setStatus("paused"));
    expect(harness.sent.at(-1)).toMatchObject({ status: "paused" });

    act(() => usePlayerStore.getState().setVolume(0.64));
    expect(harness.sent.at(-1)).toMatchObject({ volume: 0.8 });

    act(() => usePlayerStore.getState().setCurrentTrack(track("b"), 1));
    expect(harness.sent.at(-1)).toMatchObject({
      track: { id: "b", title: "Title b" },
    });

    act(() => usePlayerStore.getState().setDuration(123_000));
    expect(harness.sent.at(-1)).toMatchObject({ durationMs: 123_000 });

    act(() => usePlayerStore.getState().setShuffle(true));
    expect(harness.sent.at(-1)).toMatchObject({ shuffle: true });

    act(() => usePlayerStore.getState().setRepeat("one"));
    expect(harness.sent.at(-1)).toMatchObject({ repeat: "one" });

    act(() => usePlayerStore.getState().setPlaybackRate(1.5));
    expect(harness.sent.at(-1)).toMatchObject({ playbackRate: 1.5 });

    act(() =>
      usePlayerStore
        .getState()
        .setCurrentTrack(track("c", { durationMs: 90_000 }), 2),
    );
    expect(harness.sent.at(-1)).toMatchObject({
      track: { id: "c", durationMs: 90_000 },
      durationMs: 123_000,
    });
  });

  it("stops sending and unsubscribes the action listener on unmount", () => {
    harness.mount();
    harness.unmount();
    expect(harness.unsubscribe).toHaveBeenCalledTimes(1);

    harness.clearSent();
    act(() => usePlayerStore.getState().setVolume(0.9));
    expect(harness.sent).toHaveLength(0);
  });
});
