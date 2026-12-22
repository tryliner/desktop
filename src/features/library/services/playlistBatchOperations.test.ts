import { beforeEach, describe, expect, it, vi } from "vitest";
import type { AddItemsResult, UserPlaylist } from "@/shared/contracts";
import type { Track } from "@/shared/types";
import { api, ApiError } from "@/shared/api";
import {
  addTracksToPlaylistBatch,
  analyzePlaylistDuplicates,
  computeMultiTrackReorder,
  removeTracksFromPlaylistBatch,
  reorderTracksInPlaylistBatch,
} from "./playlistBatchOperations";

vi.mock("@/shared/api", async () => {
  class MockApiError extends Error {
    constructor(
      public readonly status: number,
      message: string,
    ) {
      super(message);
    }
  }
  return {
    ApiError: MockApiError,
    api: {
      addPlaylistTrack: vi.fn(),
      addPlaylistTracks: vi.fn(),
      removePlaylistItem: vi.fn(),
      movePlaylistItem: vi.fn(),
      readUserPlaylist: vi.fn(),
    },
  };
});

const track = (id: string, itemId?: string): Track => ({
  id,
  ...(itemId ? { playlistItemId: itemId } : {}),
  title: `Track ${id}`,
  artists: "Artist",
  coverUrl: "",
  durationMs: 180000,
  playCount: 0,
});

const stubPlaylist = (id: string, revision: number): UserPlaylist => ({
  id,
  ownerId: "user-1",
  title: "Playlist",
  description: null,
  trackCount: 0,
  durationMs: 0,
  coverUrl: null,
  coverUrls: [],
  isPublic: false,
  revision,
  author: null,
  sourcePlaylistId: null,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
});

const addResult = (
  playlistId: string,
  added: number,
  duplicates = 0,
): AddItemsResult => ({
  added,
  duplicates,
  rejected: 0,
  overLimit: 0,
  playlist: stubPlaylist(playlistId, 2),
});

describe("playlistBatchOperations", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("analyzes duplicates while preserving incoming track order", () => {
    const incoming = [
      track("a"),
      track("b"),
      track("c"),
      track("a"),
      track("d"),
    ];
    const existing = [track("b", "i-b"), track("d", "i-d")];

    const result = analyzePlaylistDuplicates(incoming, existing);
    expect(result.unique.map((t) => t.id)).toEqual(["a", "c"]);
    expect(result.duplicates.map((t) => t.id)).toEqual(["b", "a", "d"]);
  });

  it("adds online tracks in exact order, skips duplicates, and never sends local ids to server", async () => {
    const existing = [track("o1", "srv-1")];
    const incoming = [
      track("o1"),
      track("o2"),
      track("o3"),
      track("local:aaaaaaaaaaaaaaaaaaaa"),
    ];

    vi.mocked(api.addPlaylistTracks).mockResolvedValue(
      addResult("pl-batch", 2),
    );

    const progressEvents: number[] = [];
    const res = await addTracksToPlaylistBatch({
      playlistId: "pl-batch",
      tracks: incoming,
      existingTracks: existing,
      duplicateStrategy: "skip",
      onProgress: (p) => progressEvents.push(p.completed),
    });

    expect(res).toMatchObject({
      total: 3,
      added: 2,
      skippedDuplicates: 1,
      failed: 1,
    });
    expect(res.failedTracks.map((t) => t.id)).toEqual([
      "local:aaaaaaaaaaaaaaaaaaaa",
    ]);
    expect(api.addPlaylistTracks).toHaveBeenCalledTimes(1);
    expect(api.addPlaylistTracks).toHaveBeenCalledWith("pl-batch", [
      "o2",
      "o3",
    ]);
    expect(progressEvents[progressEvents.length - 1]).toBe(3);
  });

  it("falls back to single-track insertion and isolates partial failures on add and remove", async () => {
    const incoming = [
      track("ok1"),
      track("fail1"),
      track("dup1"),
      track("ok2"),
    ];
    vi.mocked(api.addPlaylistTracks).mockRejectedValue(
      new ApiError(404, "not found"),
    );
    vi.mocked(api.addPlaylistTrack).mockImplementation(async (_pid, tid) => {
      if (tid === "fail1") throw new Error("network blip");
      if (tid === "dup1") throw new ApiError(409, "duplicate");
      return addResult("pl-partial", 1);
    });

    const addRes = await addTracksToPlaylistBatch({
      playlistId: "pl-partial",
      tracks: incoming,
    });
    expect(addRes.added).toBe(2);
    expect(addRes.skippedDuplicates).toBe(1);
    expect(addRes.failed).toBe(1);
    expect(addRes.failedTracks.map((t) => t.id)).toEqual(["fail1"]);

    vi.mocked(api.removePlaylistItem).mockImplementation(
      async (_pid, itemId) => {
        if (itemId === "srv-fail") throw new Error("server error");
      },
    );

    const rmRes = await removeTracksFromPlaylistBatch({
      playlistId: "pl-partial",
      tracks: [
        track("ok1", "srv-ok1"),
        track("fail", "srv-fail"),
        track("missing-item-id"),
      ],
    });
    expect(rmRes.removed).toBe(1);
    expect(rmRes.failed).toBe(2);
    expect(rmRes.failedTracks.map((t) => t.id)).toEqual([
      "fail",
      "missing-item-id",
    ]);
  });

  it("computes multi-track block reorder and applies minimal LIS moves with updated revisions", async () => {
    const t0 = track("o1", "srv-1");
    const t1 = track("o2", "srv-2");
    const t2 = track("o3", "srv-3");
    const t3 = track("o4", "srv-4");

    const reordered = computeMultiTrackReorder([t0, t1, t2, t3], [1, 3], 0);
    expect(reordered.map((t) => t.id)).toEqual(["o2", "o4", "o1", "o3"]);

    const movedToBottom = computeMultiTrackReorder([t0, t1, t2, t3], [0, 2], 4);
    expect(movedToBottom.map((t) => t.id)).toEqual(["o2", "o4", "o1", "o3"]);

    let rev = 5;
    vi.mocked(api.movePlaylistItem).mockImplementation(async () => {
      rev += 1;
      return stubPlaylist("pl-r", rev);
    });

    const res = await reorderTracksInPlaylistBatch({
      playlistId: "pl-r",
      currentTracks: [t0, t1, t2, t3],
      nextTracks: reordered,
      revision: 5,
    });

    expect(res.failedCount).toBe(0);
    expect(res.movedCount).toBe(2);
    expect(res.revision).toBe(7);
    expect(api.movePlaylistItem).toHaveBeenNthCalledWith(
      1,
      "pl-r",
      "srv-4",
      "srv-1",
      5,
    );
    expect(api.movePlaylistItem).toHaveBeenNthCalledWith(
      2,
      "pl-r",
      "srv-2",
      "srv-4",
      6,
    );
  });
});
