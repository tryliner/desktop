import { describe, expect, it } from "vitest";
import { fitLane, gridRows, overlaps, pack, placeAt, resized } from "./grid";

const card = (key: string, x: number, y: number, w = 2, h = 1) => ({
  key,
  x,
  y,
  w,
  h,
});

const anyOverlap = (cards: ReturnType<typeof card>[]) =>
  cards.some((a, i) => cards.some((b, j) => i !== j && overlaps(a, b)));

describe("pack", () => {
  it("lifts cards to the top of their lanes and lists them top to bottom", () => {
    const packed = pack([card("b", 2, 7), card("a", 0, 3), card("c", 0, 9)]);
    expect(packed.map((c) => [c.key, c.x, c.y])).toEqual([
      ["a", 0, 0],
      ["b", 2, 0],
      ["c", 0, 1],
    ]);
    expect(pack(packed)).toEqual(packed);
  });

  it("keeps narrow cards side by side in one column", () => {
    const packed = pack([card("l", 0, 4, 1), card("r", 1, 9, 1)]);
    expect(packed.map((c) => [c.key, c.x, c.y])).toEqual([
      ["l", 0, 0],
      ["r", 1, 0],
    ]);
  });
});

describe("fitLane", () => {
  it("never lets a wide card straddle two columns", () => {
    expect(fitLane(1, 2)).toBe(0);
    expect(fitLane(3, 2)).toBe(2);
    expect(fitLane(3, 1)).toBe(3);
    expect(fitLane(9, 1)).toBe(3);
  });
});

describe("placeAt", () => {
  const layout = pack([card("a", 0, 0), card("b", 2, 0), card("c", 2, 1)]);

  it("drops a card where asked and pushes the cards it lands on down", () => {
    const next = placeAt(layout, layout[2]!, 2, 0);
    expect(next.map((c) => [c.key, c.x, c.y])).toEqual([
      ["a", 0, 0],
      ["c", 2, 0],
      ["b", 2, 1],
    ]);
    expect(anyOverlap(next)).toBe(false);
  });

  it("fills a free lane next to a narrow card without pushing it", () => {
    const narrow = pack([card("l", 0, 0, 1), card("w", 2, 0)]);
    const next = placeAt(narrow, card("n", 0, 0, 1), 1, 0);
    expect(next.map((c) => [c.key, c.x, c.y])).toEqual([
      ["l", 0, 0],
      ["n", 1, 0],
      ["w", 2, 0],
    ]);
    expect(gridRows(next)).toBe(1);
  });
});

describe("resized", () => {
  it("turns a narrow card wide and pushes its neighbour down", () => {
    const narrow = pack([card("l", 0, 0, 1), card("r", 1, 0, 1)]);
    const next = resized(narrow, "r", 2, 1);
    expect(next.map((c) => [c.key, c.x, c.y, c.w])).toEqual([
      ["r", 0, 0, 2],
      ["l", 0, 1, 1],
    ]);
  });
});
