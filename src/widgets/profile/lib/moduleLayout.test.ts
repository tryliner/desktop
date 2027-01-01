import { describe, expect, it } from "vitest";
import {
  MODULE_COLUMNS,
  balanceColumns,
  defaultLayout,
  hiddenColumns,
  insertBefore,
  isHidden,
  moveToColumnEnd,
  reconcileLayout,
  sameLayout,
  swapModules,
  toggleHidden,
  visibleColumns,
} from "./moduleLayout";

const KEYS = ["tracks", "artists", "pinned", "recent", "repeat"];

describe("balanceColumns", () => {
  it("deals a lone column across both sides in order", () => {
    expect(balanceColumns([["a", "b", "c", "d"], [], [], []])).toEqual([
      ["a", "c"],
      ["b", "d"],
      [],
      [],
    ]);
  });

  it("does the same when only the right side is filled", () => {
    expect(balanceColumns([[], ["a", "b", "c"], ["h"], []])).toEqual([
      ["a", "c"],
      ["b"],
      ["h"],
      [],
    ]);
  });

  it("leaves two filled sides, one card and an empty profile alone", () => {
    const both = [["a", "b", "c"], ["d"], [], []];
    expect(balanceColumns(both)).toBe(both);
    const one = [["a"], [], [], []];
    expect(balanceColumns(one)).toBe(one);
    const none = [[], [], ["h"], []];
    expect(balanceColumns(none)).toBe(none);
  });
});

describe("profile module layout", () => {
  it("deals modules left and right in order", () => {
    expect(defaultLayout(KEYS)).toEqual([
      ["tracks", "pinned", "repeat"],
      ["artists", "recent"],
      [],
      [],
    ]);
  });

  it("swaps two modules across columns", () => {
    expect(swapModules(defaultLayout(KEYS), "artists", "repeat")).toEqual([
      ["tracks", "pinned", "artists"],
      ["repeat", "recent"],
      [],
      [],
    ]);
  });

  it("moves a module to the bottom of another column", () => {
    expect(moveToColumnEnd(defaultLayout(KEYS), "tracks", 1)).toEqual([
      ["pinned", "repeat"],
      ["artists", "recent", "tracks"],
      [],
      [],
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
      [],
      [],
    ]);
  });

  it("hides a module into the hidden columns", () => {
    const hidden = moveToColumnEnd(
      defaultLayout(KEYS),
      "pinned",
      MODULE_COLUMNS,
    );
    expect(visibleColumns(hidden)).toEqual([
      ["tracks", "repeat"],
      ["artists", "recent"],
    ]);
    expect(hiddenColumns(hidden)).toEqual([["pinned"], []]);
    expect(isHidden(hidden, "pinned")).toBe(true);
    expect(isHidden(hidden, "tracks")).toBe(false);
  });

  it("inserts across sections without pushing the target out", () => {
    const hidden = moveToColumnEnd(
      defaultLayout(KEYS),
      "pinned",
      MODULE_COLUMNS,
    );
    expect(insertBefore(hidden, "recent", "pinned")).toEqual([
      ["tracks", "repeat"],
      ["artists"],
      ["recent", "pinned"],
      [],
    ]);
    expect(insertBefore(hidden, "pinned", "artists")).toEqual([
      ["tracks", "repeat"],
      ["pinned", "artists", "recent"],
      [],
      [],
    ]);
    expect(insertBefore(hidden, "pinned", "pinned")).toBe(hidden);
  });

  it("keeps hidden modules hidden and puts new ones on the profile", () => {
    const saved = [["tracks"], ["artists"], ["pinned"], ["recent"]];
    expect(reconcileLayout(saved, KEYS)).toEqual([
      ["tracks", "repeat"],
      ["artists"],
      ["pinned"],
      ["recent"],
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

describe("columns by height", () => {
  const HEIGHTS: Record<string, number> = {
    now: 88,
    artists: 226,
    saved: 148,
    pinned: 384,
    recent: 326,
    tracks: 326,
  };
  const heightOf = (key: string) => HEIGHTS[key];

  it("deals a lone column by height", () => {
    const keys = ["pinned", "now", "artists", "saved"];
    expect(
      balanceColumns([keys, [], [], []], MODULE_COLUMNS, heightOf),
    ).toEqual([["pinned", "now"], ["artists", "saved"], [], []]);
  });

  it("finds an even split where dealing in turn would not", () => {
    const keys = Object.keys(HEIGHTS);
    const [left, right] = balanceColumns(
      [keys, [], [], []],
      MODULE_COLUMNS,
      heightOf,
    );
    const total = (column: string[]) =>
      column.reduce((sum, key) => sum + heightOf(key), 0);
    expect([...left, ...right].sort()).toEqual([...keys].sort());
    expect(Math.abs(total(left) - total(right))).toBeLessThan(100);
  });

  it("puts a new module under the shorter column", () => {
    const saved = [["now", "artists", "saved"], ["pinned", "recent"], [], []];
    const keys = [...saved.flat(), "tracks"];
    expect(reconcileLayout(saved, keys, MODULE_COLUMNS, heightOf)).toEqual([
      ["now", "artists", "saved", "tracks"],
      ["pinned", "recent"],
      [],
      [],
    ]);
  });

  it("shows a module in the shorter column and moves nothing else", () => {
    const layout = [["now", "saved"], ["pinned"], ["artists"], ["tracks"]];
    expect(toggleHidden(layout, "tracks", heightOf)).toEqual([
      ["now", "saved", "tracks"],
      ["pinned"],
      ["artists"],
      [],
    ]);
    expect(toggleHidden(layout, "gone", heightOf)).toBeNull();
  });

  it("keeps an uneven layout arranged by hand", () => {
    const layout = [["now"], ["pinned", "recent", "tracks"], [], []];
    const kept = reconcileLayout(
      layout,
      layout.flat(),
      MODULE_COLUMNS,
      heightOf,
    );
    expect(balanceColumns(kept, MODULE_COLUMNS, heightOf)).toEqual(layout);
  });
});
