import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { api } from "@/shared/api";
import type { Track } from "@/shared/types";
import { useHiddenStore } from "../store/hiddenStore";
import { playerEngine, usePlayerStore } from "./playerEngine";
import {
  interleaveSmartTracks,
  mergeRecommendationBatches,
  nextShuffleMode,
  pickSmartShuffleSeeds,
  stripUpcomingSmartTracks,
} from "./smartShuffle";

const mkTrack = (id: string, extra?: Partial<Track>): Track => ({
  id,
  title: `Track ${id}`,
  artists: `Artist ${id}`,
  durationMs: 180_000,
  coverUrl: `https://example.com/${id}.jpg`,
  playCount: 0,
  ...extra,
});

const radioResponse = (ids: string[]) => ({
  source: "liner" as const,
  items: ids.map((id) => ({
    id,
    title: `Rec ${id}`,
    artists: [{ id: null, name: `Artist ${id}` }],
    durationMs: 190_000,
  })),
});

describe("nextShuffleMode", () => {
  it("cycles off -> shuffle -> smart -> off outside radio mode", () => {
    expect(nextShuffleMode("off", false)).toBe("shuffle");
    expect(nextShuffleMode("shuffle", false)).toBe("smart");
    expect(nextShuffleMode("smart", false)).toBe("off");
  });

  it("cycles off -> shuffle -> off in radio mode", () => {
    expect(nextShuffleMode("off", true)).toBe("shuffle");
    expect(nextShuffleMode("shuffle", true)).toBe("off");
    expect(nextShuffleMode("smart", true)).toBe("off");
  });
});

describe("interleaveSmartTracks", () => {
  it("inserts one smart track after every 3 upcoming user tracks without touching played or current tracks", () => {
    const queue = [
      mkTrack("p1"),
      mkTrack("cur"),
      mkTrack("u1"),
      mkTrack("u2"),
      mkTrack("u3"),
      mkTrack("u4"),
      mkTrack("u5"),
      mkTrack("u6"),
      mkTrack("u7"),
    ];
    const recs = [mkTrack("r1"), mkTrack("r2"), mkTrack("r3")];

    const result = interleaveSmartTracks(queue, 1, recs);

    expect(result.map((t) => t.id)).toEqual([
      "p1",
      "cur",
      "u1",
      "u2",
      "u3",
      "r1",
      "u4",
      "u5",
      "u6",
      "r2",
      "u7",
    ]);
    expect(result[5].isSmartShuffle).toBe(true);
    expect(result[9].isSmartShuffle).toBe(true);
    expect(result[2].isSmartShuffle).toBeUndefined();
    expect(recs[0].isSmartShuffle).toBeUndefined();
  });

  it("deduplicates against played, current, upcoming, and duplicate recommendations", () => {
    const queue = [
      mkTrack("p1"),
      mkTrack("cur"),
      mkTrack("u1"),
      mkTrack("u2"),
      mkTrack("u3"),
      mkTrack("u4"),
      mkTrack("u5"),
      mkTrack("u6"),
    ];
    const recs = [
      mkTrack("p1"),
      mkTrack("cur"),
      mkTrack("u5"),
      mkTrack("r1"),
      mkTrack("r1"),
      mkTrack("r2", { unavailable: true }),
      mkTrack("r3"),
    ];

    const result = interleaveSmartTracks(queue, 1, recs, 3);
    expect(result.map((t) => t.id)).toEqual([
      "p1",
      "cur",
      "u1",
      "u2",
      "u3",
      "r1",
      "u4",
      "u5",
      "u6",
      "r3",
    ]);
  });

  it("adds a single recommendation at the end for short upcoming queues", () => {
    const queue = [mkTrack("cur"), mkTrack("u1"), mkTrack("u2")];
    const result = interleaveSmartTracks(queue, 0, [
      mkTrack("r1"),
      mkTrack("r2"),
    ]);

    expect(result.map((t) => t.id)).toEqual(["cur", "u1", "u2", "r1"]);
    expect(result[3].isSmartShuffle).toBe(true);
  });

  it("does not double-insert next to already interleaved smart tracks", () => {
    const first = interleaveSmartTracks(
      [
        mkTrack("cur"),
        mkTrack("u1"),
        mkTrack("u2"),
        mkTrack("u3"),
        mkTrack("u4"),
      ],
      0,
      [mkTrack("r1")],
      3,
    );
    const extended = [...first, mkTrack("u5"), mkTrack("u6")];
    const second = interleaveSmartTracks(extended, 0, [mkTrack("r2")], 3);

    expect(second.map((t) => t.id)).toEqual([
      "cur",
      "u1",
      "u2",
      "u3",
      "r1",
      "u4",
      "u5",
      "u6",
      "r2",
    ]);
  });

  it("returns a shallow copy unchanged for invalid indices or empty recommendations", () => {
    const queue = [mkTrack("1"), mkTrack("2")];
    expect(interleaveSmartTracks(queue, -1, [mkTrack("r1")])).toEqual(queue);
    expect(interleaveSmartTracks(queue, 5, [mkTrack("r1")])).toEqual(queue);
    expect(interleaveSmartTracks(queue, 0, [])).toEqual(queue);
    expect(interleaveSmartTracks([mkTrack("1")], 0, [mkTrack("r1")])).toEqual([
      mkTrack("1"),
    ]);
  });
});

describe("stripUpcomingSmartTracks", () => {
  it("removes unreached smart tracks after currentIndex while keeping played and current tracks", () => {
    const queue = [
      mkTrack("p1", { isSmartShuffle: true }),
      mkTrack("cur", { isSmartShuffle: true }),
      mkTrack("u1"),
      mkTrack("r1", { isSmartShuffle: true }),
      mkTrack("u2"),
      mkTrack("r2", { isSmartShuffle: true }),
    ];

    const result = stripUpcomingSmartTracks(queue, 1);

    expect(result.map((t) => t.id)).toEqual(["p1", "cur", "u1", "u2"]);
  });

  it("strips all smart tracks when currentIndex is negative", () => {
    const queue = [
      mkTrack("u1"),
      mkTrack("r1", { isSmartShuffle: true }),
      mkTrack("u2"),
    ];
    expect(stripUpcomingSmartTracks(queue, -1).map((t) => t.id)).toEqual([
      "u1",
      "u2",
    ]);
  });
});

describe("pickSmartShuffleSeeds and mergeRecommendationBatches", () => {
  it("prioritizes the current track and skips local and smart shuffle tracks", () => {
    const queue = [
      mkTrack("local:1"),
      mkTrack("cur"),
      mkTrack("r1", { isSmartShuffle: true }),
      mkTrack("u1"),
      mkTrack("local:2"),
      mkTrack("u2"),
      mkTrack("u3"),
    ];

    const seeds = pickSmartShuffleSeeds(queue, 1, 3);
    expect(seeds[0].id).toBe("cur");
    expect(seeds).toHaveLength(3);
    expect(
      seeds.every((s) => !s.id.startsWith("local:") && !s.isSmartShuffle),
    ).toBe(true);
  });

  it("round-robin merges batches without duplicate ids", () => {
    const merged = mergeRecommendationBatches([
      [mkTrack("a"), mkTrack("b"), mkTrack("c")],
      [mkTrack("b"), mkTrack("d")],
    ]);
    expect(merged.map((t) => t.id)).toEqual(["a", "b", "d", "c"]);
  });
});

describe("playerEngine Smart Shuffle integration", () => {
  let getRadio: ReturnType<typeof vi.spyOn>;

  beforeEach(async () => {
    await playerEngine.stopAndClear();
    useHiddenStore.setState({ items: [] });
    usePlayerStore.setState({
      status: "idle",
      queue: [],
      currentIndex: -1,
      currentTrack: null,
      positionMs: 0,
      durationMs: 0,
      repeat: "off",
      shuffle: false,
      shuffleMode: "off",
      autoplaySimilar: false,
      playbackContext: null,
      error: null,
    });
    getRadio = vi.spyOn(api, "getRadio");
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("cycles off -> shuffle -> smart -> off, interleaving and then stripping smart tracks", async () => {
    getRadio.mockResolvedValue(radioResponse(["rec1", "rec2", "rec3"]));
    const tracks = Array.from({ length: 7 }, (_, i) => mkTrack(String(i + 1)));
    await playerEngine.playTrack(tracks[0], tracks, "album:a1", null);

    playerEngine.cycleShuffleMode();
    expect(usePlayerStore.getState().shuffleMode).toBe("shuffle");
    expect(usePlayerStore.getState().shuffle).toBe(true);
    expect(getRadio).not.toHaveBeenCalled();

    playerEngine.cycleShuffleMode();
    expect(usePlayerStore.getState().shuffleMode).toBe("smart");
    expect(usePlayerStore.getState().shuffle).toBe(true);

    await vi.waitFor(() => {
      expect(
        usePlayerStore.getState().queue.some((t) => t.isSmartShuffle),
      ).toBe(true);
    });

    const smartQueue = usePlayerStore.getState().queue;
    const smartTracks = smartQueue.filter((t) => t.isSmartShuffle);
    expect(smartTracks.map((t) => t.id)).toEqual(["rec1", "rec2"]);
    expect(smartQueue[4].id).toBe("rec1");
    expect(smartQueue[8].id).toBe("rec2");
    expect(tracks.map((t) => t.id)).toEqual([
      "1",
      "2",
      "3",
      "4",
      "5",
      "6",
      "7",
    ]);

    playerEngine.cycleShuffleMode();
    const restored = usePlayerStore.getState();
    expect(restored.shuffleMode).toBe("off");
    expect(restored.shuffle).toBe(false);
    expect(restored.queue.some((t) => t.isSmartShuffle)).toBe(false);
    expect(restored.queue.map((t) => t.id)).toEqual([
      "1",
      "2",
      "3",
      "4",
      "5",
      "6",
      "7",
    ]);
  });

  it("cycles off -> shuffle -> off in radio mode without calling getRadio for smart shuffle", async () => {
    getRadio.mockResolvedValueOnce(radioResponse(["b", "c", "d", "e"]));
    await playerEngine.startRadioStation(mkTrack("a"));
    getRadio.mockClear();

    playerEngine.cycleShuffleMode();
    expect(usePlayerStore.getState().shuffleMode).toBe("shuffle");
    expect(usePlayerStore.getState().shuffle).toBe(true);

    playerEngine.cycleShuffleMode();
    expect(usePlayerStore.getState().shuffleMode).toBe("off");
    expect(usePlayerStore.getState().shuffle).toBe(false);
    expect(getRadio).not.toHaveBeenCalled();
  });

  it("keeps playing a smart shuffle track while restoring the original playlist when shuffle turns off", async () => {
    getRadio.mockResolvedValue(radioResponse(["rec1", "rec2"]));
    const tracks = Array.from({ length: 7 }, (_, i) => mkTrack(String(i + 1)));
    await playerEngine.playTrack(tracks[0], tracks, "playlist:p1", null);

    playerEngine.setShuffleMode("smart");
    await vi.waitFor(() => {
      expect(
        usePlayerStore.getState().queue.some((t) => t.isSmartShuffle),
      ).toBe(true);
    });

    const smartIdx = usePlayerStore
      .getState()
      .queue.findIndex((t) => t.isSmartShuffle);
    expect(smartIdx).toBeGreaterThan(0);

    for (let i = 0; i < smartIdx; i++) {
      await playerEngine.skipNext();
    }
    const playingSmart = usePlayerStore.getState().currentTrack!;
    expect(playingSmart.isSmartShuffle).toBe(true);

    playerEngine.setShuffleMode("off");
    const state = usePlayerStore.getState();
    expect(state.shuffleMode).toBe("off");
    expect(state.currentTrack?.id).toBe(playingSmart.id);
    expect(
      state.queue.slice(state.currentIndex + 1).some((t) => t.isSmartShuffle),
    ).toBe(false);
    const playlistOnly = state.queue
      .filter((t) => !t.isSmartShuffle)
      .map((t) => t.id);
    expect(playlistOnly).toEqual(["1", "2", "3", "4", "5", "6", "7"]);
  });

  it("drops late recommendations if shuffle was turned off while the fetch was in flight", async () => {
    let resolveRadio!: (v: ReturnType<typeof radioResponse>) => void;
    getRadio.mockReturnValueOnce(
      new Promise((resolve) => {
        resolveRadio = resolve;
      }),
    );

    const tracks = Array.from({ length: 5 }, (_, i) => mkTrack(String(i + 1)));
    await playerEngine.playTrack(tracks[0], tracks, "album:a2", null);

    playerEngine.setShuffleMode("smart");
    playerEngine.setShuffleMode("off");

    resolveRadio(radioResponse(["late1", "late2"]));
    await Promise.resolve();
    await Promise.resolve();

    const state = usePlayerStore.getState();
    expect(state.shuffleMode).toBe("off");
    expect(state.queue.map((t) => t.id)).toEqual(["1", "2", "3", "4", "5"]);
  });

  it("filters out hidden tracks and strips smart tracks when downgrading smart -> shuffle", async () => {
    useHiddenStore.setState({
      items: [
        {
          id: "hidden-rec1",
          kind: "track",
          createdAt: "2026-11-21T12:00:00.000Z",
          track: {
            id: "rec1",
            title: "Rec rec1",
            artists: [{ id: null, name: "Artist rec1" }],
            durationMs: 190_000,
          },
        },
      ],
    });
    getRadio.mockResolvedValue(radioResponse(["rec1", "rec2"]));

    const tracks = Array.from({ length: 5 }, (_, i) => mkTrack(String(i + 1)));
    await playerEngine.playTrack(tracks[0], tracks, "album:a3", null);

    playerEngine.setShuffleMode("smart");
    await vi.waitFor(() => {
      expect(usePlayerStore.getState().queue.some((t) => t.id === "rec2")).toBe(
        true,
      );
    });
    expect(usePlayerStore.getState().queue.some((t) => t.id === "rec1")).toBe(
      false,
    );

    playerEngine.setShuffleMode("shuffle");
    const afterDowngrade = usePlayerStore.getState();
    expect(afterDowngrade.shuffleMode).toBe("shuffle");
    expect(afterDowngrade.shuffle).toBe(true);
    expect(afterDowngrade.queue.some((t) => t.isSmartShuffle)).toBe(false);
    expect(afterDowngrade.queue).toHaveLength(5);
  });

  it("keeps shuffled playback working if the recommendation request fails", async () => {
    getRadio.mockRejectedValue(new Error("network down"));
    const tracks = Array.from({ length: 5 }, (_, i) => mkTrack(String(i + 1)));
    await playerEngine.playTrack(tracks[0], tracks, "album:a4", null);

    playerEngine.setShuffleMode("smart");
    await Promise.resolve();
    await Promise.resolve();

    const state = usePlayerStore.getState();
    expect(state.shuffleMode).toBe("smart");
    expect(state.queue).toHaveLength(5);
    expect(state.currentTrack?.id).toBe("1");
  });

  it("mixes recommended tracks when starting a new queue with Smart Shuffle already active", async () => {
    getRadio.mockResolvedValue(radioResponse(["rec1", "rec2"]));
    usePlayerStore.getState().setShuffleMode("smart");

    const tracks = Array.from({ length: 5 }, (_, i) => mkTrack(String(i + 1)));
    await playerEngine.playTrack(tracks[0], tracks, "playlist:p2", null);

    await vi.waitFor(() => {
      expect(
        usePlayerStore.getState().queue.some((t) => t.isSmartShuffle),
      ).toBe(true);
    });
    expect(usePlayerStore.getState().queue[0].id).toBe("1");
  });
});
