import { beforeEach, describe, expect, it, vi } from "vitest";

const session = vi.hoisted(() => ({ userId: "u1" }));

vi.mock("@/shared/api/auth-session", () => ({
  getAuthSession: () => ({ accessToken: "t", user: { id: session.userId } }),
  subscribeAuthSession: () => () => undefined,
}));

vi.mock("@/shared/api", () => ({
  api: { listLikedTracks: vi.fn() },
  toClientTrack: (track: unknown) => track,
  toContractTrack: (track: unknown) => track,
}));

const KEY = "library:likes:u1";
const saved = { tracks: [{ id: "track-1", title: "Song 1" }], total: 1 };

async function start() {
  vi.resetModules();
  const cache = await import("@/shared/cache/screenCache");
  const likes = await import("./useLikedTracks");
  const { api } = await import("@/shared/api");
  return { cache, likes, list: vi.mocked(api.listLikedTracks) };
}

describe("liked tracks without internet", () => {
  beforeEach(() => {
    session.userId = "u1";
  });

  it("shows the likes of the last session, not as the server's answer", async () => {
    const { cache, likes, list } = await start();
    cache.writeScreenCache(KEY, saved);
    list.mockRejectedValue(new Error("offline"));
    await likes.loadLikedTracks();
    const { tracks, fromServer } = likes.likedTracksSnapshot();
    expect(tracks.map((track) => track.id)).toEqual(["track-1"]);
    expect(fromServer).toBe(false);
    expect(likes.isTrackLikedNow("track-1")).toBe(true);
  });

  it("shows likes the device storage delivers after the failed load", async () => {
    const { cache, likes, list } = await start();
    list.mockRejectedValue(new Error("offline"));
    await likes.loadLikedTracks();
    expect(likes.likedTracksSnapshot().tracks).toEqual([]);
    cache.writeScreenCache(KEY, saved);
    expect(likes.likedTracksSnapshot().tracks).toHaveLength(1);
  });

  it("keeps the server's list on the device and prefers it", async () => {
    const { cache, likes, list } = await start();
    cache.writeScreenCache(KEY, saved);
    list.mockResolvedValue({
      items: [{ track: { id: "track-9", title: "Song 9" }, likedAt: "" }],
      nextCursor: null,
    } as never);
    await likes.loadLikedTracks();
    const { tracks, fromServer } = likes.likedTracksSnapshot();
    expect(tracks.map((track) => track.id)).toEqual(["track-9"]);
    expect(fromServer).toBe(true);
    expect(cache.readScreenCache(KEY)?.data).toMatchObject({
      tracks: [{ id: "track-9" }],
      total: 1,
    });
  });

  it("does not show the likes of another account", async () => {
    const { cache, likes, list } = await start();
    cache.writeScreenCache(KEY, saved);
    session.userId = "u2";
    list.mockRejectedValue(new Error("offline"));
    await likes.loadLikedTracks();
    expect(likes.likedTracksSnapshot().tracks).toEqual([]);
  });
});
