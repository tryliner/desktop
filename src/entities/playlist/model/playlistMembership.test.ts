import { beforeEach, describe, expect, it, vi } from "vitest";
const readUserPlaylist = vi.fn();

vi.mock("@/shared/api", () => ({
  api: {
    readUserPlaylist: (...args: unknown[]) => readUserPlaylist(...args),
  },
}));

vi.mock("../api/playlistQueries", () => ({
  usePlaylistsList: () => ({
    data: { playlists: [{ id: "pl1" }, { id: "pl2" }], total: 2 },
  }),
}));

import {
  ensurePlaylistMemberships,
  refreshPlaylistMembership,
  removeTrackFromPlaylistMembership,
  resetPlaylistMembership,
} from "./playlistMembership";
import {
  getPlaylistMembershipItemId,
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

describe("playlist membership", () => {
  beforeEach(() => {
    resetPlaylistMembership();
    readUserPlaylist.mockReset();
  });
  it("loads playlist items once and dedupes concurrent requests", async () => {
    readUserPlaylist.mockImplementation(async (playlistId: string) =>
      page(
        playlistId === "pl1"
          ? [{ id: "item-1", track: { id: "t1" } }]
          : [{ id: "item-2", track: { id: "t2" } }],
      ),
    );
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
    readUserPlaylist.mockResolvedValueOnce(
      page([{ id: "item-1", track: { id: "t1" } }]),
    );
    ensurePlaylistMemberships(["pl1"]);
    await flush();
    expect(isTrackInPlaylist("pl1", "t1")).toBe(true);
    removeTrackFromPlaylistMembership("pl1", "t1");
    expect(isTrackInPlaylist("pl1", "t1")).toBe(false);
    readUserPlaylist.mockResolvedValueOnce(
      page([
        { id: "item-1", track: { id: "t1" } },
        { id: "item-3", track: { id: "t3" } },
      ]),
    );
    await refreshPlaylistMembership("pl1");
    expect(isTrackInPlaylist("pl1", "t1")).toBe(true);
    expect(getPlaylistMembershipItemId("pl1", "t3")).toBe("item-3");
  });
  it("ignores an older read that finishes after a refresh", async () => {
    let resolveInitial: (value: unknown) => void = () => {};
    let resolveRefresh: (value: unknown) => void = () => {};
    readUserPlaylist
      .mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            resolveInitial = resolve;
          }),
      )
      .mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            resolveRefresh = resolve;
          }),
      );
    ensurePlaylistMemberships(["pl1"]);
    await flush();
    const refreshing = refreshPlaylistMembership("pl1");
    await flush();
    resolveRefresh(page([{ id: "item-2", track: { id: "t2" } }]));
    await refreshing;
    expect(isTrackInPlaylist("pl1", "t2")).toBe(true);
    resolveInitial(page([]));
    await flush();
    expect(isTrackInPlaylist("pl1", "t2")).toBe(true);
  });
  it("resets membership and ignores stale reads on account changes", async () => {
    let resolveOld: (value: unknown) => void = () => {};
    readUserPlaylist.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveOld = resolve;
        }),
    );
    ensurePlaylistMemberships(["pl1"]);
    await flush();
    window.dispatchEvent(new Event("auth:changed"));
    resolveOld(page([{ id: "item-1", track: { id: "t1" } }]));
    await flush();
    expect(isTrackInPlaylist("pl1", "t1")).toBe(false);
    readUserPlaylist.mockResolvedValueOnce(page([]));
    ensurePlaylistMemberships(["pl1"]);
    await flush();
    expect(readUserPlaylist).toHaveBeenCalledTimes(2);
  });
  it("retries a failed playlist read on a later ensure", async () => {
    readUserPlaylist.mockRejectedValueOnce(new Error("offline"));
    ensurePlaylistMemberships(["pl1"]);
    await flush();
    expect(readUserPlaylist).toHaveBeenCalledTimes(1);
    readUserPlaylist.mockResolvedValueOnce(
      page([{ id: "item-1", track: { id: "t1" } }]),
    );
    ensurePlaylistMemberships(["pl1"]);
    await flush();
    expect(readUserPlaylist).toHaveBeenCalledTimes(2);
    expect(isTrackInPlaylist("pl1", "t1")).toBe(true);
  });
});
