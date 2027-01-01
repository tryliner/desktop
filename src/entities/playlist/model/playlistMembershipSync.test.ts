import { beforeEach, describe, expect, it, vi } from "vitest";
import { queryCache } from "@/shared/cache/queryCache";

const readUserPlaylist = vi.fn();

vi.mock("@/shared/api", () => ({
  api: {
    readUserPlaylist: (...args: unknown[]) => readUserPlaylist(...args),
  },
}));

vi.mock("../api/playlistQueries", () => ({
  usePlaylistsList: () => ({
    data: { playlists: [{ id: "pl1" }], total: 1 },
  }),
}));

import {
  ensurePlaylistMemberships,
  refreshPlaylistMembership,
  removeTrackFromPlaylistMembership,
  resetPlaylistMembership,
} from "./playlistMembership";
import {
  isPlaylistMembershipReady,
  isTrackInPlaylist,
} from "./playlistMembershipState";

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

const page = (
  items: { id: string; track: { id: string } }[],
): {
  notModified: false;
  items: { id: string; track: { id: string } }[];
  nextCursor: null;
} => ({ notModified: false, items, nextCursor: null });

describe("playlist membership races", () => {
  beforeEach(() => {
    resetPlaylistMembership();
    readUserPlaylist.mockReset();
    queryCache.clear();
  });

  it("ignores cached details while a refresh is pending", async () => {
    queryCache.set("playlist:detail:pl1", {
      id: "pl1",
      tracks: [{ id: "t1", playlistItemId: "item-1" }],
    });
    let resolveRefresh: (value: unknown) => void = () => {};
    readUserPlaylist.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveRefresh = resolve;
        }),
    );
    const refreshing = refreshPlaylistMembership("pl1");
    await flush();
    ensurePlaylistMemberships(["pl1"]);
    await flush();
    expect(readUserPlaylist).toHaveBeenCalledTimes(1);

    resolveRefresh(
      page([
        { id: "item-1", track: { id: "t1" } },
        { id: "item-2", track: { id: "t2" } },
      ]),
    );
    await refreshing;
    expect(isTrackInPlaylist("pl1", "t2")).toBe(true);
  });

  it("revalidates when a local removal invalidates a pending refresh", async () => {
    readUserPlaylist.mockResolvedValueOnce(
      page([{ id: "item-a", track: { id: "tA" } }]),
    );
    ensurePlaylistMemberships(["pl1"]);
    await flush();

    let resolveFirstRefresh: (value: unknown) => void = () => {};
    let resolveSecondRefresh: (value: unknown) => void = () => {};
    readUserPlaylist
      .mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            resolveFirstRefresh = resolve;
          }),
      )
      .mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            resolveSecondRefresh = resolve;
          }),
      );
    const firstRefresh = refreshPlaylistMembership("pl1");
    await flush();
    removeTrackFromPlaylistMembership("pl1", "tA");
    await flush();
    expect(readUserPlaylist).toHaveBeenCalledTimes(3);

    resolveSecondRefresh(page([{ id: "item-b", track: { id: "tB" } }]));
    await flush();
    resolveFirstRefresh(page([{ id: "item-a", track: { id: "tA" } }]));
    await firstRefresh;
    expect(isTrackInPlaylist("pl1", "tB")).toBe(true);
    expect(isTrackInPlaylist("pl1", "tA")).toBe(false);
  });

  it("schedules a bounded retry after a failed read", async () => {
    vi.useFakeTimers();
    try {
      readUserPlaylist
        .mockRejectedValueOnce(new Error("offline"))
        .mockResolvedValueOnce(page([{ id: "item-1", track: { id: "t1" } }]));
      ensurePlaylistMemberships(["pl1"]);
      await vi.advanceTimersByTimeAsync(0);
      expect(readUserPlaylist).toHaveBeenCalledTimes(1);
      expect(isPlaylistMembershipReady("pl1")).toBe(false);
      await vi.advanceTimersByTimeAsync(1_000);
      expect(readUserPlaylist).toHaveBeenCalledTimes(2);
      expect(isPlaylistMembershipReady("pl1")).toBe(true);
      expect(isTrackInPlaylist("pl1", "t1")).toBe(true);
    } finally {
      vi.useRealTimers();
    }
  });

  it("marks membership ready only after a successful load", async () => {
    readUserPlaylist.mockResolvedValueOnce(page([]));
    expect(isPlaylistMembershipReady("pl1")).toBe(false);
    ensurePlaylistMemberships(["pl1"]);
    await flush();
    expect(isPlaylistMembershipReady("pl1")).toBe(true);
  });
});
