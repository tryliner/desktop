import { useCallback, useEffect, useRef, useState } from "react";
import {
  api,
  type ApiSearchItem,
  type PublicPlaylistSearchItem,
  type PublicProfileSearchItem,
} from "@/shared/api";

export interface LinerProfileSearchResultItem {
  type: "profile";
  id: string;
  username: string | null;
  displayName: string | null;
  title: string;
  coverUrl: string;
  bio: string | null;
}

export interface LinerPlaylistSearchResultItem {
  type: "playlist";
  isLinerPlaylist: true;
  id: string;
  title: string;
  coverUrl: string;
  totalTracks: number;
  durationMs: number;
  owner: string;
  ownerUsername: string | null;
}

export type MixedSearchAllItem =
  ApiSearchItem | LinerProfileSearchResultItem | LinerPlaylistSearchResultItem;

export interface UseSearchAllOptions {
  enabled: boolean;
  limit: number;
  debounceMs: number;
}

export interface UseSearchAllResult {
  items: MixedSearchAllItem[];
  loading: boolean;
  hasLoaded: boolean;
  partialWarning?: string;
  runNow: () => void;
}

function toProfileItem(
  profile: PublicProfileSearchItem,
): LinerProfileSearchResultItem {
  return {
    type: "profile",
    id: profile.id,
    username: profile.username,
    displayName: profile.displayName,
    title:
      profile.displayName || (profile.username ? `@${profile.username}` : ""),
    coverUrl: profile.avatarUrl ?? "",
    bio: profile.bio,
  };
}

export function toLinerPlaylistItem(
  entry: PublicPlaylistSearchItem,
): LinerPlaylistSearchResultItem {
  const owner =
    entry.owner.displayName ||
    (entry.owner.username ? `@${entry.owner.username}` : "");
  return {
    type: "playlist",
    isLinerPlaylist: true,
    id: entry.playlist.id,
    title: entry.playlist.title,
    coverUrl: entry.playlist.coverUrls[0] ?? "",
    totalTracks: entry.playlist.trackCount,
    durationMs: entry.playlist.durationMs,
    owner,
    ownerUsername: entry.owner.username,
  };
}

function mixAllResults(
  q: string,
  catalogItems: ApiSearchItem[],
  profiles: LinerProfileSearchResultItem[],
  linerPlaylists: LinerPlaylistSearchResultItem[],
): MixedSearchAllItem[] {
  const cleanQuery = q.trim().replace(/^@+/, "").toLowerCase();
  const isHandleQuery = q.trim().startsWith("@");
  const hasExactUser = profiles.some(
    (p) => p.username?.toLowerCase() === cleanQuery,
  );

  // If the user explicitly typed @handle or matched an exact username, surface profiles at the top
  if (isHandleQuery || hasExactUser) {
    return [
      ...profiles.slice(0, 3),
      ...catalogItems.slice(0, 4),
      ...linerPlaylists.slice(0, 2),
      ...catalogItems.slice(4),
      ...profiles.slice(3),
      ...linerPlaylists.slice(2),
    ];
  }

  // Otherwise interleave top Liner users & public playlists naturally after top catalog hits
  return [
    ...catalogItems.slice(0, 3),
    ...profiles.slice(0, 2),
    ...linerPlaylists.slice(0, 2),
    ...catalogItems.slice(3),
    ...profiles.slice(2),
    ...linerPlaylists.slice(2),
  ];
}

export function useSearchAll(
  query: string,
  options: UseSearchAllOptions,
): UseSearchAllResult {
  const [items, setItems] = useState<MixedSearchAllItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [partialWarning, setPartialWarning] = useState<string | undefined>();

  const latestRequestIdRef = useRef(0);
  const lastFetchedQueryRef = useRef("");
  const trimmed = query.trim();
  const shouldRunSearch = options.enabled && trimmed.length >= 2;

  const runRequest = useCallback(async (requestId: number, q: string) => {
    setLoading(true);
    try {
      const [catalogRes, profilesRes, playlistsRes] = await Promise.allSettled([
        api.search(q, "all"),
        api.searchProfiles(q, 5),
        api.searchPublicPlaylists(q, 5),
      ]);
      if (requestId !== latestRequestIdRef.current) return;

      const catalogItems =
        catalogRes.status === "fulfilled" ? catalogRes.value.items : [];
      const profiles =
        profilesRes.status === "fulfilled"
          ? (profilesRes.value.items ?? []).map(toProfileItem)
          : [];
      const linerPlaylists =
        playlistsRes.status === "fulfilled"
          ? (playlistsRes.value.items ?? []).map(toLinerPlaylistItem)
          : [];

      setItems(mixAllResults(q, catalogItems, profiles, linerPlaylists));
      setPartialWarning(undefined);
      lastFetchedQueryRef.current = q;
      setHasLoaded(true);
    } catch {
      if (requestId !== latestRequestIdRef.current) return;
      setItems([]);
      setPartialWarning(undefined);
      setHasLoaded(true);
    } finally {
      if (requestId === latestRequestIdRef.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (trimmed.length < 2) {
      latestRequestIdRef.current += 1;
      setItems([]);
      setHasLoaded(false);
      setLoading(false);
      setPartialWarning(undefined);
      lastFetchedQueryRef.current = "";
      return;
    }

    if (!options.enabled) return;

    if (lastFetchedQueryRef.current === trimmed && items.length > 0) {
      setLoading(false);
      setHasLoaded(true);
      return;
    }

    setLoading(true);
    const requestId = ++latestRequestIdRef.current;
    const timer = setTimeout(() => {
      if (lastFetchedQueryRef.current === trimmed && items.length > 0) {
        setLoading(false);
        setHasLoaded(true);
        return;
      }
      void runRequest(requestId, trimmed);
    }, options.debounceMs ?? 320);

    return () => {
      clearTimeout(timer);
    };
  }, [items.length, options.debounceMs, options.enabled, runRequest, trimmed]);

  const runNow = useCallback(() => {
    if (!shouldRunSearch) return;
    const requestId = ++latestRequestIdRef.current;
    void runRequest(requestId, trimmed);
  }, [runRequest, shouldRunSearch, trimmed]);

  return { items, loading, hasLoaded, partialWarning, runNow };
}
