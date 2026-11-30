/**
 * What the SoundCloud catalog answers, in the same shapes as @liner/ytmusic (and the Liner api's
 * `Track`): ids are `sc:<n>` for tracks, `sc_user_<n>` for artists, `sc_playlist_<n>` for sets.
 */

/** Artwork at 500x500 (soundcloud's `-t500x500` variant). */
export interface Cover {
  url: string;
  width: number | null;
  height: number | null;
  /** the artwork at the size the uploader gave, for when the 500x500 variant fails to load */
  fallbackUrl?: string;
}

/** A credited artist: the uploader (`sc_user_<n>`). */
export interface TrackArtist {
  id: string | null;
  name: string;
}

/** One track (`sc:<n>`). */
export interface Track {
  id: string;
  title: string;
  artists: TrackArtist[];
  durationMs: number | null;
  album?: { id: string; title: string };
  cover?: Cover;
  explicit?: boolean;
  /** `playback_count`: how often it was played, exact */
  plays?: number;
}

/** A track on a page or in a search: `type` is set on search hits only. */
export type ListedTrack = Track & { type?: "track" };

/** A track page: the track and its release year. */
export interface TrackDetails extends Track {
  /** the release or display date as soundcloud stores it */
  releaseDate?: string;
  description?: string;
}

/** Which hits a search answers. */
export type SearchType = "all" | "track" | "artist" | "album" | "playlist";

/** One search hit. */
export type SearchResult =
  | (Track & { type: "track" })
  | { type: "artist"; id: string; name: string; cover?: Cover }
  | {
      type: "album";
      id: string;
      title: string;
      artists: TrackArtist[];
      year?: number;
      cover?: Cover;
    }
  | {
      type: "playlist";
      id: string;
      title: string;
      author?: string;
      cover?: Cover;
    };

/** An album on an artist page. */
export interface ArtistAlbum {
  id: string;
  title: string;
  year?: number;
  cover?: Cover;
  explicit?: boolean;
  trackCount?: number;
  totalTracks?: number;
}

/** A single or EP on an artist page. */
export interface ArtistRelease extends ArtistAlbum {
  releaseType: "single" | "ep";
}

/** An artist page. */
export interface ArtistDetails {
  type: "artist";
  id: string;
  name: string;
  cover?: Cover;
  /** soundcloud followers */
  followers?: number;
  bio?: string;
  verified: boolean;
  /** top songs, each with its `plays` */
  tracks: (Track & { type?: "track" })[];
  albums: ArtistAlbum[];
  singles: ArtistRelease[];
}

/** An album page. */
export interface AlbumDetails {
  type: "album";
  id: string;
  title: string;
  artists: TrackArtist[];
  year?: number;
  cover?: Cover;
  trackCount?: number;
  tracks: (Track & { type?: "track" })[];
}

/** A playlist page. */
export interface CatalogPlaylistDetails {
  type: "playlist";
  id: string;
  title: string;
  author?: string;
  description?: string;
  year?: number;
  cover?: Cover;
  trackCount?: number;
  tracks: (Track & { type?: "track" })[];
}

/** The tracks of a radio (a track's related tracks). */
export interface RadioResponse {
  items: Track[];
}
