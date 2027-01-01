import { api } from "@/shared/api";
import {
  MAX_CONCURRENT,
  MAX_LOAD_ATTEMPTS,
  activeRefreshes,
  applyMembership,
  emit,
  failedAttempts,
  hydrateFromQueryCache,
  isCurrent,
  loaded,
  loading,
  membership,
  playlistGenerations,
  state,
  storeItems,
} from "./playlistMembershipState";

interface PendingTask {
  id: string;
  session: number;
  generation: number;
  resolve: (value: Map<string, string>) => void;
  reject: (error: unknown) => void;
}

const RETRY_DELAY_MS = 1_000;
const queue: PendingTask[] = [];
const retryTimers = new Map<string, ReturnType<typeof setTimeout>>();
let active = 0;

function clearRetry(playlistId: string) {
  const timer = retryTimers.get(playlistId);
  if (!timer) return;
  clearTimeout(timer);
  retryTimers.delete(playlistId);
}

function scheduleRetry(playlistId: string, session: number) {
  if (
    retryTimers.has(playlistId) ||
    (failedAttempts.get(playlistId) ?? 0) >= MAX_LOAD_ATTEMPTS
  ) {
    return;
  }
  const timer = setTimeout(() => {
    retryTimers.delete(playlistId);
    if (
      session !== state.sessionGeneration ||
      loaded.has(playlistId) ||
      loading.has(playlistId) ||
      activeRefreshes.has(playlistId)
    ) {
      return;
    }
    void loadPlaylistMembership(playlistId).catch(() => undefined);
  }, RETRY_DELAY_MS);
  retryTimers.set(playlistId, timer);
}

function pump() {
  while (active < MAX_CONCURRENT && queue.length > 0) {
    const task = queue.shift()!;
    active += 1;
    void (async () => {
      try {
        const response = await api.readUserPlaylist(task.id);
        if (!isCurrent(task.session, task.id, task.generation)) {
          task.resolve(membership.get(task.id) ?? new Map());
          return;
        }
        if (response.notModified) {
          task.resolve(membership.get(task.id) ?? new Map());
          return;
        }
        clearRetry(task.id);
        const map = storeItems(response.items);
        applyMembership(task.id, map);
        task.resolve(map);
      } catch (error) {
        if (isCurrent(task.session, task.id, task.generation)) {
          failedAttempts.set(task.id, (failedAttempts.get(task.id) ?? 0) + 1);
          emit();
          scheduleRetry(task.id, task.session);
        }
        task.reject(error);
      } finally {
        active -= 1;
        pump();
      }
    })();
  }
}

export function loadPlaylistMembership(
  playlistId: string,
): Promise<Map<string, string>> {
  const existing = loading.get(playlistId);
  if (existing) return existing;
  if (loaded.has(playlistId)) {
    return Promise.resolve(membership.get(playlistId) ?? new Map());
  }
  const cached = hydrateFromQueryCache(playlistId);
  if (cached) return Promise.resolve(cached);
  const promise = new Promise<Map<string, string>>((resolve, reject) => {
    queue.push({
      id: playlistId,
      session: state.sessionGeneration,
      generation: playlistGenerations.get(playlistId) ?? 0,
      resolve,
      reject,
    });
  });
  loading.set(playlistId, promise);
  promise
    .catch(() => undefined)
    .finally(() => {
      if (loading.get(playlistId) === promise) loading.delete(playlistId);
    });
  pump();
  return promise;
}

export function discardPendingTasks() {
  const pending = queue.splice(0);
  for (const task of pending) {
    task.reject(new Error("playlist membership session changed"));
  }
  retryTimers.forEach((timer) => clearTimeout(timer));
  retryTimers.clear();
}
