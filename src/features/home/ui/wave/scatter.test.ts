import { describe, expect, it } from "vitest";
import { SCATTER_CAPACITY, scatter } from "./scatter";

const ids = ["a", "b", "c", "d", "e", "f", "g", "h"];

describe("scatter", () => {
  it("keeps the same spots for one seed and changes them for another", () => {
    expect(scatter(ids, 1)).toEqual(scatter(ids, 1));
    expect(scatter(ids, 1)).not.toEqual(scatter(ids, 2));
  });

  it("gives every shown artist its own spot and drops the overflow", () => {
    const spots = [...scatter(ids, 0.5).values()];
    expect(spots).toHaveLength(SCATTER_CAPACITY);
    expect(new Set(spots.map((spot) => `${spot.x}:${spot.y}`)).size).toBe(
      SCATTER_CAPACITY,
    );
  });
});
