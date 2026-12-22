import { useSyncExternalStore } from "react";
import { queryOptions, useQuery } from "@tanstack/react-query";
import { api } from "@/shared/api";
import {
  getAuthSession,
  subscribeAuthSession,
} from "@/shared/api/auth-session";
import { statusOf } from "@/shared/api/http/failureKind";
import type { UserPlaylist } from "@/shared/contracts";
import { queryClient } from "@/shared/cache/queryClient";
import { LIBRARY_QUERY_ROOT } from "@/shared/cache/libraryCache";
import { useWatch } from "@/shared/realtime/useSync";
import { toDetail, toSummary } from "../model/mappers";
import type { LibraryPlaylistDetail, PlaylistList } from "../model/types";
import { forgetSavedList, readSavedList, saveList } from "./savedList";

const FIRST_PAGE_SIZE = 100;
const RECHECK_AFTER_MS = 60_000;
const FIRST_RETRY_MS = 5_000;
const MAX_RETRY_MS = 60_000;
const DETAIL_GC_MS = 30 * 60_000;

const EMPTY: PlaylistList = { playlists: [], total: 0 };

export const playlistKeys = {
  all: [LIBRARY_QUERY_ROOT, "playlists"] as const,
  list: (userId: string) =>
    [LIBRARY_QUERY_ROOT, "playlists", userId, "list"] as const,
  detail: (userId: string, id: string) =>
    [LIBRARY_QUERY_ROOT, "playlists", userId, "detail", id] as const,
};

interface DetailEntry {
  detail: LibraryPlaylistDetail | null;
  etag?: string;
  missing?: unknown;
}

function sessionUserId(): string | null {
  return getAuthSession()?.user?.id ?? null;
}

function useSessionUserId(): string | null {
  return useSyncExternalStore(subscribeAuthSession, sessionUserId, () => null);
}

function neverLoaded(query: { state: { dataUpdatedAt: number } }): boolean {
  return query.state.dataUpdatedAt === 0;
}

function listQuery(userId: string) {
  const queryKey = playlistKeys.list(userId);
  return queryOptions({
    queryKey,
    queryFn: async (): Promise<PlaylistList> => {
      const response = await api.listPlaylists();
      const playlists = response.items.map(toSummary);
      const list = { playlists, total: playlists.length };
      saveList(userId, list);
      return list;
    },
    initialData: () => readSavedList(userId),
    initialDataUpdatedAt: 0,
    staleTime: RECHECK_AFTER_MS,
    refetchOnMount: (query) => neverLoaded(query) || query.state.isInvalidated,
    refetchOnReconnect: false,
    retry: () => queryClient.getQueryState(queryKey)?.dataUpdatedAt === 0,
    retryDelay: (attempt) =>
      Math.min(FIRST_RETRY_MS * 2 ** attempt, MAX_RETRY_MS),
  });
}

async function readDetail(userId: string, id: string): Promise<DetailEntry> {
  const key = playlistKeys.detail(userId, id);
  const previous = queryClient.getQueryData<DetailEntry>(key);
  const held =
    previous?.detail && !previous.detail.partial ? previous : undefined;
  let complete = false;

  if (!held) {
    void api.readUserPlaylist(id, { limit: FIRST_PAGE_SIZE }).then(
      (response) => {
        if (complete || response.notModified) return;
        queryClient.setQueryData<DetailEntry>(key, {
          detail: toDetail(response),
        });
      },
      () => undefined,
    );
  }

  try {
    const response = await api.readUserPlaylist(id, { etag: held?.etag });
    complete = true;
    if (response.notModified) return held ?? { detail: null };
    return { detail: toDetail(response), etag: response.etag };
  } catch (err) {
    complete = true;
    if (statusOf(err) === 404) return { detail: null, missing: err };
    throw err;
  }
}

function detailQuery(userId: string, id: string) {
  return queryOptions({
    queryKey: playlistKeys.detail(userId, id),
    queryFn: () => readDetail(userId, id),
    staleTime: 0,
    gcTime: DETAIL_GC_MS,
    retry: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
}

export function usePlaylistsList() {
  const userId = useSessionUserId();
  const query = useQuery(
    { ...listQuery(userId ?? ""), enabled: Boolean(userId) },
    queryClient,
  );
  return {
    data: (userId ? query.data : undefined) ?? EMPTY,
    error: query.error ?? query.failureReason ?? undefined,
    isLoading: Boolean(userId) && query.isPending && !query.failureReason,
  };
}

export function usePlaylist(id: string | null) {
  const userId = useSessionUserId();
  const enabled = Boolean(id && userId);
  const query = useQuery(
    { ...detailQuery(userId ?? "", id ?? ""), enabled },
    queryClient,
  );
  const entry = enabled ? query.data : undefined;
  const ownerId = entry?.detail?.ownerId;
  useWatch(
    "playlist",
    ownerId && ownerId !== userId ? id : null,
    () =>
      void queryClient.invalidateQueries({
        queryKey: playlistKeys.detail(userId ?? "", id ?? ""),
      }),
  );
  return {
    data: entry?.detail ?? null,
    error: (enabled ? query.error : null) ?? entry?.missing,
    isLoading: enabled && query.isPending,
  };
}

function updateList(update: (list: PlaylistList) => PlaylistList): void {
  const userId = sessionUserId();
  if (!userId) return;
  const key = playlistKeys.list(userId);
  const state = queryClient.getQueryState<PlaylistList>(key);
  const next = update(state?.data ?? EMPTY);
  queryClient.setQueryData(key, next, { updatedAt: state?.dataUpdatedAt ?? 0 });
  saveList(userId, next);
}

export function rememberCreatedPlaylist(playlist: UserPlaylist): void {
  updateList((list) =>
    list.playlists.some((p) => p.id === playlist.id)
      ? list
      : {
          playlists: [toSummary(playlist), ...list.playlists],
          total: list.total + 1,
        },
  );
}

export function evictPlaylistFromCache(id: string): void {
  updateList((list) => ({
    playlists: list.playlists.filter((p) => p.id !== id),
    total: Math.max(0, list.total - 1),
  }));
  const userId = sessionUserId();
  if (userId) {
    queryClient.removeQueries({ queryKey: playlistKeys.detail(userId, id) });
  }
}

export function applyPlaylistVisibility(id: string, isPublic: boolean): void {
  updateList((list) => ({
    ...list,
    playlists: list.playlists.map((p) =>
      p.id === id ? { ...p, isPublic } : p,
    ),
  }));
  const userId = sessionUserId();
  if (!userId) return;
  queryClient.setQueryData<DetailEntry>(
    playlistKeys.detail(userId, id),
    (entry) =>
      entry?.detail
        ? { ...entry, detail: { ...entry.detail, isPublic } }
        : entry,
  );
}

export function refreshPlaylists(): Promise<void> {
  return queryClient.invalidateQueries({ queryKey: playlistKeys.all });
}

if (typeof window !== "undefined") {
  subscribeAuthSession(() => {
    if (sessionUserId()) return;
    forgetSavedList();
    queryClient.removeQueries({ queryKey: playlistKeys.all });
  });
}
