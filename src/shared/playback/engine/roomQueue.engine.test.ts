import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { api } from "@/shared/api";
import { playerEngine } from "@/shared/playback/engine/playerEngine";
import { usePlayerStore } from "@/shared/playback/store/playerStore";
import type { Track } from "@/shared/types";

const mk = (id: string): Track => ({
  id,
  title: `Track ${id}`,
  artists: `Artist ${id}`,
  durationMs: 180000,
  coverUrl: "",
  playCount: 0,
});

const ids = () => usePlayerStore.getState().queue.map((track) => track.id);
const upcoming = ["b", "c", "d", "e", "f", "g"].map(mk);

describe("a queue that follows a room", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    usePlayerStore.setState({
      status: "idle",
      queue: [],
      currentIndex: -1,
      currentTrack: null,
      repeat: "off",
      shuffle: true,
      autoplaySimilar: true,
      playbackContext: null,
      queueLocked: false,
    });
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("keeps the host's order with shuffle on", async () => {
    await playerEngine.playInOrder(mk("a"), upcoming, true);

    expect(ids()).toEqual(["a", "b", "c", "d", "e", "f", "g"]);
  });

  it("keeps what already played when the room moves on", async () => {
    await playerEngine.playInOrder(mk("a"), upcoming.slice(0, 2), true);
    await playerEngine.playInOrder(mk("b"), upcoming.slice(1, 3), true);

    expect(ids()).toEqual(["a", "b", "c", "d"]);
    expect(usePlayerStore.getState().currentIndex).toBe(1);
  });

  it("never adds similar tracks of its own", async () => {
    const getRadio = vi.spyOn(api, "getRadio");

    await playerEngine.playInOrder(mk("a"), [], true);
    await vi.advanceTimersByTimeAsync(1000);

    expect(getRadio).not.toHaveBeenCalled();
    expect(ids()).toEqual(["a"]);
  });

  it("ignores local shuffle, drag, remove and clear", async () => {
    await playerEngine.playInOrder(mk("a"), upcoming, true);

    playerEngine.setShuffle(false);
    playerEngine.setShuffle(true);
    playerEngine.reorderQueue(1, 3);
    playerEngine.removeFromQueue(2);
    playerEngine.clearQueue();

    expect(ids()).toEqual(["a", "b", "c", "d", "e", "f", "g"]);
  });

  it("is free again once the listener plays something else", async () => {
    await playerEngine.playInOrder(mk("a"), upcoming, true);
    await playerEngine.playTrack(mk("x"), [mk("x"), mk("y")], null);

    expect(usePlayerStore.getState().queueLocked).toBe(false);
  });
});
