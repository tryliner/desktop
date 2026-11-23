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
