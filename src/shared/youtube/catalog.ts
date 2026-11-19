import {
  createYouTubeMusic,
  searchCatalog as searchWith,
  searchRaw as searchRawWith,
  type InnertubeRequest,
  type InnertubeSearchFilter,
  type SearchResult,
  type SearchType,
} from "@liner/ytmusic";
import { fetchYoutubeAccountPlaylist } from "./account/accountPlaylistDetails";
import { isAccountPlaylistId } from "./account/accountPlaylists";
import { isYoutubeSignedIn } from "./auth/youtubeAuthSession";
import {
  postInnertube,
  type InnertubeEndpoint,
} from "./innertube/innertubeClient";

const request: InnertubeRequest = (endpoint, body, options) =>
  postInnertube(endpoint as InnertubeEndpoint, body, options);

/**
 * The app's YouTube Music catalog (@liner/ytmusic) on its InnerTube transport; the signed-in
 * account's own playlists are read through its tv session.
 */
export const innertubeCatalog = createYouTubeMusic({
  request,
  accountPlaylist: async (playlistId, signal) =>
    isYoutubeSignedIn() && isAccountPlaylistId(playlistId)
      ? fetchYoutubeAccountPlaylist(playlistId, signal)
      : null,
});

/** One InnerTube search page, for matching an imported track. */
export function searchRaw(
  query: string,
  filter?: InnertubeSearchFilter,
  signal?: AbortSignal,
): Promise<SearchResult[]> {
  return searchRawWith(request, query, filter, signal);
}

/** A search as the app shows it. */
export function searchCatalog(
  query: string,
  type: SearchType = "all",
  signal?: AbortSignal,
): Promise<SearchResult[]> {
  return searchWith(request, query, type, signal);
}
