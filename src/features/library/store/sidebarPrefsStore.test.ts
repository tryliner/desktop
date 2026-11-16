import { describe, expect, it } from "vitest";
import { pinnedFirst, useSidebarPrefsStore } from "./sidebarPrefsStore";

describe("pinnedFirst", () => {
  const items = [{ id: "a" }, { id: "b" }, { id: "c" }, { id: "d" }];

  it("puts pinned items first in the order they were pinned", () => {
    expect(
      pinnedFirst(items, ["c", "a"], (item) => item.id).map((i) => i.id),
    ).toEqual(["c", "a", "b", "d"]);
  });

  it("ignores pins of items that are gone", () => {
    expect(
      pinnedFirst(items, ["x", "d"], (item) => item.id).map((i) => i.id),
    ).toEqual(["d", "a", "b", "c"]);
  });
});

describe("togglePin", () => {
  it("pins at the end and unpins in place", () => {
    const store = useSidebarPrefsStore;
    store.setState({ pinnedPlaylistIds: [] });
    store.getState().togglePin("a");
    store.getState().togglePin("b");
    expect(store.getState().pinnedPlaylistIds).toEqual(["a", "b"]);
    store.getState().togglePin("a");
    expect(store.getState().pinnedPlaylistIds).toEqual(["b"]);
  });
});
