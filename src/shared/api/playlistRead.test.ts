import { describe, expect, it } from "vitest";
import { playlist, reply, sent, fetchMock } from "./apiTestFixtures";
import { api, ApiError } from "./api";

describe("playlist reads", () => {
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
    "rejects with an ApiError for status %i without details",
    async (status, body) => {
      for (const options of [undefined, { etag: '"e1"' }]) {
        reply(status, body);
        const read = api.readUserPlaylist(playlist.id, options);
        await expect(read).rejects.toBeInstanceOf(ApiError);
        await expect(read).rejects.toMatchObject({ status });
      }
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
});
