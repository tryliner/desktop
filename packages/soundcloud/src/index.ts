/**
 * @liner/soundcloud — a SoundCloud client over the public api-v2 with the web player's client
 * id: search, tracks (with `playback_count` as `plays`), artists, sets, related-track radio,
 * soundcloud.com links and playable streams. See README.md for what breaks and where.
 */

import {
  createSoundCloudApi,
  type SoundCloudApi,
  type SoundCloudApiOptions,
} from "./api";
import { createSoundCloudCatalog } from "./catalog";
import { resolveSoundCloudUrl } from "./resolveUrl";
import { searchSoundCloudTracks, type SoundCloudSearchHit } from "./search";
import {
  resolveSoundCloudStream,
  type HlsDownloader,
  type ResolvedSoundCloudStream,
} from "./stream";
import { hydrateSoundCloudStubs } from "./stubs";
import type { JsonRecord } from "./json";
import type {
  AlbumDetails,
  ArtistDetails,
  CatalogPlaylistDetails,
  RadioResponse,
  SearchResult,
  SearchType,
  Track,
  TrackDetails,
} from "./types";

export type {
  AlbumDetails,
  ArtistAlbum,
  ArtistDetails,
  ArtistRelease,
  CatalogPlaylistDetails,
  Cover,
  RadioResponse,
  SearchResult,
  SearchType,
  Track,
  TrackArtist,
  TrackDetails,
} from "./types";
export {
  SOUNDCLOUD_API,
  type SoundCloudApi,
  type SoundCloudApiOptions,
  type SoundCloudRequestOptions,
} from "./api";
export type { ClientIdStore, FetchLike } from "./clientId";
export { SoundCloudCatalogError } from "./request";
export type { SoundCloudSearchHit, SoundCloudSearchTrack } from "./search";
export type {
  HlsDownloader,
  ResolvedSoundCloudStream,
  SoundCloudBufferedStream,
  SoundCloudStreamOptions,
  SoundCloudUrlStream,
} from "./stream";
export {
  SoundCloudUnavailableError,
  playableTranscodings,
  transcodingFormat,
  type SoundCloudCodec,
  type SoundCloudUnavailableReason,
} from "./transcodings";
export {
  parseSoundCloudTrack,
  toSoundCloudTrackId,
  type SoundCloudTrackInfo,
  type SoundCloudTranscoding,
} from "./track";
export {
  isSoundCloudCatalogId,
  parseSoundCloudPlaylistId,
  parseSoundCloudUserId,
  soundCloudPlaylistId,
  soundCloudTrackId,
  soundCloudUserId,
} from "./ids";
export { isSoundCloudUrl } from "./resolveUrl";
export {
  mapSoundCloudCatalogTrack,
  mapSoundCloudTracks,
  soundCloudCover,
} from "./mappers";
export { signedUrlExpiry } from "./signedUrlExpiry";

/** What {@link createSoundCloud} needs; all of it is optional. */
export interface SoundCloudOptions extends SoundCloudApiOptions {
  /** hls downloads for aac / opus streams; without it only mp3 streams play */
  downloadHls?: HlsDownloader;
}

/** The SoundCloud catalog, streams and the raw api-v2 client under them. */
export interface SoundCloud {
  /** api-v2 with the client id, for what the catalog does not cover (likes, collections) */
  api: SoundCloudApi;
  search(query: string, signal?: AbortSignal): Promise<SoundCloudSearchHit[]>;
  /** what a soundcloud.com link points at, when it is of `type` */
  resolveUrl(
    url: string,
    type?: SearchType,
    signal?: AbortSignal,
  ): Promise<SearchResult[]>;
  getTrack(trackId: string, signal?: AbortSignal): Promise<TrackDetails>;
  /** many tracks by id in batches of 50; the ones soundcloud does not know are left out */
  getTracks(trackIds: string[], signal?: AbortSignal): Promise<Track[]>;
  getArtist(artistId: string, signal?: AbortSignal): Promise<ArtistDetails>;
  getArtistImage(
    artistId: string,
    signal?: AbortSignal,
  ): Promise<string | undefined>;
  getAlbum(albumId: string, signal?: AbortSignal): Promise<AlbumDetails>;
  getPlaylist(
    playlistId: string,
    signal?: AbortSignal,
  ): Promise<CatalogPlaylistDetails>;
  /** related tracks, at most `k` (default 25) */
  getRadio(
    trackId: string,
    k?: number,
    signal?: AbortSignal,
  ): Promise<RadioResponse>;
  /** fills the bare `{ id }` tracks of a long set */
  hydrateStubs(
    rawTracks: JsonRecord[],
    signal?: AbortSignal,
  ): Promise<JsonRecord[]>;
  resolveStream(
    trackId: string,
    options?: { signal?: AbortSignal },
  ): Promise<ResolvedSoundCloudStream>;
}

/** A SoundCloud client; one per app keeps one client id for every request. */
export function createSoundCloud(options: SoundCloudOptions = {}): SoundCloud {
  const api = createSoundCloudApi(options);
  const catalog = createSoundCloudCatalog(api);
  return {
    api,
    ...catalog,
    search: (query, signal) => searchSoundCloudTracks(api, query, signal),
    resolveUrl: (url, type = "all", signal) =>
      resolveSoundCloudUrl(api, url, type, signal),
    hydrateStubs: (rawTracks, signal) =>
      hydrateSoundCloudStubs(api, rawTracks, signal),
    resolveStream: (trackId, streamOptions = {}) =>
      resolveSoundCloudStream(api, trackId, {
        ...streamOptions,
        downloadHls: options.downloadHls,
      }),
  };
}
