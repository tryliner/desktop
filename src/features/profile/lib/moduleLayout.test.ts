import { describe, expect, it } from "vitest";
import {
  defaultLayout,
  moveToColumnEnd,
  reconcileLayout,
  sameLayout,
  swapModules,
} from "./moduleLayout";

const KEYS = ["tracks", "artists", "pinned", "recent", "repeat"];

describe("profile module layout", () => {
  it("deals modules left and right in order", () => {
    expect(defaultLayout(KEYS)).toEqual([
      ["tracks", "pinned", "repeat"],
      ["artists", "recent"],
    ]);
  });

  it("swaps two modules across columns", () => {
    expect(swapModules(defaultLayout(KEYS), "artists", "repeat")).toEqual([
      ["tracks", "pinned", "artists"],
      ["repeat", "recent"],
    ]);
  });

  it("moves a module to the bottom of another column", () => {
    expect(moveToColumnEnd(defaultLayout(KEYS), "tracks", 1)).toEqual([
      ["pinned", "repeat"],
      ["artists", "recent", "tracks"],
    ]);
  });

  it("returns the same layout when nothing moves", () => {
    const layout = defaultLayout(KEYS);
    expect(moveToColumnEnd(layout, "repeat", 0)).toBe(layout);
    expect(swapModules(layout, "recent", "recent")).toBe(layout);
  });

  it("keeps saved order, drops missing and adds new modules", () => {
    const saved = [
      ["recent", "gone"],
      ["tracks", "artists", "pinned"],
    ];
    expect(reconcileLayout(saved, KEYS)).toEqual([
      ["recent", "repeat"],
      ["tracks", "artists", "pinned"],
    ]);
  });

  it("compares layouts by content", () => {
    expect(sameLayout(defaultLayout(KEYS), defaultLayout(KEYS))).toBe(true);
    expect(
      sameLayout(
        defaultLayout(KEYS),
        swapModules(defaultLayout(KEYS), "tracks", "recent"),
      ),
    ).toBe(false);
  });
});
