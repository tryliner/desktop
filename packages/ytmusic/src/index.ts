/**
 * @liner/ytmusic — a YouTube Music catalog client over InnerTube (the WEB_REMIX web client):
 * search, artists, albums, playlists, tracks, radio, with play counts on the rows that show them.
 * No playback, no sign-in: the app passes those in through `createInnertubeRequest` and
 * `createYouTubeMusic`. See README.md for how to keep it working when youtube changes.
 */

export type {
  AlbumDetails,
  ArtistAlbum,
  ArtistDetails,
  ArtistDiscographyDetails,
  ArtistDiscographyItem,
  ArtistDiscographyReleaseType,
  ArtistRelease,
  CatalogPlaylistDetails,
  Cover,
  RadioResponse,
  SearchResult,
  SearchType,
  Track,
  TrackArtist,
  TrackAudioVariant,
  TrackDetails,
} from "./types";

export {
  createInnertubeRequest,
  InnertubeError,
  userContext,
  WEB_PROFILE,
  WEB_REMIX_PROFILE,
  type InnertubeClientOptions,
  type InnertubeProfile,
  type InnertubeRequest,
  type InnertubeRequestOptions,
} from "./client";
export {
  createVisitorDataStore,
  parseVisitorData,
  type VisitorDataStore,
  type VisitorDataStoreOptions,
} from "./visitorData";

export {
  createYouTubeMusic,
  type ArtistDiscographyOptions,
  type RadioOptions,
  type YouTubeMusic,
  type YouTubeMusicOptions,
} from "./catalog/catalog";
export {
  isAlbumPlaylistId,
  type AccountPlaylistReader,
} from "./catalog/collections";
export {
  searchCatalog,
  searchRaw,
  type InnertubeSearchFilter,
} from "./catalog/search";
export {
  getQueryTokens,
  isJunkVideo,
  matchesQueryWell,
  normalizeSearchText,
} from "./catalog/ranking";
export {
  extractInnertubeContinuationToken,
  fetchInnertubeContinuation,
} from "./catalog/continuation";

// parsers for InnerTube answers the app reads itself (account pages, tv browse, imports)
export { getRuns, getText, runsToAlbum, runsToArtists } from "./mappers/text";
export {
  coverFromThumbnail,
  toSquareArtworkUrl,
  videoThumbnailCover,
} from "./mappers/thumbnail";
export {
  hasExplicitBadge,
  mapInnertubeTrack,
  parseDurationMs,
} from "./mappers/track";
export { getSearchItems, mapSearchResponse } from "./mappers/search";
export {
  mapInnertubeAlbumDetails,
  mapInnertubeBrowseTracks,
  mapInnertubePlaylistDetails,
} from "./mappers/collection";
export { mapDiscographyPage } from "./mappers/artist";
export { parsePlayCount, playsFromRuns } from "./mappers/plays";
export {
  isVerifiedArtist,
  parseMonthlyListenersCount,
} from "./mappers/monthlyListeners";
