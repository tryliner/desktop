import { describe, expect, it, vi } from "vitest";
import { releasedListing } from "../src/catalog/collections";
import type { AlbumDetails, SearchResult } from "../src/types";

const artists = [{ id: "UCartist", name: "EsDeeKid" }];
const album = (id: string, titles: string[], locked: string[] = []) =>
  ({
    type: "album",
    id,
    title: "Rebel",
    artists,
    tracks: titles.map((title) => ({
      id: `${id}-${title}`,
      title,
      ...(locked.includes(title) ? { unavailable: true } : {}),
    })),
  }) as unknown as AlbumDetails;
const found = (...ids: string[]): SearchResult[] =>
  ids.map((id) => ({ type: "album", id, title: "Rebel", artists }));

describe("an album saved before its release", () => {
  const early = album("early", ["4 Raws", "5am"], ["4 Raws"]);

  it("plays from the released listing under the same id", async () => {
    const released = album("released", ["4 Raws (feat. Rico Ace)", "5am"]);
    const answer = await releasedListing(
      early,
      async () => found("early", "released"),
      async () => released,
    );
    expect(answer.id).toBe("early");
    expect(answer.tracks).toEqual(released.tracks);
  });

  it("stays as it is when no other listing has all its songs", async () => {
    const answer = await releasedListing(
      early,
      async () => found("other"),
      async () => album("other", ["5am"]),
    );
    expect(answer).toBe(early);
  });

  it("does not search for an album that is out", async () => {
    const search = vi.fn(async () => found());
    const out = album("out", ["4 Raws"]);
    expect(await releasedListing(out, search, async () => null)).toBe(out);
    expect(search).not.toHaveBeenCalled();
  });
});
