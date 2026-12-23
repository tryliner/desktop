import {
  createYouTubeMusic,
  searchCatalog as searchWith,
  searchRaw as searchRawWith,
  type InnertubeRequest,
  type InnertubeSearchFilter,
  type SearchResult,
  type SearchType,
} from "@liner/ytmusic";
import { writeCachedYoutubePlaylist } from "./account/accountPlaylistCache";
import { fetchYoutubeAccountPlaylist } from "./account/accountPlaylistDetails";
import { isAccountPlaylistId } from "./account/accountPlaylists";
import { getYoutubeSessionKey } from "./auth/youtubeAuthSession";
import {
  postInnertube,
  type InnertubeEndpoint,
} from "./innertube/innertubeClient";

const request: InnertubeRequest = (endpoint, body, options) =>
  postInnertube(endpoint as InnertubeEndpoint, body, options);

export const innertubeCatalog = createYouTubeMusic({
  request,
  accountPlaylist: async (playlistId, signal) => {
    const accountKey = getYoutubeSessionKey();
    if (!accountKey || !isAccountPlaylistId(playlistId)) return null;
    const playlist = await fetchYoutubeAccountPlaylist(playlistId, signal);
    if (playlist && getYoutubeSessionKey() === accountKey) {
      void writeCachedYoutubePlaylist(accountKey, playlist);
    }
    return playlist;
  },
});

export function searchRaw(
  query: string,
  filter?: InnertubeSearchFilter,
  signal?: AbortSignal,
): Promise<SearchResult[]> {
  return searchRawWith(request, query, filter, signal);
}

export function searchCatalog(
  query: string,
  type: SearchType = "all",
  signal?: AbortSignal,
): Promise<SearchResult[]> {
  return searchWith(request, query, type, signal);
}
