import { describe, expect, it } from "vitest";
import { track, playlist, reply, sent, fetchMock } from "./apiTestFixtures";
import { api } from "./api";

describe("playlist mutations", () => {
  const added = (counts: {
    added: number;
    duplicates: number;
    rejected: number;
  }) => ({
    ...counts,
    overLimit: 0,
    playlist: { ...playlist, revision: playlist.revision + counts.added },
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
});
