import { useEffect, useState } from "react";
import { api, mediaUrl, toClientTrack } from "@/shared/api";
import { queryCache } from "@/shared/cache/queryCache";
import {
  getYoutubeSessionKey,
  onYoutubeAuthChanged,
  YOUTUBE_THUMBNAIL_HOST,
} from "@/shared/youtube";
import { getDailyMixArtists } from "@/features/home/hooks/useDailyMixes";
import {
  collectionCacheKey,
  decodeCollectionId,
  formatPlaylistCollection,
  hydrateAndRefreshYoutubePlaylist,
  isYoutubePlaylistCandidate,
  peekCachedYoutubeCollection,
  type CollectionPageData,
} from "../lib/youtubePlaylistSync";

export type { CollectionPageData };

const COLLECTION_STALE_MS = 5 * 60 * 1000;

async function loadCollection(
  type: string,
  id: string,
): Promise<CollectionPageData> {
  const decodedId = decodeCollectionId(id);

  if (type === "playlist" && id.startsWith("daily-mix-")) {
    const mixesRes = await api.getDailyMixes();
    const found = mixesRes.items.find((m) => m.id === id);
    if (found) {
      const clientTracks = found.tracks.map((t) => toClientTrack(t));
      const primaryCover =
        clientTracks.find((track) => track.coverUrl)?.coverUrl ?? "";
      const computedArtists = getDailyMixArtists(
        found.clusterArtists,
        clientTracks,
        4,
      );
      return {
        type: "playlist",
        title: found.title,
        author:
          computedArtists.length > 0 ? computedArtists.join(", ") : "Daily Mix",
        coverUrl: primaryCover,
        tracks: clientTracks,
        isDailyMix: true,
      };
    }
  }

  if (type === "playlist") {
    return formatPlaylistCollection(await api.getPlaylist(id));
  }

  const collection = await api.getAlbum(id);
  const collectionCoverUrl = collection.cover
    ? mediaUrl(collection.cover.url)
    : "";
  const tracks = collection.tracks.map((t) => {
    const clientTrack = toClientTrack(t);
    const albumData = {
      id: decodedId,
      title: collection.title,
    };
    let updated = {
      ...clientTrack,
      album: clientTrack.album?.id ? clientTrack.album : albumData,
    };
    if (
      collectionCoverUrl &&
      (!updated.coverUrl || updated.coverUrl.includes(YOUTUBE_THUMBNAIL_HOST))
    ) {
      updated = { ...updated, coverUrl: collectionCoverUrl };
    }
    return updated;
  });

  return {
    type: collection.type,
    title: collection.title,
    artists: collection.artists,
    year: collection.year,
    coverUrl: collectionCoverUrl,
    tracks,
  };
}

export function fetchCollection(
  type: string,
  id: string,
): Promise<CollectionPageData> {
  const cacheKey = collectionCacheKey(type, id);
  return queryCache
    .fetchWithSwr(cacheKey, () => loadCollection(type, id), {
      staleTimeMs: COLLECTION_STALE_MS,
    })
    .then(({ data }) => data);
}

export function prefetchCollection(type: string, id: string): void {
  const accountKey = getYoutubeSessionKey();
  const cacheKey = collectionCacheKey(type, id, accountKey);
  if (queryCache.get(cacheKey) && !queryCache.isStale(cacheKey)) return;
  if (isYoutubePlaylistCandidate(type, id, accountKey)) {
    void hydrateAndRefreshYoutubePlaylist(
      accountKey,
      id,
      cacheKey,
      COLLECTION_STALE_MS,
    )
      .then((hydrated) => {
        if (hydrated || queryCache.get(cacheKey)) return;
        return queryCache.fetchWithSwr(
          cacheKey,
          () => loadCollection(type, id),
          { staleTimeMs: COLLECTION_STALE_MS },
        );
      })
      .catch(() => undefined);
    return;
  }
  if (queryCache.get(cacheKey)) return;
  void queryCache
    .fetchWithSwr(cacheKey, () => loadCollection(type, id), {
      staleTimeMs: COLLECTION_STALE_MS,
    })
    .catch(() => undefined);
}

export function useCollection(type: string | null, id: string | null) {
  const [youtubeSession, setYoutubeSession] = useState(getYoutubeSessionKey);
  useEffect(
    () => onYoutubeAuthChanged(() => setYoutubeSession(getYoutubeSessionKey())),
    [],
  );

  const cacheKey =
    type && id ? collectionCacheKey(type, id, youtubeSession) : null;
  const cached =
    cacheKey && type && id
      ? (queryCache.get<CollectionPageData>(cacheKey) ??
        peekCachedYoutubeCollection(type, id, youtubeSession))
      : undefined;
  const [data, setData] = useState<CollectionPageData | null>(cached ?? null);
  const [loading, setLoading] = useState<boolean>(
    !cached && Boolean(type && id),
  );

  useEffect(() => {
    if (!type || !id || !cacheKey) {
      setData(null);
      setLoading(false);
      return;
    }

    const cachedInQuery = queryCache.get<CollectionPageData>(cacheKey);
    const initial =
      cachedInQuery ?? peekCachedYoutubeCollection(type, id, youtubeSession);
    if (initial) {
      setData(initial);
      setLoading(false);
    } else {
      setData(null);
      setLoading(true);
    }

    let active = true;

    const unsubscribe = queryCache.subscribe<CollectionPageData>(
      cacheKey,
      (updated) => {
        if (active) {
          setData(updated);
          setLoading(false);
        }
      },
    );

    const fetchFromNetwork = () => {
      void queryCache
        .fetchWithSwr(cacheKey, () => loadCollection(type, id), {
          staleTimeMs: COLLECTION_STALE_MS,
        })
        .then(({ data: result }) => {
          if (active) {
            setData(result);
            setLoading(false);
          }
        })
        .catch(() => {
          if (active && !queryCache.get(cacheKey)) {
            setData(null);
            setLoading(false);
          }
        });
    };

    if (cachedInQuery && !queryCache.isStale(cacheKey)) {
      return () => {
        active = false;
        unsubscribe();
      };
    }

    if (isYoutubePlaylistCandidate(type, id, youtubeSession)) {
      void hydrateAndRefreshYoutubePlaylist(
        youtubeSession,
        id,
        cacheKey,
        COLLECTION_STALE_MS,
      )
        .then((hydrated) => {
          if (!active) return;
          if (hydrated) {
            setData((prev) => prev ?? hydrated);
            setLoading(false);
            return;
          }
          fetchFromNetwork();
        })
        .catch(() => {
          if (active) fetchFromNetwork();
        });
    } else {
      fetchFromNetwork();
    }

    return () => {
      active = false;
      unsubscribe();
    };
  }, [type, id, cacheKey, youtubeSession]);

  return { data, loading };
}
