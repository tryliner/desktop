import { describe, expect, it } from "vitest";
import { track, reply, sent } from "./apiTestFixtures";
import { api, ApiError } from "./api";

describe("api", () => {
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

  it("saves a collection by id", async () => {
    reply(204);
    await api.saveCollection("artists", "UC1");
    expect(sent()).toMatchObject({
      url: "https://api.test/v1/me/saved/artists/UC1",
      method: "PUT",
    });
  });
});
