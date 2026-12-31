// @vitest-environment jsdom
import React from "react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { createRoot, Root } from "react-dom/client";
import { act } from "react";
import { MemoryRouter, useLocation } from "react-router-dom";
import { useSongMenuItems, SongMenuContext } from "./useSongMenuItems";
import { playerEngine } from "../engine/playerEngine";
import { useHiddenStore } from "../store/hiddenStore";
import { usePlayerStore } from "../store/playerStore";
import { useShareStore } from "@/features/share/store/shareStore";
import type { DropdownMenuItem } from "@/shared/ui/DropdownMenu";

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

const closeSearchMock = vi.fn();

vi.mock("@/features/library", () => ({
  usePlaylistsList: () => ({ data: { playlists: [] } }),
  useToggleTrackLike: () => vi.fn(),
  useIsTrackLiked: () => false,
  useModalStore: {
    getState: () => ({
      openAddToPlaylist: vi.fn(),
      openRemoveFromPlaylist: vi.fn(),
      openAddToLibrary: vi.fn(),
      closeSearch: closeSearchMock,
    }),
  },
}));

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
        "common.go_to_album": "Go to album",
        "common.remove_from_playlist": "Remove from playlist",
        "common.add_to_library": "Add to library",
        "common.share": "Share",
        "common.link_copied": "Link copied",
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

  function renderInRouter(ctx: SongMenuContext, initialEntry = "/") {
    let result: DropdownMenuItem[] = [];
    let currentLocation = { pathname: "", search: "", state: null as unknown };
    function TestComponent() {
      const location = useLocation();
      currentLocation = {
        pathname: location.pathname,
        search: location.search,
        state: location.state,
      };
      result = useSongMenuItems(ctx);
      return null;
    }
    act(() => {
      root.render(
        <MemoryRouter key={initialEntry} initialEntries={[initialEntry]}>
          <TestComponent />
        </MemoryRouter>,
      );
    });
    return {
      getItems: () => result,
      getLocation: () => currentLocation,
    };
  }

  it("includes go-to-album for tracks with albumId and navigates to the album page", () => {
    usePlayerStore.setState({ fullscreen: true });
    const onBeforeNavigate = vi.fn();
    const { getItems, getLocation } = renderInRouter({
      id: "track-1",
      title: "Blinding Lights",
      artists: "The Weeknd",
      albumId: "MPREb_after_hours",
      albumTitle: "After Hours",
      coverUrl: "https://example.test/cover.jpg",
      onBeforeNavigate,
    });

    const goToAlbum = getItems().find((item) => item.id === "go-to-album");
    expect(goToAlbum).toBeDefined();
    expect(goToAlbum?.label).toBe("Go to album");

    act(() => {
      goToAlbum?.onClick?.();
    });

    expect(onBeforeNavigate).toHaveBeenCalledTimes(1);
    expect(closeSearchMock).toHaveBeenCalledTimes(1);
    expect(usePlayerStore.getState().fullscreen).toBe(false);
    expect(getLocation().pathname).toBe("/collection");
    expect(getLocation().search).toBe("?type=album&id=MPREb_after_hours");
    expect(getLocation().state).toEqual({
      collectionPreview: {
        coverUrl: "https://example.test/cover.jpg",
        title: "After Hours",
        subtitle: "The Weeknd",
      },
    });
  });

  it("includes go-to-album inside playlist track menus when albumId is present", () => {
    const { getItems } = renderInRouter({
      id: "track-2",
      title: "Save Your Tears",
      artists: "The Weeknd",
      albumId: "MPREb_after_hours",
      albumTitle: "After Hours",
      coverUrl: "",
      playlistId: "pl-1",
      playlistItemId: "item-1",
    });

    expect(getItems().map((item) => item.id)).toContain("go-to-album");
  });

  it("omits go-to-album when albumId is missing, track is local, or item is not a track", () => {
    const withoutAlbum = renderInRouter({
      id: "track-3",
      title: "Loose Single",
      artists: "Artist",
      coverUrl: "",
    });
    expect(withoutAlbum.getItems().map((i) => i.id)).not.toContain(
      "go-to-album",
    );

    const localTrack = renderInRouter({
      id: "local:abc123",
      title: "Local Track",
      artists: "Artist",
      albumId: "MPREb_after_hours",
      coverUrl: "",
    });
    expect(localTrack.getItems().map((i) => i.id)).not.toContain("go-to-album");

    const albumEntity = renderInRouter({
      id: "MPREb_after_hours",
      title: "After Hours",
      artists: "The Weeknd",
      albumId: "MPREb_after_hours",
      coverUrl: "",
      searchType: "album",
    });
    expect(albumEntity.getItems().map((i) => i.id)).not.toContain(
      "go-to-album",
    );
  });

  it("hides go-to-album only when already viewing that exact album", () => {
    const sameAlbum = renderInRouter(
      {
        id: "track-4",
        title: "Heartless",
        artists: "The Weeknd",
        albumId: "MPREb_after_hours",
        coverUrl: "",
      },
      "/collection?type=album&id=MPREb_after_hours",
    );
    expect(sameAlbum.getItems().map((i) => i.id)).not.toContain("go-to-album");

    const otherAlbum = renderInRouter(
      {
        id: "track-4",
        title: "Heartless",
        artists: "The Weeknd",
        albumId: "MPREb_after_hours",
        coverUrl: "",
      },
      "/collection?type=album&id=MPREb_dawn_fm",
    );
    expect(otherAlbum.getItems().map((i) => i.id)).toContain("go-to-album");

    const onPlaylist = renderInRouter(
      {
        id: "track-4",
        title: "Heartless",
        artists: "The Weeknd",
        albumId: "MPREb_after_hours",
        coverUrl: "",
      },
      "/collection?type=playlist&id=PL_123",
    );
    expect(onPlaylist.getItems().map((i) => i.id)).toContain("go-to-album");
  });
});
