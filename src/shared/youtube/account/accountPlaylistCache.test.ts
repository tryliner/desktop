import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { CatalogPlaylistDetails } from "@/shared/contracts";
import {
  clearYoutubePlaylistCache,
  getYoutubePlaylistCacheBytes,
  hashYoutubeAccountKey,
  hasYoutubePlaylistChanged,
  haveYoutubePlaylistsChanged,
  peekCachedYoutubePlaylist,
  readCachedYoutubePlaylist,
  readCachedYoutubePlaylists,
  writeCachedYoutubePlaylist,
  writeCachedYoutubePlaylists,
  type YoutubeAccountPlaylist,
} from "./accountPlaylistCache";

function makePlaylist(
  id: string,
  trackCount: number,
  overrides: Partial<CatalogPlaylistDetails> = {},
): CatalogPlaylistDetails {
  const tracks = Array.from({ length: trackCount }, (_, index) => ({
    id: `vid_${index}`,
    title: `Track ${index}`,
    artists: [{ id: `art_${index}`, name: `Artist ${index}` }],
    durationMs: 180_000 + index * 1000,
    cover: {
      url: `https://i.ytimg.com/vi/vid_${index}/hqdefault.jpg`,
      width: 480,
      height: 360,
    },
  }));
  return {
    type: "playlist",
    id,
    title: `Playlist ${id}`,
    author: "User",
    cover: tracks[0]?.cover,
    trackCount: tracks.length,
    tracks,
    ...overrides,
  };
}

function createFakeIndexedDb() {
  const stores = new Map<string, Map<string, unknown>>();
  const schedule = (fn: () => void) => {
    queueMicrotask(fn);
  };

  const makeStore = (map: Map<string, unknown>) => ({
    get(key: string) {
      const req = {
        result: undefined as unknown,
        error: null as unknown,
        onsuccess: null as (() => void) | null,
        onerror: null as (() => void) | null,
      };
      schedule(() => {
        req.result = map.has(key) ? structuredClone(map.get(key)) : undefined;
        req.onsuccess?.();
      });
      return req;
    },
    put(value: unknown, key: string) {
      const req = {
        result: key,
        error: null as unknown,
        onsuccess: null as (() => void) | null,
        onerror: null as (() => void) | null,
      };
      schedule(() => {
        map.set(key, structuredClone(value));
        req.onsuccess?.();
      });
      return req;
    },
    delete(key: string) {
      const req = {
        result: undefined,
        error: null as unknown,
        onsuccess: null as (() => void) | null,
        onerror: null as (() => void) | null,
      };
      schedule(() => {
        map.delete(key);
        req.onsuccess?.();
      });
      return req;
    },
    clear() {
      const req = {
        result: undefined,
        error: null as unknown,
        onsuccess: null as (() => void) | null,
        onerror: null as (() => void) | null,
      };
      schedule(() => {
        map.clear();
        req.onsuccess?.();
      });
      return req;
    },
    openCursor() {
      const req = {
        result: null as unknown,
        error: null as unknown,
        onsuccess: null as (() => void) | null,
        onerror: null as (() => void) | null,
      };
      const keys = [...map.keys()];
      let index = 0;
      const emit = () => {
        if (index >= keys.length) {
          req.result = null;
          req.onsuccess?.();
          return;
        }
        const key = keys[index];
        const value = structuredClone(map.get(key));
        req.result = {
          key,
          value,
          delete: () => {
            map.delete(key);
          },
          continue: () => {
            index += 1;
            schedule(emit);
          },
        };
        req.onsuccess?.();
      };
      schedule(emit);
      return req;
    },
  });

  const fakeIdb = {
    open(_name: string, _version?: number) {
      const db = {
        objectStoreNames: {
          contains: (name: string) => stores.has(name),
        },
        createObjectStore: (name: string) => {
          if (!stores.has(name)) stores.set(name, new Map());
          return makeStore(stores.get(name)!);
        },
        transaction: (name: string, _mode?: IDBTransactionMode) => {
          const map = stores.get(name) ?? new Map<string, unknown>();
          stores.set(name, map);
          return {
            objectStore: () => makeStore(map),
            onerror: null as (() => void) | null,
            onabort: null as (() => void) | null,
          };
        },
        close: () => undefined,
        onclose: null as (() => void) | null,
        onversionchange: null as (() => void) | null,
      };
      const req = {
        result: db,
        error: null as unknown,
        onupgradeneeded: null as (() => void) | null,
        onsuccess: null as (() => void) | null,
        onerror: null as (() => void) | null,
        onblocked: null as (() => void) | null,
      };
      schedule(() => {
        if (!stores.has("entries")) req.onupgradeneeded?.();
        req.onsuccess?.();
      });
      return req;
    },
  };

  return {
    fakeIdb,
    entries: () => stores.get("entries") ?? new Map<string, unknown>(),
  };
}

describe("accountPlaylistCache", () => {
  beforeEach(async () => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    await clearYoutubePlaylistCache();
  });

  afterEach(async () => {
    vi.useRealTimers();
    await clearYoutubePlaylistCache();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("reads and writes large playlists using in-memory fallback when IndexedDB is absent", async () => {
    const playlist = makePlaylist("LM", 550, { title: "Liked Music" });
    const written = await writeCachedYoutubePlaylist("rt_user_a:", playlist);

    expect(written?.playlist.tracks).toHaveLength(550);
    expect(written?.updatedAt).toBeGreaterThan(0);

    const read = await readCachedYoutubePlaylist("rt_user_a:", "LM");
    expect(read?.playlist.title).toBe("Liked Music");
    expect(read?.playlist.tracks).toHaveLength(550);
    expect(read?.playlist.tracks[549].id).toBe("vid_549");

    const normalizedRead = await readCachedYoutubePlaylist(
      "rt_user_a:",
      "VLLM",
    );
    expect(normalizedRead?.playlist.tracks).toHaveLength(550);
    expect(await getYoutubePlaylistCacheBytes()).toBeGreaterThan(10_000);
  });

  it("isolates playlists and summaries per YouTube account and brand channel", async () => {
    const accountA = "rt_secret_token_a:";
    const accountABrand = "rt_secret_token_a:brand_page_2";
    const accountB = "rt_secret_token_b:";

    await writeCachedYoutubePlaylist(
      accountA,
      makePlaylist("LM", 3, { title: "Account A Likes" }),
    );
    await writeCachedYoutubePlaylist(
      accountABrand,
      makePlaylist("LM", 2, { title: "Brand Channel Likes" }),
    );
    await writeCachedYoutubePlaylist(
      accountB,
      makePlaylist("LM", 1, { title: "Account B Likes" }),
    );

    const listA: YoutubeAccountPlaylist[] = [
      { id: "PL_A", title: "A Playlist" },
    ];
    const listB: YoutubeAccountPlaylist[] = [
      { id: "PL_B", title: "B Playlist" },
    ];
    await writeCachedYoutubePlaylists(accountA, listA);
    await writeCachedYoutubePlaylists(accountB, listB);

    expect(
      (await readCachedYoutubePlaylist(accountA, "LM"))?.playlist.title,
    ).toBe("Account A Likes");
    expect(
      (await readCachedYoutubePlaylist(accountABrand, "LM"))?.playlist.title,
    ).toBe("Brand Channel Likes");
    expect(
      (await readCachedYoutubePlaylist(accountB, "LM"))?.playlist.title,
    ).toBe("Account B Likes");
    expect((await readCachedYoutubePlaylists(accountA))?.playlists).toEqual(
      listA,
    );
    expect((await readCachedYoutubePlaylists(accountB))?.playlists).toEqual(
      listB,
    );

    await clearYoutubePlaylistCache(accountA);
    expect(await readCachedYoutubePlaylist(accountA, "LM")).toBeNull();
    expect(await readCachedYoutubePlaylists(accountA)).toBeNull();
    expect(
      (await readCachedYoutubePlaylist(accountABrand, "LM"))?.playlist.title,
    ).toBe("Brand Channel Likes");
    expect(
      (await readCachedYoutubePlaylist(accountB, "LM"))?.playlist.title,
    ).toBe("Account B Likes");
    expect((await readCachedYoutubePlaylists(accountB))?.playlists).toEqual(
      listB,
    );

    await clearYoutubePlaylistCache();
    expect(await readCachedYoutubePlaylist(accountABrand, "LM")).toBeNull();
    expect(await readCachedYoutubePlaylist(accountB, "LM")).toBeNull();
  });

  it("persists to IndexedDB across module restarts without storing raw account keys", async () => {
    const idb = createFakeIndexedDb();
    vi.stubGlobal("indexedDB", idb.fakeIdb);

    const secretAccountKey = "rt_super_secret_refresh_token:page_42";
    const otherAccountKey = "rt_other_refresh_token:";

    vi.resetModules();
    const firstSession = await import("./accountPlaylistCache");
    await firstSession.writeCachedYoutubePlaylist(
      secretAccountKey,
      makePlaylist("PL_BIG", 520, { title: "Road Trip" }),
    );
    await firstSession.writeCachedYoutubePlaylist(
      otherAccountKey,
      makePlaylist("PL_OTHER", 5, { title: "Other Account" }),
    );
    await firstSession.writeCachedYoutubePlaylists(secretAccountKey, [
      { id: "PL_BIG", title: "Road Trip", subtitle: "520 songs" },
    ]);

    const storedKeys = [...idb.entries().keys()];
    expect(storedKeys.length).toBe(3);
    for (const key of storedKeys) {
      expect(key).not.toContain("rt_super_secret_refresh_token");
      expect(key).not.toContain("page_42");
    }
    expect(storedKeys).toContain(
      `${hashYoutubeAccountKey(secretAccountKey)}:playlist:PL_BIG`,
    );

    vi.resetModules();
    const restarted = await import("./accountPlaylistCache");
    expect(
      restarted.peekCachedYoutubePlaylist(secretAccountKey, "PL_BIG"),
    ).toBeNull();

    const restored = await restarted.readCachedYoutubePlaylist(
      secretAccountKey,
      "PL_BIG",
    );
    expect(restored?.playlist.title).toBe("Road Trip");
    expect(restored?.playlist.tracks).toHaveLength(520);
    expect(
      restarted.peekCachedYoutubePlaylist(secretAccountKey, "PL_BIG")?.playlist
        .title,
    ).toBe("Road Trip");

    const restoredList =
      await restarted.readCachedYoutubePlaylists(secretAccountKey);
    expect(restoredList?.playlists).toEqual([
      { id: "PL_BIG", title: "Road Trip", subtitle: "520 songs" },
    ]);

    await restarted.clearYoutubePlaylistCache(secretAccountKey);

    vi.resetModules();
    const afterScopedClear = await import("./accountPlaylistCache");
    expect(
      await afterScopedClear.readCachedYoutubePlaylist(
        secretAccountKey,
        "PL_BIG",
      ),
    ).toBeNull();
    expect(
      (
        await afterScopedClear.readCachedYoutubePlaylist(
          otherAccountKey,
          "PL_OTHER",
        )
      )?.playlist.title,
    ).toBe("Other Account");
  });

  it("evicts expired entries past the max age", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-01-01T00:00:00Z"));
    await writeCachedYoutubePlaylist("acc_ttl:", makePlaylist("LM", 4));
    expect(peekCachedYoutubePlaylist("acc_ttl:", "LM")).not.toBeNull();

    vi.advanceTimersByTime(15 * 24 * 60 * 60 * 1000);
    expect(peekCachedYoutubePlaylist("acc_ttl:", "LM")).toBeNull();
    expect(await readCachedYoutubePlaylist("acc_ttl:", "LM")).toBeNull();
  });

  it("detects playlist metadata, cover, count, and track ID changes accurately", () => {
    const base = makePlaylist("LM", 3, {
      title: "Favorites",
      author: "Alice",
      cover: { url: "https://example.com/a.jpg", width: 400, height: 400 },
    });
    const identical = structuredClone(base);
    expect(hasYoutubePlaylistChanged(base, identical)).toBe(false);

    expect(
      hasYoutubePlaylistChanged(base, { ...identical, title: "Favorites 2" }),
    ).toBe(true);
    expect(
      hasYoutubePlaylistChanged(base, {
        ...identical,
        cover: { url: "https://example.com/b.jpg", width: 400, height: 400 },
      }),
    ).toBe(true);
    expect(
      hasYoutubePlaylistChanged(base, {
        ...identical,
        tracks: identical.tracks.slice(0, 2),
      }),
    ).toBe(true);
    expect(
      hasYoutubePlaylistChanged(base, {
        ...identical,
        tracks: [
          identical.tracks[0],
          { ...identical.tracks[1], id: "vid_different" },
          identical.tracks[2],
        ],
      }),
    ).toBe(true);
    expect(
      hasYoutubePlaylistChanged(base, {
        ...identical,
        tracks: [identical.tracks[1], identical.tracks[0], identical.tracks[2]],
      }),
    ).toBe(true);

    const lists: YoutubeAccountPlaylist[] = [
      { id: "LM", title: "Liked Music", subtitle: "500 songs" },
    ];
    expect(haveYoutubePlaylistsChanged(lists, structuredClone(lists))).toBe(
      false,
    );
    expect(
      haveYoutubePlaylistsChanged(lists, [
        { id: "LM", title: "Liked Music", subtitle: "501 songs" },
      ]),
    ).toBe(true);
  });

  it("clears cached playlists when signing out or switching YouTube brand account", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(null)),
    );
    localStorage.clear();
    localStorage.setItem(
      "liner_youtube_tv_session",
      JSON.stringify({
        accessToken: "at_1",
        refreshToken: "rt_auth_test",
        tokenType: "Bearer",
        expiresAt: Date.now() + 3_600_000,
      }),
    );

    vi.resetModules();
    const auth = await import("../auth/youtubeAuthSession");
    const cache = await import("./accountPlaylistCache");

    const primaryKey = auth.getYoutubeSessionKey();
    expect(primaryKey).toBe("rt_auth_test:");
    await cache.writeCachedYoutubePlaylist(
      primaryKey!,
      makePlaylist("LM", 5, { title: "Primary Likes" }),
    );

    auth.selectYoutubePageId("brand_channel_99");
    await Promise.resolve();
    expect(await cache.readCachedYoutubePlaylist(primaryKey!, "LM")).toBeNull();

    const brandKey = auth.getYoutubeSessionKey();
    expect(brandKey).toBe("rt_auth_test:brand_channel_99");
    await cache.writeCachedYoutubePlaylist(
      brandKey!,
      makePlaylist("LM", 2, { title: "Brand Likes" }),
    );
    expect(
      (await cache.readCachedYoutubePlaylist(brandKey!, "LM"))?.playlist.title,
    ).toBe("Brand Likes");

    await auth.signOutYoutube();
    expect(await cache.readCachedYoutubePlaylist(brandKey!, "LM")).toBeNull();
  });

  it("caps stored entries and evicts the oldest playlists in IndexedDB", async () => {
    vi.useFakeTimers();
    const idb = createFakeIndexedDb();
    vi.stubGlobal("indexedDB", idb.fakeIdb);

    vi.resetModules();
    const cache = await import("./accountPlaylistCache");

    for (let i = 0; i < 65; i += 1) {
      vi.setSystemTime(new Date(1_700_000_000_000 + i * 1000));
      await cache.writeCachedYoutubePlaylist(
        "rt_lru_user:",
        makePlaylist(`PL_${i}`, 2),
      );
    }

    expect(idb.entries().size).toBe(60);
    expect(
      await cache.readCachedYoutubePlaylist("rt_lru_user:", "PL_0"),
    ).toBeNull();
    expect(
      await cache.readCachedYoutubePlaylist("rt_lru_user:", "PL_4"),
    ).toBeNull();
    expect(
      (await cache.readCachedYoutubePlaylist("rt_lru_user:", "PL_5"))?.playlist
        .id,
    ).toBe("PL_5");
    expect(
      (await cache.readCachedYoutubePlaylist("rt_lru_user:", "PL_64"))?.playlist
        .id,
    ).toBe("PL_64");
  });
});
