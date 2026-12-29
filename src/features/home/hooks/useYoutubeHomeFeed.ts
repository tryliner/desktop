import { useEffect, useState } from "react";
import { mediaUrl, toClientTrack } from "@/shared/api";
import { freshFor, useCachedResource } from "@/shared/cache/useCachedResource";
import {
  fetchYoutubeAccountHomeFeed,
  flattenYoutubeHomeFeed,
  getYoutubeSessionKey,
  onYoutubeAuthChanged,
  type YoutubeHomeFeedItem,
} from "@/shared/youtube";
import type { PopularItem } from "./usePopularTracks";

const EMPTY_ITEMS: PopularItem[] = [];
const HOME_FEED_LIMIT = 24;
const HOME_FEED_POLICY = {
  isFresh: freshFor(10 * 60_000),
  sessionOnly: true,
};

export function toPopularHomeItem(entry: YoutubeHomeFeedItem): PopularItem {
  if (entry.type === "track") {
    return {
      type: "track",
      item: toClientTrack(entry.track),
      playCount: 0,
    };
  }
  if (entry.type === "album") {
    return {
      type: "album",
      item: {
        id: entry.id,
        title: entry.title,
        artist: entry.artists
          .map((artist) => artist.name)
          .filter(Boolean)
          .join(", "),
        ...(entry.artists.length > 0
          ? {
              artistList: entry.artists.map((artist) => ({
                id: artist.id ?? "",
                name: artist.name,
              })),
            }
          : {}),
        coverUrl: entry.cover ? mediaUrl(entry.cover.url) : "",
        totalTracks: 0,
        albumType: "album",
        ...(entry.explicit ? { explicit: true } : {}),
      },
      playCount: 0,
    };
  }
  return {
    type: "playlist",
    item: {
      id: entry.id,
      title: entry.title,
      owner: entry.author ?? "YouTube Music",
      coverUrl: entry.cover ? mediaUrl(entry.cover.url) : "",
      totalTracks: 0,
    },
    playCount: 0,
  };
}

export function useYoutubeSessionKey(): string | null {
  const [session, setSession] = useState(getYoutubeSessionKey);
  useEffect(
    () => onYoutubeAuthChanged(() => setSession(getYoutubeSessionKey())),
    [],
  );
  return session;
}

export function useYoutubeHomeFeed(sessionKey: string): {
  items: PopularItem[];
  isLoading: boolean;
} {
  const { data, isLoading } = useCachedResource(
    `home:youtube:${sessionKey}`,
    async () => {
      const shelves = await fetchYoutubeAccountHomeFeed();
      return flattenYoutubeHomeFeed(shelves, HOME_FEED_LIMIT).map(
        toPopularHomeItem,
      );
    },
    HOME_FEED_POLICY,
  );
  return { items: data ?? EMPTY_ITEMS, isLoading };
}
