import { describe, expect, it } from "vitest";
import {
  WAVE_GENRES,
  dealGenres,
  findGenres,
  isOutsideTaste,
  layPlates,
} from "./genres";

const box = { width: 526, rows: 4, pitch: 72, letter: 7.6, padding: 34 };

describe("wave genres", () => {
  it("keeps plates apart and inside for any deal", () => {
    for (let seed = 0; seed < 200; seed += 1) {
      const plates = layPlates(dealGenres(seed, seed * 7, null), seed, box);
      expect(plates.length).toBeGreaterThan(9);
      const sides = plates.map(({ id, x, y }) => {
        const half = (id.length * box.letter + box.padding) / 2;
        return { id, y, from: x - half, to: x + half };
      });
      for (const a of sides) {
        expect(a.from).toBeGreaterThanOrEqual(0);
        expect(a.to).toBeLessThanOrEqual(box.width);
        for (const b of sides) {
          if (a.id === b.id || Math.abs(a.y - b.y) >= 38) continue;
          expect(a.to <= b.from || b.to <= a.from).toBe(true);
        }
      }
    }
  });

  it("deals every genre before repeating and starts with the picked one", () => {
    const seen = new Set<string>();
    for (let from = 0; from < WAVE_GENRES.length; from += 10) {
      dealGenres(3, from, null)
        .slice(0, 10)
        .forEach((id) => seen.add(id));
    }
    expect(seen.size).toBe(WAVE_GENRES.length);
    expect(dealGenres(3, 20, "phonk")[0]).toBe("phonk");
  });

  it("finds a genre by its name, without the hyphen and in Russian", () => {
    expect(findGenres("hip hop")[0]).toBe("hip-hop");
    expect(findGenres("ФОНК")).toEqual(["phonk"]);
    expect(findGenres("dnb")).toEqual(["drum-and-bass"]);
    expect(findGenres("рок")[0]).toBe("rock");
    expect(findGenres("zzz")).toEqual([]);
  });

  it("tells a picked genre outside the taste from an own one", () => {
    const own = [{ id: "rock" }];
    expect(isOutsideTaste("techno", own)).toBe(true);
    expect(isOutsideTaste("rock", own)).toBe(false);
    expect(isOutsideTaste(null, own)).toBe(false);
    expect(isOutsideTaste("an-old-style-id", own)).toBe(false);
  });
});
