import { afterEach, describe, expect, it, vi } from "vitest";
import { createSoundCloud } from "../src";
import { mapSoundCloudTracks } from "../src/mappers";
import { fixture } from "./fixture";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("soundcloud play counts", () => {
  it("puts playback_count on every track as plays", () => {
    const tracks = mapSoundCloudTracks(fixture("sc-tracks-ids"));
    expect(tracks.map((track) => [track.id, track.plays])).toEqual([
      ["sc:2388690765", 10511],
      ["sc:2223161378", 28950],
      ["sc:1602207027", 271874],
      ["sc:1343788699", 7073300],
      ["sc:1615805337", 349594],
    ]);
  });

  it("answers search hits with plays on their tracks, previews left out", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => Response.json(fixture("sc-search"))),
    );
    const hits = await createSoundCloud({ clientId: "c".repeat(32) }).search(
      "delilah",
    );
    expect(
      hits.map((hit) => [hit.track.id, hit.plays, hit.track.plays]),
    ).toEqual([
      ["sc:2388690765", 10511, 10511],
      ["sc:1615805337", 349594, 349594],
    ]);
  });
});
