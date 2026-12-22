import { useCallback, useEffect, useState } from "react";
import {
  api,
  mediaUrl,
  toMaxQualityAvatarUrl,
  type ApiArtistDiscographyDetails,
  type ArtistDiscographyReleaseType,
} from "@/shared/api";
import { queryCache } from "@/shared/cache/queryCache";
import type { ArtistPageData } from "./useArtist";

export type DiscographyFilter = "all" | "album" | "ep" | "single";
export type DiscographySort = "newest" | "oldest" | "title";

export interface DiscographyReleaseItem {
  id: string;
  title: string;
  coverUrl: string;
  releaseType: ArtistDiscographyReleaseType;
  year?: number;
  releaseDate?: string;
  totalTracks?: number;
  explicit?: boolean;
  /** Original catalog index for stable tie-breaking within the same year */
  catalogOrder: number;
}

export interface ArtistDiscographyViewModel {
  artistId: string;
  artistName: string;
  artistCoverUrl: string;
  verified: boolean;
  items: DiscographyReleaseItem[];
  complete: boolean;
  pagesLoaded: number;
}

function parseReleaseTimestamp(item: {
  releaseDate?: string;
  year?: number;
}): number | null {
  if (item.releaseDate) {
    const trimmed = item.releaseDate.trim();
    if (/^\d{4}$/.test(trimmed)) {
      return Date.UTC(Number(trimmed), 0, 1);
    }
    const parsed = Date.parse(trimmed);
    if (Number.isFinite(parsed)) return parsed;
    const yearMatch = trimmed.match(/\b(19|20)\d{2}\b/);
    if (yearMatch) return Date.UTC(Number(yearMatch[0]), 0, 1);
  }
  if (typeof item.year === "number" && Number.isFinite(item.year)) {
    return Date.UTC(item.year, 0, 1);
  }
  return null;
}

export function filterAndSortDiscography(
  items: readonly DiscographyReleaseItem[],
  filter: DiscographyFilter,
  sort: DiscographySort,
  query = "",
): DiscographyReleaseItem[] {
  const normalizedQuery = query.trim().toLowerCase();
  const filtered = items.filter((item) => {
    if (filter !== "all" && item.releaseType !== filter) return false;
    if (normalizedQuery) {
      const hay =
        `${item.title} ${item.releaseDate ?? item.year ?? ""}`.toLowerCase();
      if (!hay.includes(normalizedQuery)) return false;
    }
    return true;
  });

  const sorted = [...filtered];
  sorted.sort((a, b) => {
    if (sort === "title") {
      const cmp = a.title.localeCompare(b.title, undefined, {
        sensitivity: "base",
        numeric: true,
      });
      return cmp !== 0 ? cmp : a.catalogOrder - b.catalogOrder;
    }
    const dateA = parseReleaseTimestamp(a);
    const dateB = parseReleaseTimestamp(b);
    if (dateA === null && dateB === null) {
      return sort === "newest"
        ? a.catalogOrder - b.catalogOrder
        : b.catalogOrder - a.catalogOrder;
    }
    if (dateA === null) return 1;
    if (dateB === null) return -1;
    if (dateA !== dateB) {
      return sort === "newest" ? dateB - dateA : dateA - dateB;
    }
    return sort === "newest"
      ? a.catalogOrder - b.catalogOrder
      : b.catalogOrder - a.catalogOrder;
  });

  return sorted;
}

export function countDiscographyByType(
  items: readonly DiscographyReleaseItem[],
): Record<DiscographyFilter, number> {
  const counts: Record<DiscographyFilter, number> = {
    all: items.length,
    album: 0,
    ep: 0,
    single: 0,
  };
  for (const item of items) {
    counts[item.releaseType] += 1;
  }
  return counts;
}

function toViewModel(
  details: ApiArtistDiscographyDetails,
): ArtistDiscographyViewModel {
  return {
    artistId: details.artistId,
    artistName: details.artistName,
    artistCoverUrl: details.artistCover
      ? toMaxQualityAvatarUrl(mediaUrl(details.artistCover.url))
      : "",
    verified: Boolean(details.verified),
    items: details.items.map((item, idx) => ({
      id: item.id,
      title: item.title,
      coverUrl: item.cover ? mediaUrl(item.cover.url) : "",
      releaseType: item.releaseType,
      ...(item.year ? { year: item.year } : {}),
      ...(item.releaseDate
        ? { releaseDate: item.releaseDate }
        : item.year
          ? { releaseDate: String(item.year) }
          : {}),
      totalTracks: item.totalTracks ?? item.trackCount,
      explicit: item.explicit,
      catalogOrder: idx,
    })),
    complete: details.complete,
    pagesLoaded: details.pagesLoaded,
  };
}

function seedFromCachedArtist(
  artistId: string,
): ArtistDiscographyViewModel | null {
  const cached = queryCache.get<ArtistPageData>(`artist:${artistId}`);
  if (!cached) return null;
  const items: DiscographyReleaseItem[] = [];
  const seen = new Set<string>();
  const push = (
    item: {
      id: string;
      title: string;
      coverUrl: string;
      releaseDate?: string;
      totalTracks?: number;
      explicit?: boolean;
    },
    releaseType: ArtistDiscographyReleaseType,
  ) => {
    if (seen.has(item.id)) return;
    seen.add(item.id);
    const parsedYear = item.releaseDate
      ? Number(item.releaseDate.match(/\b(19|20)\d{2}\b/)?.[0] ?? NaN)
      : NaN;
    items.push({
      id: item.id,
      title: item.title,
      coverUrl: item.coverUrl,
      releaseType,
      ...(Number.isFinite(parsedYear) ? { year: parsedYear } : {}),
      ...(item.releaseDate ? { releaseDate: item.releaseDate } : {}),
      totalTracks: item.totalTracks,
      explicit: item.explicit,
      catalogOrder: items.length,
    });
  };
  for (const album of cached.albums) push(album, "album");
  for (const single of cached.singles) push(single, single.releaseType);
  return {
    artistId,
    artistName: cached.title,
    artistCoverUrl: cached.coverUrl,
    verified: cached.verified,
    items,
    complete: false,
    pagesLoaded: 0,
  };
}

function cacheKeyFor(id: string) {
  return `artist:discography:${id}`;
}

export function useArtistDiscography(artistId: string | null) {
  const cachedComplete = artistId
    ? queryCache.get<ArtistDiscographyViewModel>(cacheKeyFor(artistId))
    : undefined;
  const seeded =
    cachedComplete ?? (artistId ? seedFromCachedArtist(artistId) : null);

  const [data, setData] = useState<ArtistDiscographyViewModel | null>(seeded);
  const [loading, setLoading] = useState<boolean>(!seeded && Boolean(artistId));
  const [loadingMore, setLoadingMore] = useState<boolean>(
    Boolean(artistId && !cachedComplete?.complete),
  );
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  const retry = useCallback(() => {
    setError(null);
    setAttempt((n) => n + 1);
  }, []);

  useEffect(() => {
    if (!artistId) {
      setData(null);
      setLoading(false);
      setLoadingMore(false);
      setError(null);
      return;
    }

    const key = cacheKeyFor(artistId);
    const existing = queryCache.get<ArtistDiscographyViewModel>(key);
    if (existing?.complete && attempt === 0) {
      setData(existing);
      setLoading(false);
      setLoadingMore(false);
      setError(null);
      return;
    }

    const seed = existing ?? seedFromCachedArtist(artistId);
    if (seed) {
      setData(seed);
      setLoading(false);
    } else {
      setData(null);
      setLoading(true);
    }
    setLoadingMore(true);
    setError(null);

    const controller = new AbortController();
    let active = true;

    void api
      .getArtistDiscography(artistId, {
        signal: controller.signal,
        onProgress: (snapshot) => {
          if (!active) return;
          const vm = toViewModel(snapshot);
          setData(vm);
          setLoading(false);
          setLoadingMore(!vm.complete);
        },
      })
      .then((finalDetails) => {
        if (!active) return;
        const vm = toViewModel(finalDetails);
        queryCache.set(key, vm);
        setData(vm);
        setLoading(false);
        setLoadingMore(false);
        setError(null);
      })
      .catch((err) => {
        if (!active || controller.signal.aborted) return;
        setLoading(false);
        setLoadingMore(false);
        setError(
          err instanceof Error ? err.message : "Failed to load discography",
        );
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [artistId, attempt]);

  return { data, loading, loadingMore, error, retry };
}
