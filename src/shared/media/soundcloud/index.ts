import {
  createSoundCloud,
  type SearchResult,
  type SearchType,
  type SoundCloudRequestOptions,
} from "@liner/soundcloud";
import type { JsonRecord } from "@/shared/utils/json";
import { downloadHlsAudio } from "./soundcloudHls";

// the app's one soundcloud client (@liner/soundcloud): one client id for every request, hls
// streams downloaded on the app's workers
export const soundcloud = createSoundCloud({ downloadHls: downloadHlsAudio });

export {
  SOUNDCLOUD_API,
  SoundCloudCatalogError,
  SoundCloudUnavailableError,
  isSoundCloudCatalogId,
  isSoundCloudUrl,
  parseSoundCloudPlaylistId,
  parseSoundCloudUserId,
  soundCloudCover,
  soundCloudPlaylistId,
  soundCloudTrackId,
  soundCloudUserId,
  toSoundCloudTrackId,
  type ResolvedSoundCloudStream,
  type SoundCloudBufferedStream,
  type SoundCloudCodec,
  type SoundCloudRequestOptions,
  type SoundCloudSearchHit,
  type SoundCloudSearchTrack,
  type SoundCloudUnavailableReason,
  type SoundCloudUrlStream,
} from "@liner/soundcloud";

export function fetchSoundCloudApi(
  pathOrUrl: string,
  params: Record<string, string> = {},
  options: SoundCloudRequestOptions = {},
): Promise<Response> {
  return soundcloud.api.request(pathOrUrl, params, options);
}

export function getSoundCloudClientId(
  configuredClientId?: string,
  signal?: AbortSignal,
): Promise<string> {
  return soundcloud.api.clientId.get(configuredClientId, signal);
}

export function refreshSoundCloudClientId(
  rejectedClientId: string,
  signal?: AbortSignal,
): Promise<string | undefined> {
  return soundcloud.api.clientId.refresh(rejectedClientId, signal);
}

export function rememberSoundCloudClientId(clientId: string): void {
  soundcloud.api.clientId.remember(clientId);
}

export function resetSoundCloudClientIdCache(): void {
  soundcloud.api.clientId.reset();
}

export function resolveSoundCloudStream(
  trackId: string,
  options: { signal?: AbortSignal } = {},
) {
  return soundcloud.resolveStream(trackId, options);
}

export function searchSoundCloudTracks(query: string, signal?: AbortSignal) {
  return soundcloud.search(query, signal);
}

export function resolveSoundCloudUrl(
  value: string,
  type: SearchType = "all",
  signal?: AbortSignal,
): Promise<SearchResult[]> {
  return soundcloud.resolveUrl(value, type, signal);
}

export function hydrateSoundCloudStubs(
  rawTracks: JsonRecord[],
  signal?: AbortSignal,
): Promise<JsonRecord[]> {
  return soundcloud.hydrateStubs(rawTracks, signal);
}

export const soundcloudCatalog = {
  getArtist: (id: string, signal?: AbortSignal) =>
    soundcloud.getArtist(id, signal),
  getArtistImage: (id: string, signal?: AbortSignal) =>
    soundcloud.getArtistImage(id, signal),
  getAlbum: (id: string, signal?: AbortSignal) =>
    soundcloud.getAlbum(id, signal),
  getPlaylist: (id: string, signal?: AbortSignal) =>
    soundcloud.getPlaylist(id, signal),
  getTrack: (id: string, signal?: AbortSignal) =>
    soundcloud.getTrack(id, signal),
  getTracks: (ids: string[], signal?: AbortSignal) =>
    soundcloud.getTracks(ids, signal),
  getRadio: (id: string, k?: number, signal?: AbortSignal) =>
    soundcloud.getRadio(id, k, signal),
};
