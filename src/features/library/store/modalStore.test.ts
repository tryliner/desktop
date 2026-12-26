import { beforeEach, describe, expect, it } from "vitest";
import type { Track } from "@/shared/types";
import { useModalStore, type AlbumDetail } from "./modalStore";

const album: AlbumDetail = {
  id: "MPREb_x",
  title: "Album",
  artists: "Artist",
  coverUrl: "https://example.test/cover.jpg",
  trackIds: ["aaaaaaaaaaa", "bbbbbbbbbbb"],
};

const sampleTracks: Track[] = [
  {
    id: "t1",
    playlistItemId: "item-1",
    title: "Track One",
    artists: "Artist",
    coverUrl: "https://example.test/1.jpg",
    durationMs: 180000,
    playCount: 0,
  },
  {
    id: "t2",
    playlistItemId: "item-2",
    title: "Track Two",
    artists: "Artist",
    coverUrl: "https://example.test/2.jpg",
    durationMs: 200000,
    playCount: 0,
  },
];

beforeEach(() => {
  useModalStore.getState().closeAddToPlaylist();
  useModalStore.getState().closeCreatePlaylist();
  useModalStore.getState().closeRemoveFromPlaylist();
});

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

describe("batch track modal payloads", () => {
  it("stores multi-track payloads for add-to-playlist and clears any pending album", () => {
    useModalStore.getState().openAddAlbumToPlaylist(album);
    useModalStore.getState().openAddToPlaylist({
      id: sampleTracks[0].id,
      title: sampleTracks[0].title,
      artists: sampleTracks[0].artists,
      coverUrl: sampleTracks[0].coverUrl,
      tracks: sampleTracks,
      sourceType: "tracks",
      sourceTitle: "2 selected",
    });

    const state = useModalStore.getState();
    expect(state.addToPlaylistOpen).toBe(true);
    expect(state.addToPlaylistAlbum).toBeNull();
    expect(state.addToPlaylistTrack?.tracks).toEqual(sampleTracks);
  });

  it("stores multi-track payloads for remove-from-playlist", () => {
    useModalStore.getState().openRemoveFromPlaylist({
      trackId: sampleTracks[0].id,
      playlistItemId: sampleTracks[0].playlistItemId,
      trackTitle: sampleTracks[0].title,
      trackArtists: sampleTracks[0].artists,
      trackCoverUrl: sampleTracks[0].coverUrl,
      playlistId: "pl-1",
      playlistTitle: "My Playlist",
      tracks: sampleTracks,
    });

    const state = useModalStore.getState();
    expect(state.removeFromPlaylistOpen).toBe(true);
    expect(state.removeFromPlaylistDetail?.tracks).toEqual(sampleTracks);
    useModalStore.getState().closeRemoveFromPlaylist();
    expect(useModalStore.getState().removeFromPlaylistDetail).toBeNull();
  });
});
