import type { ApiBody } from "./api.generated";

export type {
  PlaybackContext,
  HistoryItem as PlaybackHistoryItem,
  HistoryPage as PlaybackHistoryResponse,
  PopularWindow as PopularTimeWindow,
  PopularTrack as PopularTrackItem,
  PopularTracks as PopularTracksResponse,
  PopularAlbum as PopularAlbumEntry,
  PopularAlbums as PopularAlbumsResponse,
  SavedType as MostSavedType,
  MostSavedItem as MostSavedEntry,
  MostSaved as MostSavedResponse,
} from "./api.generated";

/** Where the client says a track was played from (`context.type`). */
export type PlaybackContextType =
  "album" | "playlist" | "radio" | "search" | "library" | "explore" | "direct";

/** `POST /v1/me/history` (one play): the track by id, the api reads its metadata itself. */
export type RecordPlaybackEventRequest = ApiBody<"POST /v1/me/history">;
