import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const STORAGE_KEY = "liner_sidebar_prefs_v1";

async function loadStore() {
  vi.resetModules();
  const mod = await import("./sidebarPrefsStore");
  const storage = await import("@/shared/utils/storage");
  return {
    useSidebarPrefsStore: mod.useSidebarPrefsStore,
    pinnedFirst: mod.pinnedFirst,
    pinnedSidebarItemKey: mod.pinnedSidebarItemKey,
    flush: storage.debouncedStorage.flush,
  };
}

describe("sidebarPrefsStore", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("toggles pinned albums, artists, and tracks and checks isItemPinned by kind and id", async () => {
    const { useSidebarPrefsStore } = await loadStore();
    const store = useSidebarPrefsStore.getState();

    store.togglePinItem({
      kind: "album",
      id: "shared-1",
      title: "ROY",
      subtitle: "Nsqk",
      coverUrl: "https://covers.example/roy.jpg",
    });
    store.togglePinItem({
      kind: "artist",
      id: "shared-1",
      title: "Nsqk",
      coverUrl: "https://covers.example/artist.jpg",
    });
    store.togglePinItem({
      kind: "track",
      id: "track-9",
      title: "Tarde o temprano",
      subtitle: "Nsqk",
      coverUrl: "blob:https://app.local/temp-cover",
      artistId: "artist-1",
      durationMs: 195_000,
    });
    store.togglePinItem({ kind: "track", id: "", title: "Ignored" });

    const state = useSidebarPrefsStore.getState();
    expect(state.pinnedItems).toEqual([
      {
        key: "album:shared-1",
        kind: "album",
        id: "shared-1",
        title: "ROY",
        subtitle: "Nsqk",
        coverUrl: "https://covers.example/roy.jpg",
      },
      {
        key: "artist:shared-1",
        kind: "artist",
        id: "shared-1",
        title: "Nsqk",
        coverUrl: "https://covers.example/artist.jpg",
      },
      {
        key: "track:track-9",
        kind: "track",
        id: "track-9",
        title: "Tarde o temprano",
        subtitle: "Nsqk",
        artistId: "artist-1",
        durationMs: 195_000,
      },
    ]);
    expect(state.isItemPinned("album", "shared-1")).toBe(true);
    expect(state.isItemPinned("artist", "shared-1")).toBe(true);
    expect(state.isItemPinned("track", "shared-1")).toBe(false);
    expect(state.isItemPinned("track", "track-9")).toBe(true);

    useSidebarPrefsStore.getState().togglePinItem({
      kind: "album",
      id: "shared-1",
      title: "ROY",
    });
    expect(
      useSidebarPrefsStore.getState().isItemPinned("album", "shared-1"),
    ).toBe(false);
    expect(
      useSidebarPrefsStore.getState().isItemPinned("artist", "shared-1"),
    ).toBe(true);
  });

  it("unpins items by key and ignores unknown keys", async () => {
    const { useSidebarPrefsStore } = await loadStore();
    useSidebarPrefsStore.getState().togglePinItem({
      kind: "album",
      id: "alb-1",
      title: "Album One",
    });
    useSidebarPrefsStore.getState().togglePinItem({
      kind: "track",
      id: "trk-1",
      title: "Track One",
    });

    useSidebarPrefsStore.getState().unpinItem("album:missing");
    expect(useSidebarPrefsStore.getState().pinnedItems).toHaveLength(2);

    useSidebarPrefsStore.getState().unpinItem("album:alb-1");
    expect(
      useSidebarPrefsStore.getState().pinnedItems.map((i) => i.key),
    ).toEqual(["track:trk-1"]);
  });

  it("reorders pinned items up and down and respects boundaries", async () => {
    const { useSidebarPrefsStore } = await loadStore();
    const { togglePinItem } = useSidebarPrefsStore.getState();
    togglePinItem({ kind: "album", id: "a", title: "A" });
    togglePinItem({ kind: "artist", id: "b", title: "B" });
    togglePinItem({ kind: "track", id: "c", title: "C" });

    useSidebarPrefsStore.getState().movePinnedItem("album:a", "up");
    expect(
      useSidebarPrefsStore.getState().pinnedItems.map((i) => i.key),
    ).toEqual(["album:a", "artist:b", "track:c"]);

    useSidebarPrefsStore.getState().movePinnedItem("track:c", "down");
    expect(
      useSidebarPrefsStore.getState().pinnedItems.map((i) => i.key),
    ).toEqual(["album:a", "artist:b", "track:c"]);

    useSidebarPrefsStore.getState().movePinnedItem("track:c", "up");
    expect(
      useSidebarPrefsStore.getState().pinnedItems.map((i) => i.key),
    ).toEqual(["album:a", "track:c", "artist:b"]);

    useSidebarPrefsStore.getState().movePinnedItem("album:a", "down");
    expect(
      useSidebarPrefsStore.getState().pinnedItems.map((i) => i.key),
    ).toEqual(["track:c", "album:a", "artist:b"]);

    useSidebarPrefsStore.getState().movePinnedItem("track:missing", "up");
    expect(
      useSidebarPrefsStore.getState().pinnedItems.map((i) => i.key),
    ).toEqual(["track:c", "album:a", "artist:b"]);
  });

  it("persists pinnedItems alongside existing sidebar preferences across reloads", async () => {
    const first = await loadStore();
    first.useSidebarPrefsStore.getState().togglePin("pl-1");
    first.useSidebarPrefsStore.getState().setPinnedOnly(true);
    first.useSidebarPrefsStore.getState().togglePinItem({
      kind: "artist",
      id: "ar-1",
      title: "Artist",
      coverUrl: "https://covers.example/ar.jpg",
    });
    first.useSidebarPrefsStore.getState().togglePinItem({
      kind: "track",
      id: "tr-1",
      title: "Song",
      subtitle: "Artist",
      durationMs: 120_000,
    });
    first.flush();

    const second = await loadStore();
    const state = second.useSidebarPrefsStore.getState();
    expect(state.pinnedPlaylistIds).toEqual(["pl-1"]);
    expect(state.pinnedOnly).toBe(true);
    expect(state.pinnedItems).toEqual([
      {
        key: "artist:ar-1",
        kind: "artist",
        id: "ar-1",
        title: "Artist",
        coverUrl: "https://covers.example/ar.jpg",
      },
      {
        key: "track:tr-1",
        kind: "track",
        id: "tr-1",
        title: "Song",
        subtitle: "Artist",
        durationMs: 120_000,
      },
    ]);
  });

  it("merges legacy liner_sidebar_prefs_v1 payloads without pinnedItems", async () => {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        state: {
          pinnedPlaylistIds: ["pl-legacy", 42],
          showCached: false,
          showLocal: false,
          pinnedOnly: true,
        },
        version: 0,
      }),
    );

    const { useSidebarPrefsStore } = await loadStore();
    const state = useSidebarPrefsStore.getState();
    expect(state.pinnedPlaylistIds).toEqual(["pl-legacy"]);
    expect(state.pinnedItems).toEqual([]);
    expect(state.showCached).toBe(false);
    expect(state.showLocal).toBe(false);
    expect(state.pinnedOnly).toBe(true);
  });

  it("sanitizes malformed and duplicate persisted pinnedItems", async () => {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        state: {
          pinnedPlaylistIds: [],
          pinnedItems: [
            null,
            { kind: "playlist", id: "p1", title: "Invalid kind" },
            { kind: "album", id: "", title: "Empty id" },
            { kind: "album", id: "a1", title: 123 },
            {
              key: "wrong:key",
              kind: "album",
              id: "a1",
              title: "Valid Album",
              coverUrl: "blob:temp",
              durationMs: Number.NaN,
            },
            {
              key: "album:a1",
              kind: "album",
              id: "a1",
              title: "Duplicate Album",
            },
          ],
          showCached: true,
          showLocal: true,
          pinnedOnly: false,
        },
        version: 0,
      }),
    );

    const { useSidebarPrefsStore } = await loadStore();
    expect(useSidebarPrefsStore.getState().pinnedItems).toEqual([
      {
        key: "album:a1",
        kind: "album",
        id: "a1",
        title: "Valid Album",
      },
    ]);
  });

  it("orders pinned playlists ahead of unpinned items with pinnedFirst", async () => {
    const { pinnedFirst } = await loadStore();
    const items = [{ id: "a" }, { id: "b" }, { id: "c" }, { id: "d" }];
    expect(pinnedFirst(items, ["c", "a"], (item) => item.id)).toEqual([
      { id: "c" },
      { id: "a" },
      { id: "b" },
      { id: "d" },
    ]);
  });
});
