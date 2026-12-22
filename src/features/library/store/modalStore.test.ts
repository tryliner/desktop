import { beforeEach, describe, expect, it } from "vitest";
import type { Track } from "@/shared/types/track";
import { useModalStore, type AlbumDetail } from "./modalStore";

const album: AlbumDetail = {
  id: "MPREb_x",
  title: "Album",
  artists: "Artist",
  coverUrl: "https://example.test/cover.jpg",
  trackIds: ["aaaaaaaaaaa", "bbbbbbbbbbb"],
};

const queueTracks: Track[] = [
  {
    id: "aaaaaaaaaaa",
    title: "First",
    artists: "Artist",
    coverUrl: "",
    durationMs: 180_000,
    playCount: 0,
  },
  {
    id: "local:file-1",
    title: "Local",
    artists: "Artist",
    coverUrl: "",
    durationMs: 120_000,
    playCount: 0,
  },
];

beforeEach(() => {
  useModalStore.getState().closeAddToPlaylist();
  useModalStore.getState().closeQueuePlaylist();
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

describe("save queue as playlist", () => {
  it("snapshots the queue when opening and clears it on close", () => {
    useModalStore.getState().openQueuePlaylist(queueTracks);
    const job = useModalStore.getState().queuePlaylist;
    expect(job).not.toBeNull();
    expect(job?.tracks.map((track) => track.id)).toEqual(["aaaaaaaaaaa"]);
    expect(job?.localCount).toBe(1);

    useModalStore.getState().closeQueuePlaylist();
    expect(useModalStore.getState().queuePlaylist).toBeNull();
  });
});
