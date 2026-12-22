/**
 * What the YouTube Music catalog answers. The shapes match the Liner api's `Track` on the wire
 * (unknown values are `null` or left out, never made up), plus what only the catalog shows:
 * play counts, monthly listeners, release types.
 */

/** Artwork; sizes are null when youtube does not say. */
export interface Cover {
  url: string;
  width: number | null;
  height: number | null;
  /** a second url to try when `url` fails to load (soundcloud's original size) */
  fallbackUrl?: string;
}

/** A credited artist; `id` is null when youtube links no artist page for it. */
export interface TrackArtist {
  id: string | null;
  name: string;
}

/** What a row plays when it is not the plain song: the music video, or a premium-only track. */
export type TrackAudioVariant = "music-video" | "premium-only";

/** One track (a youtube video id). */
export interface Track {
  id: string;
  title: string;
  artists: TrackArtist[];
  durationMs: number | null;
  album?: { id: string; title: string };
  cover?: Cover;
  explicit?: boolean;
  audioVariant?: TrackAudioVariant;
  /**
   * An album row youtube music lists but cannot play (greyed out, no play endpoint, no menu): a
   * track of an upcoming album that is not out yet. Left out for every playable track.
   */
  unavailable?: true;
  /** why `unavailable`: "premium" when youtube music offers the row to Premium only; else not out yet */
  unavailableReason?: "premium";
  /**
   * How often it was played as youtube music shows it next to the row ("1.6B plays" on artist
   * pages, albums and song results; "884M views" for videos), as a number. Rounded by youtube;
   * left out where the row shows none (queues, radio, playlists).
   */
  plays?: number;
}

/** A track page: the track and its release year. */
export interface TrackDetails extends Track {
  /** the year as youtube shows it, e.g. "2021" */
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

/** Release type in a full artist discography listing. */
export type ArtistDiscographyReleaseType = "album" | "ep" | "single";

/** One release on an artist's full discography page. */
export interface ArtistDiscographyItem extends ArtistAlbum {
  releaseType: ArtistDiscographyReleaseType;
  releaseDate?: string;
}

/** Paginated artist discography snapshot. */
export interface ArtistDiscographyDetails {
  artistId: string;
  artistName: string;
  artistCover?: Cover;
  verified?: boolean;
  items: ArtistDiscographyItem[];
  complete: boolean;
  pagesLoaded: number;
}

/** An artist page. */
export interface ArtistDetails {
  type: "artist";
  id: string;
  name: string;
  cover?: Cover;
  /** as youtube music shows it, e.g. "1.2M monthly audience" */
  monthlyListeners?: string;
  /** youtube subscribers */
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

/** The tracks of a radio (a track's `RDAMVM` mix). */
export interface RadioResponse {
  items: Track[];
}
