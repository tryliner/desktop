import { mediaUrl, toClientTrack } from "@/shared/api";
import { queryCache } from "@/shared/cache/queryCache";
import type { CatalogPlaylistDetails } from "@/shared/contracts";
import { isSoundCloudCatalogId } from "@/shared/media/soundcloud";
import type { Track } from "@/shared/types";
import {
  fetchYoutubeAccountPlaylist,
  getYoutubeSessionKey,
  hashYoutubeAccountKey,
  hasYoutubePlaylistChanged,
  peekCachedYoutubePlaylist,
  readCachedYoutubePlaylist,
  rememberAccountPlaylistIds,
  writeCachedYoutubePlaylist,
} from "@/shared/youtube";

export interface CollectionPageData {
  type?: "playlist" | "album";
  title: string;
  author?: string;
  artists?: { id: string | null; name: string }[];
  description?: string;
  year?: number;
  coverUrl: string;
  tracks: Track[];
  isDailyMix?: boolean;
}

const inFlightRefreshes = new Map<string, Promise<void>>();

export function decodeCollectionId(id: string): string {
  try {
    return decodeURIComponent(id);
  } catch {
    return id;
  }
}

export function isYoutubePlaylistCandidate(
  type: string,
  id: string,
  accountKey: string | null,
): accountKey is string {
  return (
    type === "playlist" &&
    Boolean(accountKey) &&
    !id.startsWith("daily-mix-") &&
    !isSoundCloudCatalogId(id)
  );
}

export function collectionCacheKey(
  type: string,
  id: string,
  accountKey: string | null = getYoutubeSessionKey(),
): string {
  if (isYoutubePlaylistCandidate(type, id, accountKey)) {
    return `collection:${type}:${id}:yt:${hashYoutubeAccountKey(accountKey)}`;
  }
  return `collection:${type}:${id}`;
}

export function formatPlaylistCollection(
  playlist: CatalogPlaylistDetails,
): CollectionPageData {
  return {
    type: "playlist",
    title: playlist.title,
    author: playlist.author,
    description: playlist.description,
    year: playlist.year,
    coverUrl: playlist.cover ? mediaUrl(playlist.cover.url) : "",
    tracks: playlist.tracks.map((track) => toClientTrack(track)),
  };
}

export function peekCachedYoutubeCollection(
  type: string,
  id: string,
  accountKey: string | null,
): CollectionPageData | undefined {
  if (!isYoutubePlaylistCandidate(type, id, accountKey)) return undefined;
  const cached = peekCachedYoutubePlaylist(accountKey, decodeCollectionId(id));
  return cached ? formatPlaylistCollection(cached.playlist) : undefined;
}

export function revalidateYoutubeAccountPlaylist(
  accountKey: string,
  playlistId: string,
  cacheKey: string,
  baseline: CatalogPlaylistDetails,
  staleTimeMs: number,
): Promise<void> {
  const existing = inFlightRefreshes.get(cacheKey);
  if (existing) return existing;
  const decodedId = decodeCollectionId(playlistId);
  const task = (async () => {
    try {
      const fresh = await fetchYoutubeAccountPlaylist(decodedId);
      if (!fresh || getYoutubeSessionKey() !== accountKey) return;
      if (hasYoutubePlaylistChanged(baseline, fresh)) {
        await writeCachedYoutubePlaylist(accountKey, fresh);
        if (getYoutubeSessionKey() !== accountKey) return;
        queryCache.set(cacheKey, formatPlaylistCollection(fresh), staleTimeMs);
      } else {
        queryCache.touch(cacheKey, staleTimeMs);
      }
    } catch {
    } finally {
      inFlightRefreshes.delete(cacheKey);
    }
  })();
  inFlightRefreshes.set(cacheKey, task);
  return task;
}

export async function hydrateAndRefreshYoutubePlaylist(
  accountKey: string,
  id: string,
  cacheKey: string,
  staleTimeMs: number,
): Promise<CollectionPageData | null> {
  const decodedId = decodeCollectionId(id);
  const cached = await readCachedYoutubePlaylist(accountKey, decodedId);
  if (!cached || getYoutubeSessionKey() !== accountKey) return null;
  rememberAccountPlaylistIds([decodedId]);
  const formatted = formatPlaylistCollection(cached.playlist);
  const existing = queryCache.get<CollectionPageData>(cacheKey);
  if (!existing) {
    queryCache.set(cacheKey, formatted, 0);
  }
  if (!existing || queryCache.isStale(cacheKey)) {
    void revalidateYoutubeAccountPlaylist(
      accountKey,
      decodedId,
      cacheKey,
      cached.playlist,
      staleTimeMs,
    );
  }
  return existing ?? formatted;
}
