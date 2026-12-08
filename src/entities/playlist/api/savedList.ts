import type { PlaylistList } from "../model/types";

const SAVED_LIST_KEY = "liner_playlists_list_v1";

export function readSavedList(userId: string): PlaylistList | undefined {
  try {
    const raw = localStorage.getItem(SAVED_LIST_KEY);
    if (!raw) return undefined;
    const saved = JSON.parse(raw) as { userId?: string; list?: PlaylistList };
    return saved.userId === userId && saved.list ? saved.list : undefined;
  } catch {
    return undefined;
  }
}

export function saveList(userId: string, list: PlaylistList): void {
  try {
    localStorage.setItem(SAVED_LIST_KEY, JSON.stringify({ userId, list }));
  } catch {
    return;
  }
}

export function forgetSavedList(): void {
  try {
    localStorage.removeItem(SAVED_LIST_KEY);
  } catch {
    return;
  }
}
