// @vitest-environment jsdom
import { act } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createRoot, type Root } from "react-dom/client";
import type { CatalogPlaylistDetails } from "@/shared/contracts";
import { queryCache } from "@/shared/cache/queryCache";
import {
  clearYoutubePlaylistCache,
  readCachedYoutubePlaylist,
  writeCachedYoutubePlaylist,
} from "@/shared/youtube/account/accountPlaylistCache";

(
  globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

const mocks = vi.hoisted(() => {
  let sessionKey: string | null = "rt_account_a:";
  const listeners = new Set<() => void>();
  return {
    getPlaylist: vi.fn(),
    getAlbum: vi.fn(),
    getDailyMixes: vi.fn(),
    fetchYoutubeAccountPlaylist: vi.fn(),
    rememberAccountPlaylistIds: vi.fn(),
    getSessionKey: () => sessionKey,
    setSessionKey: (next: string | null) => {
      sessionKey = next;
      for (const listener of listeners) listener();
    },
    onAuthChanged: (listener: () => void) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
});

vi.mock("@/shared/api", () => ({
  api: {
    getPlaylist: mocks.getPlaylist,
    getAlbum: mocks.getAlbum,
    getDailyMixes: mocks.getDailyMixes,
  },
  mediaUrl: (url: string) => url,
  toClientTrack: (track: {
    id: string;
    title: string;
    artists: { id: string | null; name: string }[];
    durationMs: number | null;
    cover?: { url: string };
  }) => ({
    id: track.id,
    title: track.title,
    artists: track.artists.map((artist) => artist.name).join(", "),
    artistList: track.artists,
    durationMs: track.durationMs ?? 0,
    coverUrl: track.cover?.url ?? "",
  }),
}));

vi.mock("@/shared/youtube", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/shared/youtube")>();
  return {
    ...actual,
    fetchYoutubeAccountPlaylist: mocks.fetchYoutubeAccountPlaylist,
    getYoutubeSessionKey: mocks.getSessionKey,
    onYoutubeAuthChanged: mocks.onAuthChanged,
    rememberAccountPlaylistIds: mocks.rememberAccountPlaylistIds,
  };
});

import { prefetchCollection, useCollection } from "./useCollection";

function makePlaylist(
  id: string,
  count: number,
  overrides: Partial<CatalogPlaylistDetails> = {},
): CatalogPlaylistDetails {
  const tracks = Array.from({ length: count }, (_, index) => ({
    id: `yt_${index}`,
    title: `Song ${index}`,
    artists: [{ id: null, name: `Artist ${index}` }],
    durationMs: 200_000,
    cover: {
      url: `https://example.com/cover_${index}.jpg`,
      width: 300,
      height: 300,
    },
  }));
  return {
    type: "playlist",
    id,
    title: "Liked Music",
    author: "Tester",
    cover: {
      url: "https://example.com/playlist_v1.jpg",
      width: 300,
      height: 300,
    },
    trackCount: tracks.length,
    tracks,
    ...overrides,
  };
}

let firstRender: ReturnType<typeof useCollection> | null = null;
let latest: ReturnType<typeof useCollection> | null = null;
let renderCount = 0;

function Probe({ type, id }: { type: string; id: string }) {
  const state = useCollection(type, id);
  renderCount += 1;
  firstRender ??= state;
  latest = state;
  return null;
}

describe("useCollection stale-while-revalidate for linked YouTube playlists", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(async () => {
    queryCache.clear();
    await clearYoutubePlaylistCache();
    mocks.setSessionKey("rt_account_a:");
    mocks.getPlaylist.mockReset();
    mocks.getAlbum.mockReset();
    mocks.getDailyMixes.mockReset();
    mocks.fetchYoutubeAccountPlaylist.mockReset();
    mocks.rememberAccountPlaylistIds.mockReset();
    firstRender = null;
    latest = null;
    renderCount = 0;
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(async () => {
    act(() => root.unmount());
    container.remove();
    queryCache.clear();
    await clearYoutubePlaylistCache();
  });

  it("displays a cached 550-track YouTube playlist immediately and updates when background refresh differs", async () => {
    const cached = makePlaylist("LM", 550);
    await writeCachedYoutubePlaylist("rt_account_a:", cached);

    let resolveRefresh!: (playlist: CatalogPlaylistDetails | null) => void;
    mocks.fetchYoutubeAccountPlaylist.mockImplementation(
      () =>
        new Promise<CatalogPlaylistDetails | null>((resolve) => {
          resolveRefresh = resolve;
        }),
    );

    await act(async () => {
      root.render(<Probe type="playlist" id="LM" />);
    });

    expect(firstRender?.loading).toBe(false);
    expect(firstRender?.data?.tracks).toHaveLength(550);
    expect(firstRender?.data?.title).toBe("Liked Music");
    expect(mocks.getPlaylist).not.toHaveBeenCalled();
    expect(mocks.fetchYoutubeAccountPlaylist).toHaveBeenCalledTimes(1);
    expect(mocks.fetchYoutubeAccountPlaylist).toHaveBeenCalledWith("LM");

    const updated = makePlaylist("LM", 551, {
      title: "Liked Music Updated",
      cover: {
        url: "https://example.com/playlist_v2.jpg",
        width: 300,
        height: 300,
      },
    });

    await act(async () => {
      resolveRefresh(updated);
      await Promise.resolve();
    });

    expect(latest?.loading).toBe(false);
    expect(latest?.data?.tracks).toHaveLength(551);
    expect(latest?.data?.title).toBe("Liked Music Updated");
    expect(latest?.data?.coverUrl).toBe("https://example.com/playlist_v2.jpg");

    const persisted = await readCachedYoutubePlaylist("rt_account_a:", "LM");
    expect(persisted?.playlist.tracks).toHaveLength(551);
    expect(persisted?.playlist.title).toBe("Liked Music Updated");
  });

  it("updates when track IDs change with the same track count and avoids redundant updates when unchanged", async () => {
    const base = makePlaylist("PL_SAME_LEN", 4);
    const initialWrite = await writeCachedYoutubePlaylist(
      "rt_account_a:",
      base,
    );

    mocks.fetchYoutubeAccountPlaylist.mockResolvedValueOnce(
      structuredClone(base),
    );

    await act(async () => {
      root.render(<Probe type="playlist" id="PL_SAME_LEN" />);
    });

    const dataAfterUnchanged = latest?.data;
    const rendersAfterUnchanged = renderCount;
    expect(dataAfterUnchanged?.tracks.map((t) => t.id)).toEqual([
      "yt_0",
      "yt_1",
      "yt_2",
      "yt_3",
    ]);
    expect(
      (await readCachedYoutubePlaylist("rt_account_a:", "PL_SAME_LEN"))
        ?.updatedAt,
    ).toBe(initialWrite?.updatedAt);
    expect(renderCount).toBe(rendersAfterUnchanged);

    queryCache.clear();
    const swapped = makePlaylist("PL_SAME_LEN", 4);
    swapped.tracks[2] = { ...swapped.tracks[2], id: "yt_replaced" };
    mocks.fetchYoutubeAccountPlaylist.mockResolvedValueOnce(swapped);

    act(() => root.unmount());
    root = createRoot(container);
    firstRender = null;
    await act(async () => {
      root.render(<Probe type="playlist" id="PL_SAME_LEN" />);
    });

    expect(latest?.data?.tracks[2].id).toBe("yt_replaced");
    expect(
      (await readCachedYoutubePlaylist("rt_account_a:", "PL_SAME_LEN"))
        ?.playlist.tracks[2].id,
    ).toBe("yt_replaced");
  });

  it("keeps cached playlist visible when background refresh fails", async () => {
    await writeCachedYoutubePlaylist("rt_account_a:", makePlaylist("LM", 12));
    mocks.fetchYoutubeAccountPlaylist.mockRejectedValueOnce(
      new Error("offline"),
    );

    await act(async () => {
      root.render(<Probe type="playlist" id="LM" />);
    });

    expect(latest?.loading).toBe(false);
    expect(latest?.data?.tracks).toHaveLength(12);
  });

  it("deduplicates background refresh between prefetchCollection and useCollection", async () => {
    await writeCachedYoutubePlaylist("rt_account_a:", makePlaylist("LM", 50));
    let resolveRefresh!: (playlist: CatalogPlaylistDetails | null) => void;
    mocks.fetchYoutubeAccountPlaylist.mockImplementation(
      () =>
        new Promise<CatalogPlaylistDetails | null>((resolve) => {
          resolveRefresh = resolve;
        }),
    );

    await act(async () => {
      prefetchCollection("playlist", "LM");
      await Promise.resolve();
    });

    await act(async () => {
      root.render(<Probe type="playlist" id="LM" />);
    });

    expect(firstRender?.loading).toBe(false);
    expect(firstRender?.data?.tracks).toHaveLength(50);
    expect(mocks.fetchYoutubeAccountPlaylist).toHaveBeenCalledTimes(1);

    await act(async () => {
      resolveRefresh(makePlaylist("LM", 52));
      await Promise.resolve();
    });
    expect(latest?.data?.tracks).toHaveLength(52);
  });

  it("never leaks previous account playlist or stale refresh after switching YouTube account", async () => {
    await writeCachedYoutubePlaylist(
      "rt_account_a:",
      makePlaylist("LM", 20, { title: "Account A Likes" }),
    );
    await writeCachedYoutubePlaylist(
      "rt_account_a:brand_2",
      makePlaylist("LM", 3, { title: "Brand B Likes" }),
    );

    let resolveAccountARefresh!: (
      playlist: CatalogPlaylistDetails | null,
    ) => void;
    mocks.fetchYoutubeAccountPlaylist.mockImplementationOnce(
      () =>
        new Promise<CatalogPlaylistDetails | null>((resolve) => {
          resolveAccountARefresh = resolve;
        }),
    );
    mocks.fetchYoutubeAccountPlaylist.mockResolvedValueOnce(
      makePlaylist("LM", 3, { title: "Brand B Likes" }),
    );

    await act(async () => {
      root.render(<Probe type="playlist" id="LM" />);
    });
    expect(latest?.data?.title).toBe("Account A Likes");

    await act(async () => {
      mocks.setSessionKey("rt_account_a:brand_2");
      await Promise.resolve();
    });
    expect(latest?.data?.title).toBe("Brand B Likes");
    expect(latest?.data?.tracks).toHaveLength(3);

    await act(async () => {
      resolveAccountARefresh(
        makePlaylist("LM", 25, { title: "Late Account A Likes" }),
      );
      await Promise.resolve();
    });
    expect(latest?.data?.title).toBe("Brand B Likes");
    expect(
      (await readCachedYoutubePlaylist("rt_account_a:brand_2", "LM"))?.playlist
        .title,
    ).toBe("Brand B Likes");
  });

  it("hydrates from async persistent cache on restart and refreshes silently in background", async () => {
    const cached = makePlaylist("PL_RESTART", 510, { title: "Saved Mix" });
    await writeCachedYoutubePlaylist("rt_account_a:", cached);

    const youtubeModule = await import("@/shared/youtube");
    const peekSpy = vi
      .spyOn(youtubeModule, "peekCachedYoutubePlaylist")
      .mockReturnValue(null);

    let resolveRefresh!: (playlist: CatalogPlaylistDetails | null) => void;
    mocks.fetchYoutubeAccountPlaylist.mockImplementation(
      () =>
        new Promise<CatalogPlaylistDetails | null>((resolve) => {
          resolveRefresh = resolve;
        }),
    );

    try {
      await act(async () => {
        root.render(<Probe type="playlist" id="PL_RESTART" />);
      });

      expect(latest?.loading).toBe(false);
      expect(latest?.data?.tracks).toHaveLength(510);
      expect(latest?.data?.title).toBe("Saved Mix");
      expect(mocks.getPlaylist).not.toHaveBeenCalled();
      expect(mocks.fetchYoutubeAccountPlaylist).toHaveBeenCalledTimes(1);

      await act(async () => {
        resolveRefresh(makePlaylist("PL_RESTART", 512, { title: "Saved Mix" }));
        await Promise.resolve();
      });

      expect(latest?.data?.tracks).toHaveLength(512);
    } finally {
      peekSpy.mockRestore();
    }
  });

  it("falls back to api.getPlaylist on cold cache miss", async () => {
    mocks.getPlaylist.mockResolvedValueOnce(
      makePlaylist("PL_COLD", 2, { title: "Cold Playlist" }),
    );

    await act(async () => {
      root.render(<Probe type="playlist" id="PL_COLD" />);
    });

    expect(mocks.getPlaylist).toHaveBeenCalledWith("PL_COLD");
    expect(latest?.loading).toBe(false);
    expect(latest?.data?.title).toBe("Cold Playlist");
  });
});
