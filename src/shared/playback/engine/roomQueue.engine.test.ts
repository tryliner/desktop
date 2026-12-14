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
    playerEngine.setTransportLocked(false);
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("blocks local transport, queue changes and track replacement, not volume or EQ", async () => {
    await playerEngine.playInOrder(mk("a"), upcoming, true);
    playerEngine.setTransportLocked(true);
    usePlayerStore.setState({ status: "playing", positionMs: 12_000 });
    const before = usePlayerStore.getState();
    before.dispatch({ type: "PAUSE_REQUESTED" });
    expect(usePlayerStore.getState().status).toBe("playing");
    playerEngine.togglePlayPause();
    playerEngine.seekAndPlay(40_000);
    await playerEngine.skipNext();
    await playerEngine.skipPrevious();
    await playerEngine.playTrack(mk("b"), before.queue, null, null, 1, true);
    await playerEngine.playShuffled([mk("x")]);
    await playerEngine.startRadioStation(mk("x"));
    expect(await playerEngine.startWave()).toEqual({ ok: false });
    playerEngine.playNext(mk("x"));
    playerEngine.addToQueue(mk("y"));
    playerEngine.setRepeat("one");
    playerEngine.setShuffle(false);
    expect(usePlayerStore.getState()).toBe(before);

    playerEngine.setVolume(0.35);
    playerEngine.setIsEqEnabled(true);
    expect(usePlayerStore.getState()).toMatchObject({
      volume: 0.35,
      isEqEnabled: true,
    });
  });

  it("accepts remote cue, seek and track changes while the local transport is locked", async () => {
    playerEngine.setTransportLocked(true);
    await playerEngine.playInOrder(mk("a"), upcoming, true);
    playerEngine.pause("room");
    playerEngine.seek(30_000, false, "room");
    playerEngine.resume();
    expect(usePlayerStore.getState()).toMatchObject({
      status: "paused",
      positionMs: 30_000,
    });
    await playerEngine.playInOrder(mk("b"), [], true);
    expect(usePlayerStore.getState().currentTrack?.id).toBe("b");
    playerEngine.setTransportLocked(false);
    playerEngine.pause();
    expect(usePlayerStore.getState().status).toBe("paused");
  });

  it("advances in room order on natural end despite a personal repeat setting", async () => {
    playerEngine.setRepeat("one");
    playerEngine.setTransportLocked(true);
    await playerEngine.playInOrder(mk("a"), upcoming, true);
    usePlayerStore.getState().dispatch({ type: "SKIP_NEXT", isAutoEnd: true });
    expect(usePlayerStore.getState().currentTrack?.id).toBe("b");
    expect(usePlayerStore.getState().repeat).toBe("one");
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
