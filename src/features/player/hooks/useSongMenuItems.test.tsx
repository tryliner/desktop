// @vitest-environment jsdom
import React from "react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { createRoot, Root } from "react-dom/client";
import { act } from "react";
import { useSongMenuItems, SongMenuContext } from "./useSongMenuItems";
import { playerEngine } from "../engine/playerEngine";
import { useHiddenStore } from "../store/hiddenStore";
import { useSidebarPrefsStore } from "@/features/library/store/sidebarPrefsStore";
import { useShareStore } from "@/features/share/store/shareStore";
import type { DropdownMenuItem } from "@/shared/ui/DropdownMenu";

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

vi.mock("@/features/library", async () => {
  const sidebarStore = await vi.importActual<
    typeof import("@/features/library/store/sidebarPrefsStore")
  >("@/features/library/store/sidebarPrefsStore");
  return {
    usePlaylistsList: () => ({ data: { playlists: [] } }),
    useToggleTrackLike: () => vi.fn(),
    useIsTrackLiked: () => false,
    useSidebarPrefsStore: sidebarStore.useSidebarPrefsStore,
    useModalStore: {
      getState: () => ({
        openAddToPlaylist: vi.fn(),
        openRemoveFromPlaylist: vi.fn(),
        openAddToLibrary: vi.fn(),
      }),
    },
  };
});

vi.mock("@/languages", () => ({
  useTranslation: () => ({
    t: (key: string) => {
      const dict: Record<string, string> = {
        "common.start_radio": "Start station",
        "common.play_next": "Play next",
        "common.add_to_queue": "Add to queue",
        "common.like": "Like",
        "common.unlike": "Unlike",
        "common.add_to_playlist": "Add to playlist",
        "common.remove_from_playlist": "Remove from playlist",
        "common.add_to_library": "Add to library",
        "common.share": "Share",
        "common.link_copied": "Link copied",
        "library.sidebar.pin": "Pin to sidebar",
        "library.sidebar.unpin": "Unpin from sidebar",
      };
      return dict[key] || key;
    },
  }),
}));

vi.mock("@/shared/ui", () => ({
  showToast: vi.fn(),
}));

describe("useSongMenuItems", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    useSidebarPrefsStore.setState({ pinnedItems: [], pinnedPlaylistIds: [] });
    vi.clearAllMocks();
    Object.assign(navigator, {
      clipboard: {
        writeText: vi.fn().mockResolvedValue(undefined),
      },
    });
  });

  afterEach(() => {
    act(() => {
      root.unmount();
    });
    document.body.removeChild(container);
    vi.restoreAllMocks();
  });

  function renderHookHelper(ctx: SongMenuContext) {
    let result: DropdownMenuItem[] = [];
    function TestComponent() {
      result = useSongMenuItems(ctx);
      return null;
    }
    act(() => {
      root.render(<TestComponent />);
    });
    return () => result;
  }

  it("includes share item for a standard track and copies track link to clipboard", async () => {
    const getResult = renderHookHelper({
      id: "track-123",
      title: "Tarde o temprano",
      artists: "Nsqk",
      coverUrl: "https://covers.tryliner.fun/test.jpg",
    });

    const items = getResult();
    const shareItem = items.find((item) => item.id === "share");
    expect(shareItem).toBeDefined();
    expect(shareItem?.label).toBe("Share");

    act(() => {
      shareItem?.onClick?.();
    });

    expect(navigator.clipboard.writeText).toHaveBeenCalledWith(
      "https://liner.wtf/t/track-123",
    );
    await act(async () => {});
    expect(useShareStore.getState()).toMatchObject({
      open: true,
      item: {
        kind: "track",
        itemId: "track-123",
        title: "Tarde o temprano",
        subtitle: "Nsqk",
      },
    });
  });

  it("includes share item when inside a playlist with remove-from-playlist option", () => {
    const getResult = renderHookHelper({
      id: "track-456",
      title: "SANGRE !",
      artists: "Nsqk",
      coverUrl: "https://covers.tryliner.fun/test2.jpg",
      playlistId: "playlist-1",
      playlistItemId: "item-1",
    });

    const items = getResult();
    const ids = items.map((i) => i.id);
    expect(ids).toContain("share");
    expect(ids).toContain("remove-from-playlist");
    expect(ids).toContain("add-to-playlist");

    const shareItem = items.find((item) => item.id === "share");
    act(() => {
      shareItem?.onClick?.();
    });

    expect(navigator.clipboard.writeText).toHaveBeenCalledWith(
      "https://liner.wtf/t/track-456",
    );
  });

  it("includes share item for non-track entities (e.g. album)", () => {
    const getResult = renderHookHelper({
      id: "album-789",
      title: "ROY",
      artists: "Nsqk",
      coverUrl: "https://covers.tryliner.fun/album.jpg",
      searchType: "album",
    });

    const items = getResult();
    const ids = items.map((i) => i.id);
    expect(ids).toContain("add-to-library");
    expect(ids).toContain("share");

    const shareItem = items.find((item) => item.id === "share");
    act(() => {
      shareItem?.onClick?.();
    });

    expect(navigator.clipboard.writeText).toHaveBeenCalledWith(
      "https://liner.wtf/al/album-789",
    );
  });

  it.each([undefined, "playlist-1"])(
    "keeps the artist ids on tracks it plays or queues (playlist %s)",
    (playlistId) => {
      const artist = {
        artistId: "artist-1",
        artistList: [
          { id: "artist-1", name: "Nsqk" },
          { id: "artist-2", name: "Roy" },
        ],
      };
      const actions = {
        "start-radio": vi
          .spyOn(playerEngine, "startRadioStation")
          .mockResolvedValue(undefined),
        "play-next": vi
          .spyOn(playerEngine, "playNext")
          .mockReturnValue(undefined),
        "add-to-queue": vi
          .spyOn(playerEngine, "addToQueue")
          .mockReturnValue(undefined),
      };
      const items = renderHookHelper({
        id: "track-123",
        title: "Tarde o temprano",
        artists: "Nsqk, Roy",
        ...artist,
        coverUrl: "",
        playlistId,
      })();

      for (const [id, action] of Object.entries(actions)) {
        act(() => items.find((item) => item.id === id)?.onClick?.());
        expect(action).toHaveBeenCalledExactlyOnceWith(
          expect.objectContaining({ id: "track-123", ...artist }),
        );
      }
    },
  );

  it("adds a remove-from-queue entry only for queue rows", () => {
    const onRemoveFromQueue = vi.fn();
    const entry = renderHookHelper({
      id: "t1",
      title: "Demo",
      artists: "Me",
      coverUrl: "",
      onRemoveFromQueue,
    })().find((item) => item.id === "remove-from-queue");
    expect(entry?.label).toBe("common.remove_from_queue");
    expect(entry?.danger).toBe(true);
    act(() => entry?.onClick?.());
    expect(onRemoveFromQueue).toHaveBeenCalledTimes(1);

    const elsewhere = renderHookHelper({
      id: "t1",
      title: "Demo",
      artists: "Me",
      coverUrl: "",
    })();
    expect(elsewhere.map((item) => item.id)).not.toContain("remove-from-queue");
  });

  it("offers hiding the song and the artist separately when signed in", () => {
    useHiddenStore.setState({ userId: "user-1", items: [] });
    const getResult = renderHookHelper({
      id: "track-123",
      title: "Tarde o temprano",
      artists: "Nsqk",
      coverUrl: "https://covers.tryliner.fun/test.jpg",
    });

    const ids = getResult().map((item) => item.id);
    expect(ids).toContain("hide-song");
    expect(ids).toContain("hide-artist");
    useHiddenStore.setState({ userId: null, items: [] });
  });

  it("pins and unpins tracks, albums, and artists in sidebarPrefsStore", () => {
    const getTrackItems = renderHookHelper({
      id: "track-pin-1",
      title: "Tarde o temprano",
      artists: "Nsqk",
      artistId: "artist-1",
      coverUrl: "https://covers.tryliner.fun/test.jpg",
      durationMs: 185_000,
    });

    const pinTrack = getTrackItems().find(
      (item) => item.id === "pin-to-sidebar",
    );
    expect(pinTrack?.label).toBe("Pin to sidebar");

    act(() => {
      pinTrack?.onClick();
    });
    expect(useSidebarPrefsStore.getState().pinnedItems).toEqual([
      {
        key: "track:track-pin-1",
        kind: "track",
        id: "track-pin-1",
        title: "Tarde o temprano",
        subtitle: "Nsqk",
        artistId: "artist-1",
        coverUrl: "https://covers.tryliner.fun/test.jpg",
        durationMs: 185_000,
      },
    ]);

    const unpinTrack = getTrackItems().find(
      (item) => item.id === "unpin-from-sidebar",
    );
    expect(unpinTrack?.label).toBe("Unpin from sidebar");

    act(() => {
      unpinTrack?.onClick();
    });
    expect(useSidebarPrefsStore.getState().pinnedItems).toEqual([]);

    const getAlbumItems = renderHookHelper({
      id: "album-pin-1",
      title: "ROY",
      artists: "Nsqk",
      coverUrl: "https://covers.tryliner.fun/album.jpg",
      searchType: "album",
    });
    act(() => {
      getAlbumItems()
        .find((item) => item.id === "pin-to-sidebar")
        ?.onClick();
    });
    expect(
      useSidebarPrefsStore.getState().isItemPinned("album", "album-pin-1"),
    ).toBe(true);

    const getArtistItems = renderHookHelper({
      id: "artist-pin-1",
      title: "Nsqk",
      artists: "",
      coverUrl: "https://covers.tryliner.fun/artist.jpg",
      searchType: "artist",
    });
    act(() => {
      getArtistItems()
        .find((item) => item.id === "pin-to-sidebar")
        ?.onClick();
    });
    expect(
      useSidebarPrefsStore.getState().isItemPinned("artist", "artist-pin-1"),
    ).toBe(true);
  });

  it("keeps pin-to-sidebar available for local tracks", () => {
    const items = renderHookHelper({
      id: "local:abc123",
      title: "Local Demo",
      artists: "Local Artist",
      coverUrl: "liner-local://cover/abc123",
      durationMs: 90_000,
    })();
    expect(items.map((item) => item.id)).toContain("pin-to-sidebar");
  });
});
