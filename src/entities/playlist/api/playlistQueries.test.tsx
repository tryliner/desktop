// @vitest-environment jsdom
import React from "react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { createRoot, Root } from "react-dom/client";
import { act } from "react";
import { notifyManager } from "@tanstack/react-query";
import {
  applyPlaylistVisibility,
  playlistKeys,
  refreshPlaylists,
  usePlaylist,
  usePlaylistsList,
} from "./playlistQueries";
import { api } from "@/shared/api";
import { queryClient } from "@/shared/cache/queryClient";

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
notifyManager.setScheduler((callback) => callback());

const auth = vi.hoisted(() => ({
  session: null as unknown,
  listeners: new Set<() => void>(),
}));

vi.mock("@/shared/api/auth-session", () => ({
  getAuthSession: () => auth.session,
  subscribeAuthSession: (listener: () => void) => {
    auth.listeners.add(listener);
    return () => auth.listeners.delete(listener);
  },
}));

vi.mock("@/shared/api", () => ({
  api: {
    readUserPlaylist: vi.fn(),
    listPlaylists: vi.fn(),
  },
  mediaUrl: (url: string) => url,
  toClientTrack: (track: any) => ({
    id: track.id,
    title: track.title,
    artists: "",
    coverUrl: track.cover?.url ?? "",
    durationMs: track.durationMs || 0,
    playCount: 0,
  }),
}));

const playlist = {
  id: "pl1",
  ownerId: "u1",
  title: "Big",
  description: null,
  isPublic: false,
  revision: 3,
  trackCount: 300,
  durationMs: 300000,
  coverUrl: null,
  coverUrls: [],
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-02T00:00:00.000Z",
};

const owner = { id: "u1", username: "u", displayName: null, avatarUrl: null };

function items(count: number) {
  return Array.from({ length: count }, (_, i) => ({
    id: `item-${i}`,
    addedAt: "2026-01-01T00:00:00.000Z",
    track: {
      id: `t${i}`,
      title: `Song ${i}`,
      artists: [{ id: null, name: "Artist" }],
      durationMs: 1000,
      cover: { url: `https://img/${i % 5}`, width: null, height: null },
    },
  }));
}

// a read of `count` items of a playlist of `total`, as readUserPlaylist answers
function read(count: number, total: number, etag?: string) {
  return {
    notModified: false,
    ...(etag ? { etag } : {}),
    playlist: { ...playlist, trackCount: total, durationMs: total * 1000 },
    owner,
    items: items(count),
    nextCursor: count < total ? "next" : null,
  };
}

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((r) => (resolve = r));
  return { promise, resolve };
}

const detailKey = playlistKeys.detail("u1", "pl1");

function cachedDetail() {
  return queryClient.getQueryData<{ detail: any; etag?: string }>(detailKey);
}

beforeEach(() => {
  auth.session = { accessToken: "test-token", user: { id: "u1" } };
  queryClient.clear();
  localStorage.clear();
});

const flush = () =>
  act(async () => {
    await new Promise((r) => setTimeout(r, 0));
  });

describe("usePlaylist", () => {
  let container: HTMLDivElement;
  let root: Root;
  let result: ReturnType<typeof usePlaylist> | undefined;

  function Probe({ id }: { id: string }) {
    result = usePlaylist(id);
    return null;
  }

  beforeEach(() => {
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    vi.clearAllMocks();
    result = undefined;
  });

  afterEach(() => {
    act(() => root.unmount());
    document.body.removeChild(container);
  });

  it("shows the first page while the full list is still loading, then swaps in the full list", async () => {
    const full = deferred<any>();
    (api.readUserPlaylist as any).mockImplementation(
      (_id: string, options: { limit?: number }) =>
        options.limit ? Promise.resolve(read(100, 300)) : full.promise,
    );

    act(() => root.render(<Probe id="pl1" />));
    await flush();

    expect(api.readUserPlaylist).toHaveBeenCalledWith("pl1", { limit: 100 });
    expect(api.readUserPlaylist).toHaveBeenCalledWith("pl1", {
      etag: undefined,
    });
    expect(result?.isLoading).toBe(false);
    expect(result?.data?.partial).toBe(true);
    expect(result?.data?.tracks).toHaveLength(100);
    expect(result?.data?.trackCount).toBe(300);
    expect(result?.data?.durationMs).toBe(300000);

    await act(async () => {
      full.resolve(read(300, 300, '"pl-pl1-3"'));
    });

    expect(result?.data?.partial).toBeUndefined();
    expect(result?.data?.tracks).toHaveLength(300);
    expect(result?.data?.coverUrls).toEqual([
      "https://img/0",
      "https://img/1",
      "https://img/2",
      "https://img/3",
    ]);
    expect(cachedDetail()?.etag).toBe('"pl-pl1-3"');
  });

  it("ignores a first page that lands after the full list", async () => {
    const first = deferred<any>();
    (api.readUserPlaylist as any).mockImplementation(
      (_id: string, options: { limit?: number }) =>
        options.limit
          ? first.promise
          : Promise.resolve(read(300, 300, '"pl-pl1-3"')),
    );

    act(() => root.render(<Probe id="pl1" />));
    await flush();
    expect(result?.data?.tracks).toHaveLength(300);

    await act(async () => {
      first.resolve(read(100, 300));
    });
    expect(result?.data?.tracks).toHaveLength(300);
  });

  it("revisits from cache and only revalidates with the stored etag", async () => {
    (api.readUserPlaylist as any).mockResolvedValue(read(3, 3, '"pl-pl1-3"'));
    act(() => root.render(<Probe id="pl1" />));
    await flush();
    act(() => root.unmount());

    vi.clearAllMocks();
    (api.readUserPlaylist as any).mockResolvedValue({ notModified: true });
    root = createRoot(container);
    act(() => root.render(<Probe id="pl1" />));

    expect(result?.isLoading).toBe(false);
    expect(result?.data?.tracks).toHaveLength(3);
    await flush();

    expect(api.readUserPlaylist).toHaveBeenCalledTimes(1);
    expect(api.readUserPlaylist).toHaveBeenCalledWith("pl1", {
      etag: '"pl-pl1-3"',
    });
    expect(result?.data?.tracks).toHaveLength(3);
  });
});

describe("usePlaylist of a playlist that turned private", () => {
  it("drops the cached copy when the server answers not found", async () => {
    let result: ReturnType<typeof usePlaylist> | undefined;
    function Probe() {
      result = usePlaylist("pl1");
      return null;
    }
    (api.readUserPlaylist as any).mockResolvedValue(read(3, 3, '"pl-pl1-3"'));
    const container = document.createElement("div");
    let root = createRoot(container);
    act(() => root.render(<Probe />));
    await flush();
    expect(result?.data?.ownerId).toBe("u1");
    act(() => root.unmount());

    (api.readUserPlaylist as any).mockRejectedValue({ status: 404 });
    root = createRoot(container);
    act(() => root.render(<Probe />));
    await flush();

    expect(result?.data).toBeNull();
    expect(cachedDetail()?.detail).toBeNull();
    expect(cachedDetail()?.etag).toBeUndefined();
    act(() => root.unmount());
  });
});

describe("usePlaylistsList", () => {
  it("takes track counts and covers from the list", async () => {
    (api.listPlaylists as any).mockResolvedValue({
      items: [
        {
          ...playlist,
          trackCount: 42,
          coverUrls: ["https://img/a", "https://img/b"],
        },
      ],
    });
    const container = document.createElement("div");
    const root = createRoot(container);
    let state: ReturnType<typeof usePlaylistsList> | undefined;
    function Probe() {
      state = usePlaylistsList();
      return null;
    }

    act(() => root.render(<Probe />));
    await flush();

    expect(state?.data.playlists[0]).toMatchObject({
      trackCount: 42,
      coverUrl: "https://img/a",
      coverUrls: ["https://img/a", "https://img/b"],
      isPublic: false,
    });
    act(() => root.unmount());
  });

  it("shows the owner's own cover instead of the track mosaic", async () => {
    const fresh = { usePlaylistsList };
    const freshApi = api;
    (freshApi.listPlaylists as any).mockReset().mockResolvedValue({
      items: [
        {
          ...playlist,
          coverUrl: "https://covers/p/own.webp",
          coverUrls: ["https://img/a", "https://img/b"],
        },
      ],
    });
    const container = document.createElement("div");
    const root = createRoot(container);
    let state: ReturnType<typeof fresh.usePlaylistsList> | undefined;
    function Probe() {
      state = fresh.usePlaylistsList();
      return null;
    }
    act(() => root.render(<Probe />));
    await flush();

    expect(state?.data.playlists[0]).toMatchObject({
      coverUrl: "https://covers/p/own.webp",
      coverUrls: ["https://covers/p/own.webp"],
      customCover: true,
    });
    act(() => root.unmount());
  });

  it("shows a visibility change in the list and the cached details at once", async () => {
    (api.listPlaylists as any).mockResolvedValue({ items: [playlist] });
    queryClient.setQueryData(detailKey, {
      detail: { id: "pl1", isPublic: false },
    });
    const container = document.createElement("div");
    const root = createRoot(container);
    let state: ReturnType<typeof usePlaylistsList> | undefined;
    function Probe() {
      state = usePlaylistsList();
      return null;
    }

    act(() => root.render(<Probe />));
    await flush();
    act(() => applyPlaylistVisibility("pl1", true));

    expect(state?.data.playlists[0]?.isPublic).toBe(true);
    expect(cachedDetail()?.detail?.isPublic).toBe(true);
    act(() => root.unmount());
  });
});

describe("usePlaylistsList after a failed first load", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("does not stay empty: it retries by itself and shows the playlists", async () => {
    vi.useFakeTimers();
    const fresh = { usePlaylistsList };
    const freshApi = api;
    (freshApi.listPlaylists as any)
      .mockReset()
      .mockRejectedValueOnce(new Error("edge challenge cancelled"))
      .mockResolvedValue({ items: [playlist] });
    const container = document.createElement("div");
    const root = createRoot(container);
    let state: { data: { playlists: unknown[] }; error: unknown } | undefined;
    function Probe() {
      state = fresh.usePlaylistsList();
      return null;
    }

    await act(async () => {
      root.render(<Probe />);
      await vi.advanceTimersByTimeAsync(0);
    });
    expect(state?.data.playlists).toHaveLength(0);
    expect(state?.error).toBeTruthy();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(5_000);
    });

    expect(freshApi.listPlaylists).toHaveBeenCalledTimes(2);
    expect(state?.data.playlists).toHaveLength(1);
    act(() => root.unmount());
  });
});

describe("usePlaylistsList with a saved copy", () => {
  it("shows the saved playlists at once, then the server's answer", async () => {
    localStorage.setItem(
      "liner_playlists_list_v1",
      JSON.stringify({
        userId: "u1",
        list: { playlists: [{ ...playlist, title: "Saved" }], total: 1 },
      }),
    );
    const fresh = { usePlaylistsList };
    const freshApi = api;
    (freshApi.listPlaylists as any)
      .mockReset()
      .mockResolvedValue({ items: [{ ...playlist, title: "From server" }] });
    const container = document.createElement("div");
    const root = createRoot(container);
    const titles: string[] = [];
    function Probe() {
      const state = fresh.usePlaylistsList();
      titles.push(String(state.data.playlists[0]?.title ?? ""));
      return null;
    }

    act(() => root.render(<Probe />));
    expect(titles[0]).toBe("Saved");
    await flush();

    expect(titles.at(-1)).toBe("From server");
    expect(
      JSON.parse(localStorage.getItem("liner_playlists_list_v1") ?? "{}").list
        .playlists[0].title,
    ).toBe("From server");
    act(() => root.unmount());
    localStorage.clear();
  });

  it("does not show another account's saved playlists", async () => {
    localStorage.setItem(
      "liner_playlists_list_v1",
      JSON.stringify({
        userId: "someone-else",
        list: { playlists: [{ ...playlist, title: "Not mine" }], total: 1 },
      }),
    );
    const fresh = { usePlaylistsList };
    const freshApi = api;
    (freshApi.listPlaylists as any)
      .mockReset()
      .mockReturnValue(new Promise(() => undefined));
    const container = document.createElement("div");
    const root = createRoot(container);
    let first: unknown[] | undefined;
    function Probe() {
      const state = fresh.usePlaylistsList();
      first ??= state.data.playlists;
      return null;
    }

    act(() => root.render(<Probe />));
    expect(first).toHaveLength(0);
    act(() => root.unmount());
    localStorage.clear();
  });
});

describe("usePlaylistsList and the session", () => {
  it("asks the server again when the library changes", async () => {
    (api.listPlaylists as any)
      .mockReset()
      .mockResolvedValue({ items: [playlist] });
    const container = document.createElement("div");
    const root = createRoot(container);
    function Probe() {
      usePlaylistsList();
      return null;
    }
    act(() => root.render(<Probe />));
    await flush();
    expect(api.listPlaylists).toHaveBeenCalledTimes(1);

    await act(async () => {
      await refreshPlaylists();
    });
    expect(api.listPlaylists).toHaveBeenCalledTimes(2);
    act(() => root.unmount());
  });

  it("forgets the saved playlists when the session ends", async () => {
    (api.listPlaylists as any)
      .mockReset()
      .mockResolvedValue({ items: [playlist] });
    const container = document.createElement("div");
    const root = createRoot(container);
    let state: ReturnType<typeof usePlaylistsList> | undefined;
    function Probe() {
      state = usePlaylistsList();
      return null;
    }
    act(() => root.render(<Probe />));
    await flush();
    expect(state?.data.playlists).toHaveLength(1);
    expect(localStorage.getItem("liner_playlists_list_v1")).not.toBeNull();

    act(() => {
      auth.session = null;
      auth.listeners.forEach((listener) => listener());
    });

    expect(state?.data.playlists).toHaveLength(0);
    expect(localStorage.getItem("liner_playlists_list_v1")).toBeNull();
    expect(queryClient.getQueryData(playlistKeys.list("u1"))).toBeUndefined();
    act(() => root.unmount());
  });
});
