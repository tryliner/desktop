import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import type { Track } from "@/shared/types";

vi.mock("@/shared/library/useIsTrackLiked", () => ({
  useIsTrackLiked: () => false,
}));
vi.mock("@/shared/library/useLikedTracks", () => ({
  useToggleTrackLike: () => vi.fn(),
}));

vi.mock("@/shared/cover/coverArt", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/shared/cover/coverArt")>()),
  useCoverSrc: (url?: string | null) => url ?? null,
}));

vi.mock("@/shared/api", () => ({
  getAuthSession: () => ({ user: { id: "u" } }),
}));

vi.mock("@/entities/session", () => ({
  useAuthStore: (selector: (s: { status: string }) => unknown) =>
    selector({ status: "authenticated" }),
}));

vi.mock("@/shared/ui/Toast", () => ({ showToast: vi.fn() }));

vi.mock("@/shared/playback/engine/playerEngine", async () => {
  const { usePlayerStore } =
    await import("@/shared/playback/store/playerStore");
  return {
    playerEngine: {
      subscribe: (listener: () => void) => usePlayerStore.subscribe(listener),
      getSnapshot: () => usePlayerStore.getState(),
      togglePlayPause: vi.fn(),
      resume: vi.fn(),
      pause: vi.fn(),
      skipNext: vi.fn(),
      skipPrevious: vi.fn(),
      seek: vi.fn(),
      setVolume: vi.fn(),
    },
  };
});

import { usePlayerStore } from "@/shared/playback/store/playerStore";
import {
  DEFAULT_ACCENT,
  useAccentStore,
} from "@/shared/preferences/accentStore";
import { useOverlaySync } from "./useOverlaySync";

const TICK_MS = 250;

function track(id: string): Track {
  return {
    id,
    title: `Title ${id}`,
    artists: "Artist",
    coverUrl: `https://cdn/${id}.jpg`,
    durationMs: 200_000,
    playCount: 0,
  };
}

function Probe() {
  useOverlaySync();
  return null;
}

describe("useOverlaySync ipc volume", () => {
  let container: HTMLDivElement;
  let root: Root;
  let sent: Array<Record<string, unknown>>;

  function mount() {
    window.linerElectron = {
      platform: "win32",
      overlayUpdateState: (state: Record<string, unknown>) => {
        sent.push(state);
      },
      onOverlayAction: () => () => {},
      setOverlayAuthenticated: () => {},
      updateOverlaySettings: () => {},
      closeOverlay: () => {},
    } as never;
    act(() => {
      root.render(<Probe />);
    });
  }

  function tick(positionMs: number | null) {
    act(() => {
      if (positionMs !== null)
        usePlayerStore.getState().setPosition(positionMs);
      vi.advanceTimersByTime(TICK_MS);
    });
  }

  beforeEach(() => {
    vi.useFakeTimers();
    sent = [];
    usePlayerStore.setState({
      status: "playing",
      currentTrack: track("a"),
      queue: [track("a")],
      currentIndex: 0,
      positionMs: 0,
      durationMs: 200_000,
      playbackRate: 1,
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

  it("sends position only on seek, status or track change", () => {
    mount();
    sent = [];
    for (let t = 0; t < 10_000; t += TICK_MS) tick(t);
    const playing = sent.length;

    act(() => usePlayerStore.getState().setStatus("paused"));
    sent = [];
    for (let t = 0; t < 10_000; t += TICK_MS) tick(null);
    const paused = sent.length;
    process.stdout.write(
      `[perf] overlay sync 10s playing: ${playing} messages; paused: ${paused} messages\n`,
    );

    expect(playing).toBe(0);
    expect(paused).toBe(0);
  });

  it("resyncs the overlay on seek, pause and track change with a fresh position", () => {
    mount();
    expect(sent.at(-1)).toMatchObject({ status: "playing", positionMs: 0 });
    for (let t = 0; t < 2_000; t += TICK_MS) tick(t);
    sent = [];

    tick(60_000);
    expect(sent).toHaveLength(1);
    expect(sent[0]).toMatchObject({ positionMs: 60_000, status: "playing" });
    expect(typeof sent[0].positionAt).toBe("number");

    act(() => {
      usePlayerStore.getState().setPosition(60_400);
      usePlayerStore.getState().setStatus("paused");
    });
    expect(sent).toHaveLength(2);
    expect(sent[1]).toMatchObject({ positionMs: 60_400, status: "paused" });

    act(() => usePlayerStore.getState().setPosition(30_000));
    expect(sent).toHaveLength(3);
    expect(sent[2]).toMatchObject({ positionMs: 30_000, status: "paused" });

    act(() => usePlayerStore.getState().setCurrentTrack(track("b"), 1));
    expect(sent.at(-1)).toMatchObject({ positionMs: 0, track: { id: "b" } });
  });

  it("sends a newly picked accent to the overlay", () => {
    mount();
    expect(sent.at(-1)).toMatchObject({ accent: "#ffffff" });
    sent = [];
    act(() => useAccentStore.getState().setAccent("#FF4545"));
    expect(sent).toHaveLength(1);
    expect(sent[0]).toMatchObject({ accent: "#FF4545" });
    act(() => useAccentStore.getState().setAccent(DEFAULT_ACCENT));
  });

  it("leaves the clock alone when only the volume changes", () => {
    mount();
    const start = sent.at(-1)!;
    for (let t = 0; t <= 2_000; t += TICK_MS) tick(t);
    act(() => void vi.advanceTimersByTime(200));
    sent = [];
    act(() => usePlayerStore.getState().setVolume(0.31));
    act(() => usePlayerStore.getState().setVolume(0.32));
    expect(sent).toHaveLength(2);
    for (const state of sent)
      expect(state).toMatchObject({
        positionMs: start.positionMs,
        positionAt: start.positionAt,
      });
  });

  it("treats a speed change as a resync point", () => {
    mount();
    sent = [];
    for (let t = 0; t < 2_000; t += TICK_MS) tick(t);
    act(() => usePlayerStore.getState().setPlaybackRate(1.5));
    expect(sent).toHaveLength(1);
    expect(sent[0]).toMatchObject({ playbackRate: 1.5 });
    sent = [];
    for (let t = 2_000; t < 8_000; t += TICK_MS * 1.5) tick(Math.round(t));
    expect(sent).toHaveLength(0);
  });
});
