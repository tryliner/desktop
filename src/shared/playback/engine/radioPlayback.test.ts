import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { playerEngine } from "@/shared/playback/engine/playerEngine";
import { DesktopPlayer } from "@/shared/playback/link/desktopPlayer";
import { toItem } from "@/shared/playback/link/items";
import { usePlayerStore } from "@/shared/playback/store/playerStore";
import { api } from "@/shared/api";
import type { Track } from "@/shared/types";

const mk = (id: string): Track => ({
  id,
  title: `Track ${id}`,
  artists: `Artist ${id}`,
  durationMs: 180000,
  coverUrl: "",
  playCount: 0,
});

const radioItems = (ids: string[]) => ({
  source: "liner" as const,
  items: ids.map((id) => ({
    id,
    title: `Track ${id}`,
    artists: [{ id: null, name: `Artist ${id}` }],
    durationMs: 180000,
  })),
});

describe("radio playback", () => {
  let getRadio: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    vi.useFakeTimers();
    usePlayerStore.setState({
      status: "idle",
      queue: [],
      currentIndex: -1,
      currentTrack: null,
      positionMs: 0,
      durationMs: 0,
      repeat: "off",
      shuffle: false,
      error: null,
      autoplaySimilar: false,
      playbackContext: null,
    });
    getRadio = vi.spyOn(api, "getRadio");
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("turns repeat-all off when a station starts", async () => {
    getRadio.mockResolvedValue(radioItems(["b", "c"]));
    playerEngine.setRepeat("all");
    await playerEngine.startRadioStation(mk("a"));
    expect(usePlayerStore.getState().repeat).toBe("off");
  });

  it("keeps the current track playing when its station starts", async () => {
    getRadio.mockResolvedValue(radioItems(["x", "y"]));
    const tracks = [mk("a"), mk("b")];
    await playerEngine.playTrack(tracks[1]!, tracks, "playlist:p");
    usePlayerStore.setState({ status: "playing", positionMs: 42_000 });
    await playerEngine.startRadioStation(mk("b"));
    const state = usePlayerStore.getState();
    expect(state.queue.map((t) => t.id)).toEqual(["b", "x", "y"]);
    expect(state).toMatchObject({
      currentIndex: 0,
      positionMs: 42_000,
      status: "playing",
      playbackContext: "radio:b",
    });
  });

  it("fills a station another device started here", async () => {
    getRadio.mockResolvedValue(radioItems(["x", "y"]));
    const tracks = [mk("a"), mk("b")];
    await playerEngine.playTrack(tracks[0]!, tracks, "playlist:p");
    usePlayerStore.setState({ status: "playing", positionMs: 42_000 });
    new DesktopPlayer().perform({
      type: "load",
      queue: [toItem(mk("a"), 0)],
      state: {
        index: 0,
        positionMs: 42_000,
        playing: true,
        rate: 1,
        shuffle: false,
        repeat: "off",
        endless: { kind: "station", id: "a" },
        missing: [],
      },
    });
    await vi.advanceTimersByTimeAsync(500);
    const state = usePlayerStore.getState();
    expect(state.queue.map((t) => t.id)).toEqual(["a", "x", "y"]);
    expect(state.positionMs).toBe(42_000);
  });

  it("refills when one track is left, even with autoplay-similar off", async () => {
    getRadio.mockResolvedValueOnce(radioItems(["b", "c"])); // station start
    await playerEngine.startRadioStation(mk("a"));
    expect(usePlayerStore.getState().queue.map((t) => t.id)).toEqual([
      "a",
      "b",
      "c",
    ]);

    getRadio.mockResolvedValueOnce(radioItems(["d", "e"]));
    await playerEngine.skipNext(); // on "b": one left after it -> refill
    await vi.advanceTimersByTimeAsync(500);
    expect(usePlayerStore.getState().queue.map((t) => t.id)).toEqual([
      "a",
      "b",
      "c",
      "d",
      "e",
    ]);
  });

  it("never wraps to the first track; at the end it fetches more and keeps going", async () => {
    getRadio.mockResolvedValueOnce(radioItems([])); // station start returns nothing
    await playerEngine.startRadioStation(mk("a"));
    usePlayerStore.getState().setRepeat("all"); // even if repeat-all sneaks in

    getRadio.mockResolvedValueOnce(radioItems(["x"]));
    await playerEngine.skipNext(true);
    const state = usePlayerStore.getState();
    expect(state.currentTrack?.id).toBe("x");
    expect(state.currentIndex).toBe(1);
  });

  it("removing the last upcoming track fetches similar tracks when autoplay-similar is on", async () => {
    usePlayerStore.setState({ autoplaySimilar: true });
    const tracks = [mk("1"), mk("2")];
    await playerEngine.playTrack(tracks[0], tracks, "playlist:p");
    await vi.advanceTimersByTimeAsync(500);
    expect(getRadio).not.toHaveBeenCalled();

    getRadio.mockResolvedValueOnce(radioItems(["s1", "s2"]));
    playerEngine.removeFromQueue(1);
    await vi.advanceTimersByTimeAsync(500);
    expect(getRadio).toHaveBeenCalledTimes(1);
    expect(usePlayerStore.getState().queue.map((t) => t.id)).toEqual([
      "1",
      "s1",
      "s2",
    ]);
  });

  it("repeat-all loops a playlist instead of adding similar tracks", async () => {
    usePlayerStore.setState({ autoplaySimilar: true });
    getRadio.mockResolvedValue(radioItems(["s1", "s2"]));
    const tracks = [mk("1"), mk("2")];
    await playerEngine.playTrack(tracks[0], tracks, "playlist:p");
    playerEngine.setRepeat("all");
    await playerEngine.skipNext();
    await vi.advanceTimersByTimeAsync(500);
    expect(getRadio).not.toHaveBeenCalled();
    await playerEngine.skipNext(true);
    const state = usePlayerStore.getState();
    expect(state.currentTrack?.id).toBe("1");
    expect(state.queue.map((t) => t.id)).toEqual(["1", "2"]);
  });

  it("plain playlists still loop with repeat-all", async () => {
    const tracks = [mk("1"), mk("2")];
    await playerEngine.playTrack(tracks[0], tracks, "playlist:p");
    playerEngine.setRepeat("all");
    await playerEngine.skipNext();
    await playerEngine.skipNext();
    expect(usePlayerStore.getState().currentTrack?.id).toBe("1");
  });
  it("repeat-all keeps looping the playlist instead of appending similar tracks", async () => {
    usePlayerStore.setState({ autoplaySimilar: true });
    getRadio.mockResolvedValue(radioItems(["s1", "s2"]));
    const tracks = [mk("1"), mk("2")];
    await playerEngine.playTrack(tracks[0], tracks, "playlist:p");
    playerEngine.setRepeat("all");
    await playerEngine.skipNext();
    await vi.advanceTimersByTimeAsync(500);
    expect(getRadio).not.toHaveBeenCalled();
    expect(usePlayerStore.getState().queue.map((t) => t.id)).toEqual([
      "1",
      "2",
    ]);

    await playerEngine.skipNext(true);
    expect(usePlayerStore.getState().currentTrack?.id).toBe("1");
  });

  it("drops similar tracks that arrive after repeat was turned on", async () => {
    usePlayerStore.setState({ autoplaySimilar: true });
    let resolve!: (v: unknown) => void;
    getRadio.mockReturnValueOnce(new Promise((r) => (resolve = r)));
    const tracks = [mk("1"), mk("2")];
    await playerEngine.playTrack(tracks[1], tracks, "playlist:p");
    await vi.advanceTimersByTimeAsync(500);
    expect(getRadio).toHaveBeenCalledTimes(1);

    playerEngine.setRepeat("all");
    resolve(radioItems(["s1", "s2"]));
    await vi.advanceTimersByTimeAsync(0);
    expect(usePlayerStore.getState().queue.map((t) => t.id)).toEqual([
      "1",
      "2",
    ]);
  });
});
