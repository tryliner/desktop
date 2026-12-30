import type { Track as ApiTrackShape } from "./api.generated";
import type { Cover } from "./cover";

/** The api Track exactly as it goes over the wire (answers of likes, playlists, history). */
export type WireTrack = ApiTrackShape;

/** A credited artist; `id` is null when the source gave none. */
export type TrackArtist = ApiTrackShape["artists"][number];

/** The album of a track, only when both its id and title are known. */
export type TrackAlbum = NonNullable<ApiTrackShape["album"]>;

export type TrackAudioVariant = "music-video" | "premium-only";

/**
 * A track as the app holds it: the api Track (`durationMs` null when unknown) with what only the
 * client catalogs add on top.
 */
export type Track = Omit<ApiTrackShape, "cover"> & {
  cover?: Cover;
  audioVariant?: TrackAudioVariant;
  isMusicVideo?: boolean;
  /** an album row the catalog lists but cannot play: a track of an upcoming album not out yet */
  unavailable?: boolean;
  /** why it is `unavailable`: "premium" for a Premium-only album; absent means not out yet */
  unavailableReason?: "premium";
  /** how often it was played on youtube music or soundcloud, where the catalog shows it */
  plays?: number;
};

/** A track hit of a search (`type` is set on search hits only). */
export type ApiTrack = Track & { type?: "track" };

/** The client catalogs' track page. */
export type TrackDetails = Track & {
  releaseDate?: string;
  description?: string;
};
