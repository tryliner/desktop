import { describe, expect, it } from "vitest";
import type { Track } from "@/shared/types";
import {
  contextOf,
  endlessOf,
  keysOf,
  toItem,
  toTrack,
  windowStart,
} from "./items";

const track = (id: string, over: Partial<Track> = {}): Track => ({
  id,
  title: id,
  artists: "One, Two",
  coverUrl: "https://covers.test/a",
  durationMs: 1234.6,
  playCount: 0,
  ...over,
});

describe("what goes over the wire", () => {
  it("keeps a track's artists and leaves this computer's covers out", () => {
    const artistList = [
      { id: "1", name: "One" },
      { id: "", name: "Two" },
    ];
    const item = toItem(track("a", { artistList, coverUrl: "blob:x" }), 4);
    expect(item).toEqual({
      key: 4,
      track: {
        id: "a",
        title: "a",
        artists: [{ id: "1", name: "One" }, { name: "Two" }],
        durationMs: 1235,
      },
    });
    expect(toTrack(item)).toMatchObject({ artists: "One, Two", artistId: "1" });
  });

  it("numbers a shuffled queue by its old places", () => {
    const [a, b, c] = ["a", "b", "c"].map((id) => track(id));
    expect(keysOf([c!, a!, b!], [a!, b!, c!])).toEqual([2, 0, 1]);
    expect(keysOf([c!, a!], null)).toEqual([0, 1]);
  });

  it("moves its window only when the track nears an edge", () => {
    expect(windowStart(300, 299, 0)).toBe(0);
    expect(windowStart(2000, 100, 0)).toBe(0);
    expect(windowStart(2000, 480, 0)).toBe(430);
    expect(windowStart(2000, 500, 430)).toBe(430);
    expect(windowStart(2000, 1999, 430)).toBe(1500);
  });

  it("keeps a station a station", () => {
    const station = { kind: "station", id: "x" } as const;
    expect(endlessOf(contextOf(station), {})).toEqual(station);
    expect(endlessOf("playlist:abc", {})).toBeNull();
  });

  it("keeps the artists and language of a wave", () => {
    const wave = { discovery: "fresh", artists: ["a1", "a2"], language: "ru" };
    expect(
      endlessOf(
        contextOf({ kind: "wave", style: null, discovery: "fresh" }),
        wave,
      ),
    ).toEqual({
      kind: "wave",
      style: null,
      ...wave,
    });
  });
});
