import { beforeEach, describe, expect, it } from "vitest";
import {
  LIBRARY_PLAYLIST_ORDER_STORAGE_KEY,
  applyOwnedPlaylistOrder,
  applyPlaylistOrder,
  reorderPlaylists,
  useLibraryOrderStore,
} from "./libraryOrderStore";

interface PlaylistStub {
  id: string;
  title: string;
  isOwned?: boolean;
}

const makePlaylists = (ids: string[]): PlaylistStub[] =>
  ids.map((id) => ({ id, title: `Playlist ${id}`, isOwned: true }));

beforeEach(() => {
  localStorage.clear();
  useLibraryOrderStore.getState().resetPlaylistOrder();
});

describe("reorderPlaylists", () => {
  it("moves a playlist forward to the target position", () => {
    const input = ["a", "b", "c", "d"];
    expect(reorderPlaylists(input, "a", "c")).toEqual(["b", "c", "a", "d"]);
    expect(reorderPlaylists(input, "a", "d")).toEqual(["b", "c", "d", "a"]);
    expect(input).toEqual(["a", "b", "c", "d"]);
  });

  it("moves a playlist backward to the target position", () => {
    const input = ["a", "b", "c", "d"];
    expect(reorderPlaylists(input, "d", "b")).toEqual(["a", "d", "b", "c"]);
    expect(reorderPlaylists(input, "c", "a")).toEqual(["c", "a", "b", "d"]);
  });

  it("returns unchanged unique order when ids match or are missing", () => {
    expect(reorderPlaylists(["a", "b", "c"], "b", "b")).toEqual([
      "a",
      "b",
      "c",
    ]);
    expect(reorderPlaylists(["a", "b", "c"], "missing", "a")).toEqual([
      "a",
      "b",
      "c",
    ]);
    expect(reorderPlaylists(["a", "b", "c"], "a", "missing")).toEqual([
      "a",
      "b",
      "c",
    ]);
    expect(reorderPlaylists(["a", "b", "a", "c"], "c", "a")).toEqual([
      "c",
      "a",
      "b",
    ]);
  });
});

describe("applyPlaylistOrder", () => {
  it("keeps default order when custom order is empty", () => {
    const items = makePlaylists(["p1", "p2", "p3"]);
    expect(applyPlaylistOrder(items, [], (item) => item.id)).toBe(items);
  });

  it("applies the custom order to matching playlists", () => {
    const items = makePlaylists(["p1", "p2", "p3"]);
    const ordered = applyPlaylistOrder(
      items,
      ["p3", "p1", "p2"],
      (item) => item.id,
    );
    expect(ordered.map((item) => item.id)).toEqual(["p3", "p1", "p2"]);
    expect(items.map((item) => item.id)).toEqual(["p1", "p2", "p3"]);
  });

  it("places newly created playlists at the top in recent order", () => {
    const items = makePlaylists(["new-2", "new-1", "p1", "p2", "p3"]);
    const ordered = applyPlaylistOrder(
      items,
      ["p3", "p1", "p2"],
      (item) => item.id,
    );
    expect(ordered.map((item) => item.id)).toEqual([
      "new-2",
      "new-1",
      "p3",
      "p1",
      "p2",
    ]);
  });

  it("ignores missing or deleted playlist ids and duplicate entries", () => {
    const items = makePlaylists(["p1", "p2", "p3"]);
    const ordered = applyPlaylistOrder(
      items,
      ["deleted-1", "p3", "p1", "p3", "deleted-2", "p2"],
      (item) => item.id,
    );
    expect(ordered.map((item) => item.id)).toEqual(["p3", "p1", "p2"]);
  });
});

describe("applyOwnedPlaylistOrder", () => {
  it("reorders only owned playlists while preserving non-owned item slots", () => {
    const items: PlaylistStub[] = [
      { id: "album-1", title: "Album", isOwned: false },
      { id: "p1", title: "One", isOwned: true },
      { id: "artist-1", title: "Artist", isOwned: false },
      { id: "p2", title: "Two", isOwned: true },
      { id: "p3", title: "Three", isOwned: true },
    ];
    const ordered = applyOwnedPlaylistOrder(
      items,
      ["p3", "p1", "p2"],
      (item) => Boolean(item.isOwned),
      (item) => item.id,
    );
    expect(ordered.map((item) => item.id)).toEqual([
      "album-1",
      "p3",
      "artist-1",
      "p1",
      "p2",
    ]);
  });
});

describe("useLibraryOrderStore", () => {
  it("persists reordered playlist ids in localStorage and resets cleanly", () => {
    useLibraryOrderStore
      .getState()
      .reorderPlaylists(["p1", "p2", "p3"], "p3", "p1");

    expect(useLibraryOrderStore.getState().playlistOrder).toEqual([
      "p3",
      "p1",
      "p2",
    ]);

    const raw = localStorage.getItem(LIBRARY_PLAYLIST_ORDER_STORAGE_KEY);
    expect(raw).not.toBeNull();
    expect(JSON.parse(raw!)).toMatchObject({
      state: { playlistOrder: ["p3", "p1", "p2"] },
    });

    useLibraryOrderStore.getState().resetPlaylistOrder();
    expect(useLibraryOrderStore.getState().playlistOrder).toEqual([]);
  });

  it("does not create a custom order on no-op drops", () => {
    useLibraryOrderStore
      .getState()
      .reorderPlaylists(["p1", "p2", "p3"], "p1", "p1");
    expect(useLibraryOrderStore.getState().playlistOrder).toEqual([]);

    useLibraryOrderStore
      .getState()
      .reorderPlaylists(["p1", "p2", "p3"], "missing", "p1");
    expect(useLibraryOrderStore.getState().playlistOrder).toEqual([]);
  });

  it("rehydrates persisted order and strips invalid entries", async () => {
    localStorage.setItem(
      LIBRARY_PLAYLIST_ORDER_STORAGE_KEY,
      JSON.stringify({
        state: { playlistOrder: ["p2", 42, "", "p1", "p2", null] },
        version: 0,
      }),
    );

    await useLibraryOrderStore.persist.rehydrate();
    expect(useLibraryOrderStore.getState().playlistOrder).toEqual(["p2", "p1"]);
  });
});
