import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Track } from "@/shared/types";

const { hasUndrawnTracks } = vi.hoisted(() => ({
  hasUndrawnTracks: vi.fn(() => false),
}));

vi.mock("@/features/player", async () => ({
  playerEngine: { hasUndrawnTracks },
  ...(await import("@/features/player/store/playerStore")),
  ...(await import("@/features/player/lib/queueTimeLeft")),
}));

import { usePlayerStore } from "@/features/player";
import { useQueueTimeLeft } from "./useQueueTimeLeft";

const MINUTE = 60_000;
const NOW = new Date(2026, 0, 1, 21, 0);

function track(id: string): Track {
  return {
    id,
    title: id,
    artists: "",
    coverUrl: "",
    durationMs: 46 * MINUTE,
    playCount: 0,
  };
}

function clock(hours: number, minutes: number): string {
  return new Date(2026, 0, 1, hours, minutes).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });
}

function Probe() {
  return <>{useQueueTimeLeft()}</>;
}

describe("useQueueTimeLeft", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    vi.useFakeTimers({ now: NOW });
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    localStorage.setItem("liner_locale", "en");
    hasUndrawnTracks.mockReturnValue(false);
    usePlayerStore.setState({
      queue: [track("a"), track("b")],
      currentIndex: 0,
      currentTrack: track("a"),
      positionMs: 0,
      durationMs: 46 * MINUTE,
      status: "playing",
      repeat: "off",
      playbackContext: null,
    });
    container = document.createElement("div");
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    usePlayerStore.getState().resetPlayback();
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it("shows the time left and when the queue ends", () => {
    act(() => root.render(<Probe />));
    expect(container.textContent).toBe(
      `1 hr 32 min left · ends at ${clock(22, 32)}`,
    );
  });

  it("follows the playback position", () => {
    act(() => root.render(<Probe />));
    act(() => usePlayerStore.setState({ positionMs: 40 * MINUTE }));
    expect(container.textContent).toBe(
      `52 min left · ends at ${clock(21, 52)}`,
    );
  });

  it("hides the end time while paused", () => {
    usePlayerStore.setState({ status: "paused" });
    act(() => root.render(<Probe />));
    expect(container.textContent).toBe("1 hr 32 min left");
  });

  it("shows nothing when a shuffled playlist still has tracks to add", () => {
    hasUndrawnTracks.mockReturnValue(true);
    act(() => root.render(<Probe />));
    expect(container.textContent).toBe("");
  });
});
