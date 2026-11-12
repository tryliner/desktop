import { describe, expect, it } from "vitest";
import { scatterStickers, STICKER_GAP } from "./scatterStickers";

const BOXES = Array.from({ length: 24 }, (_, index) => ({
  width: 90 + ((index * 37) % 110),
  height: 32,
}));

describe("sticker scatter", () => {
  it("keeps every sticker apart by the gap", () => {
    const layout = scatterStickers(BOXES);
    const rects = layout.positions.map((position, index) => ({
      ...position,
      ...BOXES[index],
    }));
    for (const [index, a] of rects.entries()) {
      for (const b of rects.slice(index + 1)) {
        const apart =
          a.x + a.width + STICKER_GAP <= b.x ||
          b.x + b.width + STICKER_GAP <= a.x ||
          a.y + a.height + STICKER_GAP <= b.y ||
          b.y + b.height + STICKER_GAP <= a.y;
        expect(apart).toBe(true);
      }
    }
  });

  it("fits every sticker inside the board", () => {
    const layout = scatterStickers(BOXES);
    for (const [index, position] of layout.positions.entries()) {
      expect(position.x).toBeGreaterThanOrEqual(0);
      expect(position.y).toBeGreaterThanOrEqual(0);
      expect(position.x + BOXES[index].width).toBeLessThanOrEqual(layout.width);
      expect(position.y + BOXES[index].height).toBeLessThanOrEqual(
        layout.height,
      );
    }
  });

  it("returns an empty board without stickers", () => {
    expect(scatterStickers([])).toEqual({
      positions: [],
      origin: { x: 0, y: 0 },
      width: 0,
      height: 0,
    });
  });
});
