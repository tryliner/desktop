import { beforeEach, describe, expect, it, vi } from "vitest";

const readUserPlaylist = vi.fn();

vi.mock("@/shared/api", () => ({
  api: {
    readUserPlaylist: (...args: unknown[]) => readUserPlaylist(...args),
  },
}));

vi.mock("./usePlaylists", () => ({
  usePlaylistsList: () => ({
    data: { playlists: [{ id: "pl1" }, { id: "pl2" }], total: 2 },
  }),
}));

import {
  ensurePlaylistMemberships,
  getPlaylistMembershipItemId,
  isTrackInPlaylist,
  refreshPlaylistMembership,
  removeTrackFromPlaylistMembership,
  resetPlaylistMembership,
} from "./playlistMembership";

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

describe("playlist membership", () => {
  beforeEach(() => {
    resetPlaylistMembership();
    readUserPlaylist.mockReset();
  });

  it("loads playlist items once and dedupes concurrent requests", async () => {
    readUserPlaylist.mockImplementation(async (playlistId: string) => ({
      notModified: false,
      items:
        playlistId === "pl1"
          ? [{ id: "item-1", track: { id: "t1" } }]
          : [{ id: "item-2", track: { id: "t2" } }],
      nextCursor: null,
    }));

    ensurePlaylistMemberships(["pl1", "pl2"]);
    ensurePlaylistMemberships(["pl1", "pl2"]);
    await flush();

    expect(readUserPlaylist).toHaveBeenCalledTimes(2);
    expect(isTrackInPlaylist("pl1", "t1")).toBe(true);
    expect(isTrackInPlaylist("pl2", "t2")).toBe(true);
    expect(isTrackInPlaylist("pl1", "t2")).toBe(false);
    expect(getPlaylistMembershipItemId("pl1", "t1")).toBe("item-1");
  });

  it("drops a removed track and refreshes a playlist's items", async () => {
    readUserPlaylist.mockResolvedValueOnce({
      notModified: false,
      items: [{ id: "item-1", track: { id: "t1" } }],
      nextCursor: null,
    });
    ensurePlaylistMemberships(["pl1"]);
    await flush();
    expect(isTrackInPlaylist("pl1", "t1")).toBe(true);

    removeTrackFromPlaylistMembership("pl1", "t1");
    expect(isTrackInPlaylist("pl1", "t1")).toBe(false);

    readUserPlaylist.mockResolvedValueOnce({
      notModified: false,
      items: [
        { id: "item-1", track: { id: "t1" } },
        { id: "item-3", track: { id: "t3" } },
      ],
      nextCursor: null,
    });
    await refreshPlaylistMembership("pl1");
    expect(isTrackInPlaylist("pl1", "t1")).toBe(true);
    expect(getPlaylistMembershipItemId("pl1", "t3")).toBe("item-3");
  });
});
