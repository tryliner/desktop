import { describe, expect, it, vi } from "vitest";
import type { DailyMixItem, Track } from "@/shared/contracts";
import { expandDailyMixes } from "./expandDailyMixes";

function track(id: string, artist = id): Track {
  return {
    id,
    title: id,
    artists: [{ id: artist, name: artist }],
    durationMs: 180000,
  };
}

function mix(id: string, size: number): DailyMixItem {
  const tracks = Array.from({ length: size }, (_, i) =>
    track(id + i, id + Math.floor(i / 2)),
  );
  return {
    id,
    title: id,
    description: "",
    clusterArtists: [],
    trackCount: size,
    tracks,
  };
}

function expand(
  items: DailyMixItem[],
  related: Parameters<typeof expandDailyMixes>[1],
) {
  return expandDailyMixes(
    { items, generatedAt: "2026-11-22" },
    related,
    new Set(),
  );
}

describe("expanding Daily Mixes", () => {
  it.each([8, 9])(
    "extends %i original picks to 30 unique tracks using different seed artists",
    async (size) => {
      const original = mix("a", size);
      const related = vi.fn(async (id: string) => ({
        items: [
          original.tracks[0],
          {
            ...original.tracks[1],
            id: "alternate",
            title: original.tracks[1].title + " (Official Audio)",
          },
          ...Array.from({ length: 15 }, (_, i) => track(id + "-" + i)),
        ],
      }));
      const {
        items: [result],
      } = await expand([original], related);
      expect(related.mock.calls.map(([id]) => id)).toEqual(["a0", "a2"]);
      expect(result.tracks.slice(0, size)).toEqual(original.tracks);
      expect(result.trackCount).toBe(30);
      expect(new Set(result.tracks.map((t) => t.id)).size).toBe(30);
      expect(result.tracks.map((t) => t.id)).not.toContain("alternate");
    },
  );

  it("uses later seeds after failures and reports the available track count", async () => {
    const original = mix("b", 8);
    const related = vi.fn(async (id: string) => {
      if (id === "b0") throw new Error("catalog unavailable");
      return { items: [track("extra"), track("local:private")] };
    });
    const {
      items: [result],
    } = await expand([original], related);
    expect(related).toHaveBeenCalledTimes(3);
    expect(result.tracks).toEqual([...original.tracks, track("extra")]);
    expect(result.trackCount).toBe(9);
  });

  it("keeps long, empty and entirely local mixes without catalog requests", async () => {
    const items = [mix("full", 35), mix("empty", 0), mix("local:", 4)];
    const related = vi.fn(async () => ({ items: [] }));
    expect((await expand(items, related)).items).toEqual(items);
    expect(related).not.toHaveBeenCalled();
  });
});
