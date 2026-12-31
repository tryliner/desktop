import { beforeEach, describe, expect, it } from "vitest";
import type { ImportReview, Track } from "@/shared/contracts";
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

describe("import review and search modal state", () => {
  const unmatchedReview: ImportReview = {
    id: "missing_1",
    sourceTrack: {
      sourceId: "sp_missing",
      title: "Lost Track",
      artists: ["Unknown Artist"],
    },
    reason: "no_catalog_candidates",
    status: "pending",
    position: 0,
    createdAt: "2026-01-01T00:00:00.000Z",
  };

  const approvedTrack: Track = {
    id: "yt_ok",
    title: "Matched Song",
    artists: [{ id: "uc_1", name: "Artist" }],
    durationMs: 180_000,
  };

  beforeEach(() => {
    useModalStore.getState().closeSearch();
    useModalStore.setState({
      importReviewOpen: false,
      importReviewJobId: null,
      importReviewPrefetched: null,
      importReviewApprovedTracks: null,
    });
  });

  it("preserves unmatched review items when reopening the same import job", () => {
    useModalStore
      .getState()
      .openImportReview("local_1", [unmatchedReview], [approvedTrack]);
    useModalStore.getState().closeImportReview();
    useModalStore.getState().openImportReview("local_1");

    const state = useModalStore.getState();
    expect(state.importReviewOpen).toBe(true);
    expect(state.importReviewPrefetched).toEqual([unmatchedReview]);
    expect(state.importReviewApprovedTracks).toEqual([approvedTrack]);
  });

  it("stores and consumes an initial search query", () => {
    useModalStore.getState().openSearch("  Lost Track Unknown Artist  ");
    expect(useModalStore.getState().searchOpen).toBe(true);
    expect(useModalStore.getState().searchInitialQuery).toBe(
      "Lost Track Unknown Artist",
    );

    useModalStore.getState().consumeSearchInitialQuery();
    expect(useModalStore.getState().searchInitialQuery).toBeNull();

    useModalStore.getState().openSearch("Another Query");
    useModalStore.getState().closeSearch();
    expect(useModalStore.getState().searchOpen).toBe(false);
    expect(useModalStore.getState().searchInitialQuery).toBeNull();
  });
});
