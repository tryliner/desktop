import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import type { Track } from "@/shared/types";
import type {
  MprisAction,
  MprisStatePayload,
} from "@/features/mpris/contracts";

const engine = vi.hoisted(() => ({
  resume: vi.fn(),
  pause: vi.fn(),
  togglePlayPause: vi.fn(),
  skipNext: vi.fn(),
  skipPrevious: vi.fn(),
  seek: vi.fn(),
  setVolume: vi.fn(),
  setShuffle: vi.fn(),
  setRepeat: vi.fn(),
}));

vi.mock("@/features/player/engine/playerEngine", () => ({
  playerEngine: engine,
}));

import { usePlayerStore } from "@/features/player/store/playerStore";
import { useMprisSync } from "./useMprisSync";

function track(id: string, overrides: Partial<Track> = {}): Track {
  return {
    id,
    title: `Title ${id}`,
    artists: "Artist",
    coverUrl: `https://cdn/${id}.jpg`,
    durationMs: 200_000,
    playCount: 0,
    album: { id: "album-1", title: "Album" },
    ...overrides,
  };
}

function Probe() {
  useMprisSync();
  return null;
}

describe("useMprisSync", () => {
  let container: HTMLDivElement;
  let root: Root;
  let sent: MprisStatePayload[];
  let actionListener: ((action: MprisAction) => void) | null;
  let unsubscribe: ReturnType<typeof vi.fn>;

  function mount(
    options: {
      platform?: string;
      update?: boolean;
      listen?: boolean;
    } = {},
  ) {
    const { platform = "linux", update = true, listen = true } = options;
    const api = {
      platform,
      ...(update
        ? {
            mprisUpdateState: (state: MprisStatePayload) => {
              sent.push(state);
            },
          }
        : {}),
      ...(listen
        ? {
            onMprisAction: (cb: (action: MprisAction) => void) => {
              actionListener = cb;
              return unsubscribe;
            },
          }
        : {}),
    };
    window.linerElectron = api as never;
    act(() => {
      root.render(<Probe />);
    });
  }

  function tick(positionMs: number, advanceMs = 250) {
    act(() => {
      usePlayerStore.getState().setPosition(positionMs);
      vi.advanceTimersByTime(advanceMs);
    });
  }

  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(1_000_000);
    sent = [];
    actionListener = null;
    unsubscribe = vi.fn();
    for (const fn of Object.values(engine)) fn.mockClear();
    usePlayerStore.setState({
      status: "playing",
      currentTrack: track("a", {
        artists: "Artist A, Artist B",
        coverUrl: "https://cdn/a.jpg",
        durationMs: 200_000,
        album: { id: "album-1", title: "Album" },
      }),
      queue: [track("a")],
      currentIndex: 0,
      positionMs: 0,
      durationMs: 200_000,
      volume: 0.25,
      playbackRate: 1,
      shuffle: false,
      repeat: "off",
    });
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    delete window.linerElectron;
    vi.useRealTimers();
  });

  it("does nothing on non-linux platforms or when the preload api is missing", () => {
    mount({ platform: "win32" });
    expect(sent).toHaveLength(0);
    expect(actionListener).toBeNull();
    act(() => usePlayerStore.getState().setVolume(0.5));
    expect(sent).toHaveLength(0);

    act(() => root.unmount());
    root = createRoot(container);
    mount({ update: false, listen: false });
    act(() => usePlayerStore.getState().setVolume(0.75));
    expect(sent).toHaveLength(0);
  });

  it("sends the initial state with perceptual volume and stays quiet during normal playback ticks", () => {
    mount();
    expect(sent).toHaveLength(1);
    expect(sent[0]).toMatchObject({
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

    sent = [];
    for (let t = 250; t <= 10_000; t += 250) tick(t);
    expect(sent).toHaveLength(0);
  });

  it("syncs playback status, metadata, volume, shuffle, repeat and rate changes", () => {
    mount();
    sent = [];

    act(() => usePlayerStore.getState().setStatus("paused"));
    expect(sent.at(-1)).toMatchObject({ status: "paused" });

    act(() => usePlayerStore.getState().setVolume(0.64));
    expect(sent.at(-1)).toMatchObject({ volume: 0.8 });

    act(() => usePlayerStore.getState().setCurrentTrack(track("b"), 1));
    expect(sent.at(-1)).toMatchObject({ track: { id: "b", title: "Title b" } });

    act(() => usePlayerStore.getState().setDuration(123_000));
    expect(sent.at(-1)).toMatchObject({ durationMs: 123_000 });

    act(() => usePlayerStore.getState().setShuffle(true));
    expect(sent.at(-1)).toMatchObject({ shuffle: true });

    act(() => usePlayerStore.getState().setRepeat("one"));
    expect(sent.at(-1)).toMatchObject({ repeat: "one" });

    act(() => usePlayerStore.getState().setPlaybackRate(1.5));
    expect(sent.at(-1)).toMatchObject({ playbackRate: 1.5 });

    // duration is preferred over the track fallback for metadata length
    act(() =>
      usePlayerStore
        .getState()
        .setCurrentTrack(track("c", { durationMs: 90_000 }), 2),
    );
    expect(sent.at(-1)).toMatchObject({
      track: { id: "c", durationMs: 90_000 },
      durationMs: 123_000,
    });
  });

  it("resyncs on playing seeks but ignores small clock jitter", () => {
    mount();
    for (let t = 250; t <= 2_000; t += 250) tick(t);
    sent = [];

    // small drift stays local to the main process interpolation
    act(() => usePlayerStore.getState().setPosition(2_300));
    expect(sent).toHaveLength(0);

    // real seek sends a fresh snapshot
    act(() => usePlayerStore.getState().setPosition(60_000));
    expect(sent).toHaveLength(1);
    expect(sent[0]).toMatchObject({
      status: "playing",
      positionMs: 60_000,
    });

    sent = [];
    for (let t = 60_250; t <= 61_000; t += 250) tick(t);
    expect(sent).toHaveLength(0);
  });

  it("resyncs paused drift sooner than playing drift", () => {
    mount();
    act(() => usePlayerStore.getState().setStatus("paused"));
    act(() => usePlayerStore.getState().setPosition(30_000));
    sent = [];

    act(() => usePlayerStore.getState().setPosition(30_100));
    expect(sent).toHaveLength(0);

    act(() => usePlayerStore.getState().setPosition(30_400));
    expect(sent).toHaveLength(1);
    expect(sent[0]).toMatchObject({ status: "paused", positionMs: 30_400 });
  });

  it("forwards MPRIS actions to the player engine with perceptual volume conversion", () => {
    mount();
    expect(actionListener).toBeTypeOf("function");

    act(() => actionListener?.({ type: "play" }));
    expect(engine.resume).toHaveBeenCalledTimes(1);

    act(() => actionListener?.({ type: "pause" }));
    expect(engine.pause).toHaveBeenCalledTimes(1);

    act(() => actionListener?.({ type: "playPause" }));
    expect(engine.togglePlayPause).toHaveBeenCalledTimes(1);

    act(() => actionListener?.({ type: "stop" }));
    expect(engine.pause).toHaveBeenCalledTimes(2);

    act(() => actionListener?.({ type: "next" }));
    expect(engine.skipNext).toHaveBeenCalledTimes(1);

    act(() => actionListener?.({ type: "previous" }));
    expect(engine.skipPrevious).toHaveBeenCalledTimes(1);

    act(() => actionListener?.({ type: "seek", positionMs: 5_000 }));
    expect(engine.seek).toHaveBeenLastCalledWith(5_000);

    act(() => actionListener?.({ type: "seek", positionMs: -10 }));
    expect(engine.seek).toHaveBeenLastCalledWith(0);

    act(() => actionListener?.({ type: "setVolume", volume: 0.5 }));
    expect(engine.setVolume).toHaveBeenLastCalledWith(0.25);

    act(() => actionListener?.({ type: "setShuffle", shuffle: true }));
    expect(engine.setShuffle).toHaveBeenLastCalledWith(true);

    act(() => actionListener?.({ type: "setRepeat", repeat: "all" }));
    expect(engine.setRepeat).toHaveBeenLastCalledWith("all");
  });

  it("ignores malformed actions", () => {
    mount();
    const before = {
      seek: engine.seek.mock.calls.length,
      volume: engine.setVolume.mock.calls.length,
      shuffle: engine.setShuffle.mock.calls.length,
      repeat: engine.setRepeat.mock.calls.length,
    };

    act(() => {
      actionListener?.({ type: "seek", positionMs: Number.NaN });
      actionListener?.({ type: "seek", positionMs: "5000" as never });
      actionListener?.({ type: "setVolume", volume: Number.NaN });
      actionListener?.({ type: "setVolume", volume: Infinity });
      actionListener?.({ type: "setShuffle", shuffle: "yes" as never });
      actionListener?.({ type: "setRepeat", repeat: "bad" as never });
      actionListener?.(null as never);
      actionListener?.({ type: "unknown" } as never);
    });

    expect(engine.seek).toHaveBeenCalledTimes(before.seek);
    expect(engine.setVolume).toHaveBeenCalledTimes(before.volume);
    expect(engine.setShuffle).toHaveBeenCalledTimes(before.shuffle);
    expect(engine.setRepeat).toHaveBeenCalledTimes(before.repeat);
  });

  it("stops sending and unsubscribes the action listener on unmount", () => {
    mount();
    act(() => root.unmount());
    expect(unsubscribe).toHaveBeenCalledTimes(1);

    sent = [];
    act(() => usePlayerStore.getState().setVolume(0.9));
    expect(sent).toHaveLength(0);

    root = createRoot(container);
  });
});
