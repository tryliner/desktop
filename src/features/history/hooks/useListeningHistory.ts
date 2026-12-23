import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import {
  api,
  getAuthSession,
  toClientTrack,
  type PlaybackHistoryItem,
} from "@/shared/api";
import type { ListeningHistoryEntry } from "../lib/groupHistoryByDate";

const DEFAULT_PAGE_SIZE = 30;

function subscribeAuth(onChange: () => void): () => void {
  window.addEventListener("auth:changed", onChange);
  return () => window.removeEventListener("auth:changed", onChange);
}

function authOwnerSnapshot(): string {
  return getAuthSession()?.user?.id ?? "";
}

function mapHistoryItem(item: PlaybackHistoryItem): ListeningHistoryEntry {
  const baseTrack = toClientTrack(item.track);
  const albumId =
    baseTrack.album?.id ??
    (item.context?.type === "album" ? item.context.id : undefined);
  const albumTitle = baseTrack.album?.title;
  const track =
    albumId && !baseTrack.album
      ? { ...baseTrack, album: { id: albumId, title: albumTitle ?? "" } }
      : baseTrack;

  return {
    id: item.id,
    track,
    listenedAt: item.listenedAt,
    albumId,
    albumTitle,
  };
}

export interface UseListeningHistoryResult {
  entries: ListeningHistoryEntry[];
  isLoading: boolean;
  isLoadingMore: boolean;
  hasMore: boolean;
  error: Error | null;
  loadMore: () => Promise<void>;
  refresh: () => void;
}

export function useListeningHistory(
  pageSize = DEFAULT_PAGE_SIZE,
): UseListeningHistoryResult {
  const owner = useSyncExternalStore(
    subscribeAuth,
    authOwnerSnapshot,
    authOwnerSnapshot,
  );
  const [entries, setEntries] = useState<ListeningHistoryEntry[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const [reloadToken, setReloadToken] = useState(0);

  const requestIdRef = useRef(0);
  const loadingMoreRef = useRef(false);

  useEffect(() => {
    const requestId = ++requestIdRef.current;
    loadingMoreRef.current = false;
    setIsLoading(true);
    setIsLoadingMore(false);
    setError(null);

    void api
      .getHistory(undefined, pageSize)
      .then((res) => {
        if (requestId !== requestIdRef.current) return;
        setEntries(res.items.map(mapHistoryItem));
        setNextCursor(res.nextCursor ?? null);
        setIsLoading(false);
      })
      .catch((err: unknown) => {
        if (requestId !== requestIdRef.current) return;
        setEntries([]);
        setNextCursor(null);
        setError(err instanceof Error ? err : new Error(String(err)));
        setIsLoading(false);
      });
  }, [owner, pageSize, reloadToken]);

  const loadMore = useCallback(async () => {
    if (!nextCursor || loadingMoreRef.current) return;
    const requestId = requestIdRef.current;
    loadingMoreRef.current = true;
    setIsLoadingMore(true);

    try {
      const res = await api.getHistory(nextCursor, pageSize);
      if (requestId !== requestIdRef.current) return;
      const incoming = res.items.map(mapHistoryItem);
      setEntries((prev) => {
        const seen = new Set(prev.map((entry) => entry.id));
        const fresh = incoming.filter((entry) => !seen.has(entry.id));
        return fresh.length > 0 ? [...prev, ...fresh] : prev;
      });
      setNextCursor(res.nextCursor ?? null);
    } catch {
      if (requestId !== requestIdRef.current) return;
    } finally {
      if (requestId === requestIdRef.current) {
        loadingMoreRef.current = false;
        setIsLoadingMore(false);
      }
    }
  }, [nextCursor, pageSize]);

  const refresh = useCallback(() => {
    setReloadToken((count) => count + 1);
  }, []);

  return {
    entries,
    isLoading,
    isLoadingMore,
    hasMore: nextCursor !== null,
    error,
    loadMore,
    refresh,
  };
}
