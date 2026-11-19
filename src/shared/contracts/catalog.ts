import type {
  AlbumDetails as CatalogAlbum,
  ArtistAlbum as CatalogArtistAlbum,
  ArtistDetails as CatalogArtist,
  ArtistRelease as CatalogArtistRelease,
  CatalogPlaylistDetails as CatalogPlaylist,
  SearchResult as CatalogSearchResult,
  SearchType as CatalogSearchType,
} from "@liner/ytmusic";
import type { Track } from "./track";

// the catalog is read on the client only (@liner/ytmusic, @liner/soundcloud; the api has no
// catalog routes), so these are the packages' shapes; both packages answer the same ones

export type SearchType = CatalogSearchType;

export const SEARCH_TYPES: readonly SearchType[] = [
  "all",
  "track",
  "artist",
  "album",
  "playlist",
];

export type SearchArtistItem = Extract<CatalogSearchResult, { type: "artist" }>;
export type SearchAlbumItem = Extract<CatalogSearchResult, { type: "album" }>;
export type SearchPlaylistItem = Extract<
  CatalogSearchResult,
  { type: "playlist" }
>;

export type SearchResult =
  | (Track & { type: "track" })
  | SearchArtistItem
  | SearchAlbumItem
  | SearchPlaylistItem;

export type SearchResponse = { items: SearchResult[] };

export type ArtistAlbum = CatalogArtistAlbum;
export type ArtistRelease = CatalogArtistRelease;
export type ArtistDetails = CatalogArtist;
export type AlbumDetails = CatalogAlbum;
export type CatalogPlaylistDetails = CatalogPlaylist;

/** Radio is client only (innertube, soundcloud related tracks). */
export type RadioTrack = Track;
export type RadioResponse = { items: RadioTrack[] };
