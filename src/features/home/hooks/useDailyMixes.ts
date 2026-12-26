import { useEffect, useMemo } from "react";
import {
  isHiddenTrack,
  useHiddenStore,
} from "@/features/player/store/hiddenStore";
import type { HiddenItem } from "@/shared/api";
import { api, toClientTrack } from "@/shared/api";
import { queryCache } from "@/shared/cache/queryCache";
import type { Track } from "@/shared/types";
import type { CollectionPageData } from "@/features/collection/hooks/useCollection";
import { loadWithRetry, useSessionOwner } from "./sessionAwareLoad";
import { freshFor, useCachedResource } from "@/shared/cache/useCachedResource";
import { filterMixTracks } from "@/shared/utils/mixTrackFilter";

// the server sends the mix's artists and tracks; the cover is the first
// track's and the subtitle is built from the artists here
export interface DailyMix {
  id: string;
  title: string;
  description?: string;
  clusterArtists: string[];
  coverUrl?: string;
  trackCount: number;
  tracks: Track[];
}

export function getDailyMixArtists(
  clusterArtists?: string[],
  tracks?: Track[],
  targetCount: number = 4,
): string[] {
  const seen = new Set<string>();
  const result: string[] = [];

  const addName = (raw?: string) => {
    if (!raw) return;
    const name = raw.trim();
    if (
      !name ||
      name.toLowerCase() === "unknown" ||
      seen.has(name.toLowerCase())
    ) {
      return;
    }
    seen.add(name.toLowerCase());
    result.push(name);
  };

  if (Array.isArray(clusterArtists)) {
    for (const name of clusterArtists) {
      addName(name);
      if (result.length >= targetCount) return result;
    }
  }

  if (Array.isArray(tracks)) {
    for (const track of tracks) {
      if (track.artistList && track.artistList.length > 0) {
        for (const a of track.artistList) {
          addName(a.name);
          if (result.length >= targetCount) return result;
        }
      } else if (track.artists) {
        const parts = track.artists
          .split(",")
          .map((p) => p.trim())
          .filter(Boolean);
        for (const part of parts) {
          addName(part);
          if (result.length >= targetCount) return result;
        }
      }
    }
  }

  return result;
}

const EMPTY_MIXES: DailyMix[] = [];

function withoutHidden(mixes: DailyMix[], hidden: HiddenItem[]): DailyMix[] {
  if (hidden.length === 0) return mixes;
  return mixes.flatMap((mix) => {
    const tracks = mix.tracks.filter((track) => !isHiddenTrack(track, hidden));
    if (tracks.length === mix.tracks.length) return [mix];
    if (tracks.length === 0) return [];
    return [
      {
        ...mix,
        tracks,
        trackCount: tracks.length,
        coverUrl: tracks.find((track) => track.coverUrl)?.coverUrl,
      },
    ];
  });
}

function toDailyMixes(
  items: Awaited<ReturnType<typeof api.getDailyMixes>>["items"],
): DailyMix[] {
  return items.map((mix) => {
    const clientTracks = filterMixTracks(
      mix.tracks.map((t) => toClientTrack(t)),
    );
    return {
      id: mix.id,
      title: mix.title,
      ...(mix.description ? { description: mix.description } : {}),
      clusterArtists: getDailyMixArtists(mix.clusterArtists, clientTracks, 4),
      coverUrl: clientTracks.find((track) => track.coverUrl)?.coverUrl,
      trackCount: clientTracks.length,
      tracks: clientTracks,
    };
  });
}

export function primeMixCollection(mix: DailyMix): void {
  const collectionData: CollectionPageData = {
    type: "playlist",
    title: mix.title,
    author:
      mix.clusterArtists.length > 0
        ? mix.clusterArtists.join(", ")
        : "Daily Mix",
    ...(mix.description ? { description: mix.description } : {}),
    coverUrl: mix.coverUrl || "",
    tracks: mix.tracks,
    isDailyMix: true,
  };
  queryCache.set(`collection:playlist:${mix.id}`, collectionData, 10 * 60_000);
}

function primeMixCollections(mixes: DailyMix[]): void {
  for (const mix of mixes) {
    primeMixCollection(mix);
  }
}

export function dailyMixesCacheKey(owner: string): string {
  return `home:daily-mixes:${owner}`;
}

const DAILY_MIXES_POLICY = {
  isFresh: freshFor(10 * 60_000),
  revalidateOnFocus: true,
  sessionOnly: true,
};

export function useDailyMixes() {
  const owner = useSessionOwner();
  const { data, isLoading } = useCachedResource(
    dailyMixesCacheKey(owner),
    () =>
      loadWithRetry(
        () => api.getDailyMixes(),
        () => true,
      ).then((res) => toDailyMixes(res.items)),
    DAILY_MIXES_POLICY,
  );

  const hidden = useHiddenStore((state) => state.items);
  const visible = useMemo(
    () => (data ? withoutHidden(data, hidden) : EMPTY_MIXES),
    [data, hidden],
  );

  useEffect(() => {
    primeMixCollections(visible);
  }, [visible]);

  return { data: visible, isLoading };
}
