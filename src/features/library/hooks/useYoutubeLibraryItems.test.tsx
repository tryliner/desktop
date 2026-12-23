// @vitest-environment jsdom
import { act } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createRoot, type Root } from "react-dom/client";
import {
  clearYoutubePlaylistCache,
  readCachedYoutubePlaylists,
  writeCachedYoutubePlaylists,
  type YoutubeAccountPlaylist,
} from "@/shared/youtube/account/accountPlaylistCache";

(
  globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

const mocks = vi.hoisted(() => {
  let sessionKey: string | null = "rt_lib_a:";
  const listeners = new Set<() => void>();
  return {
    fetchYoutubeAccountPlaylists: vi.fn(),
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

vi.mock("@/shared/youtube", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/shared/youtube")>();
  return {
    ...actual,
    fetchYoutubeAccountPlaylists: mocks.fetchYoutubeAccountPlaylists,
    getYoutubeSessionKey: mocks.getSessionKey,
    onYoutubeAuthChanged: mocks.onAuthChanged,
    rememberAccountPlaylistIds: mocks.rememberAccountPlaylistIds,
    useYoutubePreferences: <T,>(
      selector: (state: { syncLibrary: boolean }) => T,
    ) => selector({ syncLibrary: true }),
  };
});

import { useYoutubeLibraryItems } from "./useYoutubeLibraryItems";

let firstRender: ReturnType<typeof useYoutubeLibraryItems> | null = null;
let latest: ReturnType<typeof useYoutubeLibraryItems> | null = null;

function Probe() {
  const items = useYoutubeLibraryItems();
  firstRender ??= items;
  latest = items;
  return null;
}

describe("useYoutubeLibraryItems cache and background refresh", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(async () => {
    await clearYoutubePlaylistCache();
    mocks.setSessionKey("rt_lib_a:");
    mocks.fetchYoutubeAccountPlaylists.mockReset();
    mocks.rememberAccountPlaylistIds.mockReset();
    firstRender = null;
    latest = null;
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(async () => {
    act(() => root.unmount());
    container.remove();
    await clearYoutubePlaylistCache();
  });

  it("shows cached YouTube playlists immediately and updates when background refresh changes", async () => {
    await writeCachedYoutubePlaylists("rt_lib_a:", [
      { id: "LM", title: "Liked Music", subtitle: "500 songs" },
    ]);

    let resolveRefresh!: (items: YoutubeAccountPlaylist[]) => void;
    mocks.fetchYoutubeAccountPlaylists.mockImplementation(
      () =>
        new Promise<YoutubeAccountPlaylist[]>((resolve) => {
          resolveRefresh = resolve;
        }),
    );

    await act(async () => {
      root.render(<Probe />);
    });

    expect(firstRender?.map((item) => item.title)).toEqual(["Liked Music"]);
    expect(mocks.rememberAccountPlaylistIds).toHaveBeenCalledWith(["LM"]);
    expect(mocks.fetchYoutubeAccountPlaylists).toHaveBeenCalledTimes(1);

    await act(async () => {
      resolveRefresh([
        { id: "LM", title: "Liked Music", subtitle: "505 songs" },
        { id: "PL_NEW", title: "Workout" },
      ]);
      await Promise.resolve();
    });

    expect(latest?.map((item) => item.title)).toEqual([
      "Liked Music",
      "Workout",
    ]);
    const persisted = await readCachedYoutubePlaylists("rt_lib_a:");
    expect(persisted?.playlists).toHaveLength(2);
  });

  it("clears displayed YouTube playlists immediately on sign-out", async () => {
    await writeCachedYoutubePlaylists("rt_lib_a:", [
      { id: "LM", title: "Liked Music" },
    ]);
    mocks.fetchYoutubeAccountPlaylists.mockResolvedValueOnce([
      { id: "LM", title: "Liked Music" },
    ]);

    await act(async () => {
      root.render(<Probe />);
    });
    expect(latest).toHaveLength(1);

    await act(async () => {
      mocks.setSessionKey(null);
      await Promise.resolve();
    });
    expect(latest).toEqual([]);
  });
});
