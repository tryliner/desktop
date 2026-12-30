import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const session = { accessToken: "token", refreshToken: "refresh" };
const refreshAuthSession = vi.fn(async () => null as unknown);
const setAuthSession = vi.fn();

vi.mock("./auth-session", () => ({
  getAuthSession: () => session,
  getSessionExpiryMs: () => Date.now() + 60_000,
  getValidAccessToken: async () => session.accessToken,
  refreshAuthSession: () => refreshAuthSession(),
  setAuthSession: (next: unknown) => setAuthSession(next),
}));
vi.mock("./baseUrl", () => ({ getApiBaseUrl: () => "https://api.test" }));
vi.mock("@/shared/ui/Toast", () => ({ showToast: () => undefined }));

import { api, ApiError } from "./api";

const track = {
  id: "dQw4w9WgXcQ",
  title: "Song",
  artists: [{ id: null, name: "Artist" }],
  durationMs: 0,
};

const playlist = {
  id: "7a1f0e7e-3b7c-4c55-9a43-1f1c4ab8e0de",
  ownerId: "7a1f0e7e-3b7c-4c55-9a43-1f1c4ab8e0df",
  title: "Mine",
  description: null,
  isPublic: false,
  revision: 2,
  trackCount: 1,
  durationMs: 0,
  coverUrls: [],
  createdAt: "2026-10-01T00:00:00.000Z",
  updatedAt: "2026-10-02T00:00:00.000Z",
};

const fetchMock = vi.fn();

function reply(status: number, body?: unknown, headers?: HeadersInit) {
  fetchMock.mockImplementationOnce(
    async () =>
      new Response(body === undefined ? null : JSON.stringify(body), {
        status,
        headers,
      }),
  );
}

function sent(call = 0): {
  url: string;
  method?: string;
  body: unknown;
  authorization?: string;
} {
  const [url, init] = fetchMock.mock.calls[call] as [string, RequestInit];
  return {
    url,
    method: init.method,
    body: typeof init.body === "string" ? JSON.parse(init.body) : undefined,
    authorization: (init.headers as Record<string, string>)?.Authorization,
  };
}

const added = (counts: {
  added: number;
  duplicates: number;
  rejected: number;
}) => ({
  ...counts,
  overLimit: 0,
  playlist: { ...playlist, revision: playlist.revision + counts.added },
});

describe("api", () => {
  const originalFetch = globalThis.fetch;
  beforeEach(() => {
    fetchMock.mockReset();
    refreshAuthSession.mockReset();
    setAuthSession.mockReset();
    refreshAuthSession.mockResolvedValue(null);
    session.accessToken = "token";
    globalThis.fetch = fetchMock as typeof fetch;
  });
  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it("likes a track by id only: the api reads its metadata itself", async () => {
    reply(204);
    await api.likeTrack(track.id);
    expect(sent()).toMatchObject({
      url: `https://api.test/v1/me/likes/${track.id}`,
      method: "PUT",
    });
    expect(sent().body).not.toHaveProperty("track");
  });

  it("answers the api's error when no provider knows the track", async () => {
    reply(404, {
      statusCode: 404,
      error: "Not Found",
      code: "TRACK_NOT_FOUND",
      message: "YouTube Music and SoundCloud have no such track.",
    });
    const error = await api.likeTrack(track.id).catch((err) => err);
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ status: 404, code: "TRACK_NOT_FOUND" });
  });

  it("adds one track by id as a list of one and answers the counts", async () => {
    reply(200, added({ added: 1, duplicates: 0, rejected: 0 }));
    const result = await api.addPlaylistTrack(playlist.id, track.id);
    expect(sent()).toMatchObject({
      url: `https://api.test/v1/playlists/${playlist.id}/items`,
      method: "POST",
      body: { trackIds: [track.id] },
    });
    expect(result).toMatchObject({ added: 1, playlist: { revision: 3 } });
  });

  it("bulk adds ids in chunks of 500 and sums the counts", async () => {
    const ids = Array.from(
      { length: 501 },
      (_, i) => `id${String(i).padStart(9, "0")}`,
    );
    reply(200, added({ added: 500, duplicates: 0, rejected: 0 }));
    reply(200, added({ added: 0, duplicates: 0, rejected: 1 }));
    const result = await api.addPlaylistTracks(playlist.id, ids);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(result).toMatchObject({ added: 500, rejected: 1 });
  });
  it("only reuses a playlist for a conditional 304 response", async () => {
    reply(304);
    await expect(
      api.readUserPlaylist(playlist.id, { etag: '"e1"' }),
    ).resolves.toEqual({ notModified: true });
    const headers = new Headers(fetchMock.mock.calls[0][1].headers);
    expect(headers.get("If-None-Match")).toBe('"e1"');

    reply(304);
    await expect(api.readUserPlaylist(playlist.id)).rejects.toBeInstanceOf(
      ApiError,
    );
  });

  it.each([
    [200, null],
    [204, undefined],
    [404, { code: "NOT_FOUND", message: "Playlist not found" }],
  ] as const)(
    "preserves status %i when no details are returned",
    async (status, body) => {
      reply(status, body);
      await expect(
        api.readUserPlaylist(playlist.id, { etag: '"e1"' }),
      ).rejects.toMatchObject({ status });
    },
  );

  it("reads a playlist page without compact and keeps the details shape", async () => {
    const details = {
      playlist,
      owner: {
        username: "me",
        displayName: null,
        avatarUrl: null,
      },
      items: [],
      nextCursor: "next",
    };
    reply(200, details);
    expect(await api.readUserPlaylist(playlist.id, { limit: 100 })).toEqual({
      notModified: false,
      etag: undefined,
      ...details,
    });
    expect(sent().url).toBe(
      `https://api.test/v1/playlists/${playlist.id}?limit=100`,
    );

    reply(200, { ...details, nextCursor: null }, { etag: '"e1"' });
    expect(await api.readUserPlaylist(playlist.id)).toMatchObject({
      etag: '"e1"',
      nextCursor: null,
    });
    expect(sent(1).url).toBe(`https://api.test/v1/playlists/${playlist.id}`);
  });

  it("refreshes and retries a playlist read answered 401 for a stale token", async () => {
    refreshAuthSession.mockImplementation(async () => {
      session.accessToken = "fresh";
      return { accessToken: "fresh" };
    });
    reply(401, {
      statusCode: 401,
      error: "Unauthorized",
      code: "UNAUTHORIZED",
      message: "Unauthorized.",
    });
    reply(200, {
      playlist,
      owner: {
        username: "me",
        displayName: null,
        avatarUrl: null,
      },
      items: [],
      nextCursor: null,
    });
    const shared = await api.readUserPlaylist(playlist.id);
    expect(shared).toMatchObject({ playlist: { id: playlist.id } });
    expect(refreshAuthSession).toHaveBeenCalledTimes(1);
    expect(sent(0).authorization).toBe("Bearer token");
    expect(sent(1)).toMatchObject({
      url: `https://api.test/v1/playlists/${playlist.id}`,
      authorization: "Bearer fresh",
    });
  });

  it("signs out when a fresh token is still answered 401 for a dead session", async () => {
    session.accessToken = "token";
    refreshAuthSession.mockImplementation(async () => {
      session.accessToken = "fresh";
      return { accessToken: "fresh" };
    });
    const dead = {
      statusCode: 401,
      error: "Unauthorized",
      code: "INVALID_TOKEN",
      message: "Invalid or expired access token",
    };
    reply(401, dead);
    reply(401, dead);
    await expect(api.readUserPlaylist(playlist.id)).rejects.toBeInstanceOf(
      ApiError,
    );
    expect(setAuthSession).toHaveBeenCalledWith(null);
  });

  it("keeps the session when a 401 is not about the session", async () => {
    session.accessToken = "token";
    refreshAuthSession.mockImplementation(async () => {
      session.accessToken = "fresh";
      return { accessToken: "fresh" };
    });
    const other = {
      statusCode: 401,
      error: "Unauthorized",
      code: "INVALID_SIGNATURE",
      message: "The request signature is not valid.",
    };
    reply(401, other);
    reply(401, other);
    await expect(api.readUserPlaylist(playlist.id)).rejects.toBeInstanceOf(
      ApiError,
    );
    expect(setAuthSession).not.toHaveBeenCalled();
  });

  it("changes a playlist's visibility with { public } and answers the playlist", async () => {
    reply(200, { ...playlist, isPublic: true, revision: 3 });
    expect(await api.setPlaylistVisibility(playlist.id, true)).toMatchObject({
      isPublic: true,
      revision: 3,
    });
    expect(sent()).toMatchObject({
      url: `https://api.test/v1/playlists/${playlist.id}/visibility`,
      method: "PUT",
      body: { public: true },
    });
  });

  it("treats a playlist item that is already gone as removed", async () => {
    reply(404, {
      statusCode: 404,
      error: "Not Found",
      code: "ITEM_NOT_FOUND",
      message: "No such item.",
    });
    await expect(
      api.removePlaylistItem(playlist.id, "item"),
    ).resolves.toBeUndefined();

    reply(404, {
      statusCode: 404,
      error: "Not Found",
      code: "PLAYLIST_NOT_FOUND",
      message: "No such playlist.",
    });
    await expect(
      api.removePlaylistItem(playlist.id, "item"),
    ).rejects.toMatchObject({ code: "PLAYLIST_NOT_FOUND" });
  });

  it("saves a collection by id", async () => {
    reply(204);
    await api.saveCollection("artists", "UC1");
    expect(sent()).toMatchObject({
      url: "https://api.test/v1/me/saved/artists/UC1",
      method: "PUT",
    });
  });
});
