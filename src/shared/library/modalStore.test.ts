import { beforeEach, describe, expect, it } from "vitest";
import { useModalStore, type AlbumDetail } from "./modalStore";

const album: AlbumDetail = {
  id: "MPREb_x",
  title: "Album",
  artists: "Artist",
  coverUrl: "https://example.test/cover.jpg",
  trackIds: ["aaaaaaaaaaa", "bbbbbbbbbbb"],
};

beforeEach(() => useModalStore.getState().closeAddToPlaylist());

describe("add album to playlist", () => {
  it("opens the playlist picker for a whole album", () => {
    useModalStore.getState().openAddAlbumToPlaylist(album);
    const state = useModalStore.getState();
    expect(state.addToPlaylistOpen).toBe(true);
    expect(state.addToPlaylistAlbum).toEqual(album);
    expect(state.addToPlaylistTrack).toBeNull();
  });

  it("clears the album when the picker closes", () => {
    useModalStore.getState().openAddAlbumToPlaylist(album);
    useModalStore.getState().closeAddToPlaylist();
    expect(useModalStore.getState().addToPlaylistAlbum).toBeNull();
  });

  it("carries the album into the new playlist dialog", () => {
    useModalStore.getState().openCreatePlaylist(undefined, null, album);
    expect(useModalStore.getState().createPlaylistPendingAlbum).toEqual(album);
    useModalStore.getState().closeCreatePlaylist();
    expect(useModalStore.getState().createPlaylistPendingAlbum).toBeNull();
  });
});
