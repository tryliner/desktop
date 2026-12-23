import type { CatalogPlaylistDetails } from "@/shared/contracts";
import {
  clearDbStore,
  deleteDbEntry,
  deleteDbPrefix,
  estimateDbBytes,
  pruneDbEntries,
  readDbEntry,
  writeDbEntry,
} from "./accountPlaylistDb";
import {
  hashYoutubeAccountKey,
  normalizeYoutubePlaylistId,
  type YoutubeAccountPlaylist,
} from "./accountPlaylistDiff";

export {
  hashYoutubeAccountKey,
  hasYoutubePlaylistChanged,
  haveYoutubePlaylistsChanged,
  normalizeYoutubePlaylistId,
  type YoutubeAccountPlaylist,
} from "./accountPlaylistDiff";

export interface CachedYoutubePlaylist {
  playlist: CatalogPlaylistDetails;
  updatedAt: number;
}

export interface CachedYoutubePlaylistList {
  playlists: YoutubeAccountPlaylist[];
  updatedAt: number;
}

type StoredEntry = CachedYoutubePlaylist | CachedYoutubePlaylistList;

const MAX_AGE_MS = 14 * 24 * 60 * 60 * 1000;
const MAX_ENTRIES = 60;

const memEntries = new Map<string, StoredEntry>();
const scopeVersions = new Map<string, number>();
let globalVersion = 0;

function scopePrefix(accountKey: string): string | null {
  const trimmed = accountKey.trim();
  return trimmed ? `${hashYoutubeAccountKey(trimmed)}:` : null;
}

function playlistKey(accountKey: string, playlistId: string): string | null {
  const prefix = scopePrefix(accountKey);
  const normalized = normalizeYoutubePlaylistId(playlistId);
  return prefix && normalized ? `${prefix}playlist:${normalized}` : null;
}

function listKey(accountKey: string): string | null {
  const prefix = scopePrefix(accountKey);
  return prefix ? `${prefix}list` : null;
}

function isFresh(updatedAt: number): boolean {
  return Number.isFinite(updatedAt) && Date.now() - updatedAt <= MAX_AGE_MS;
}

function remember(key: string, entry: StoredEntry): void {
  memEntries.delete(key);
  memEntries.set(key, entry);
  while (memEntries.size > MAX_ENTRIES) {
    const oldest = memEntries.keys().next().value;
    if (oldest === undefined) break;
    memEntries.delete(oldest);
  }
}

function versionOf(prefix: string): number {
  return globalVersion + (scopeVersions.get(prefix) ?? 0);
}

function updatedAtOf(value: unknown): number {
  if (!value || typeof value !== "object") return 0;
  const updatedAt = (value as { updatedAt?: unknown }).updatedAt;
  return typeof updatedAt === "number" ? updatedAt : 0;
}

function peekEntry<T extends StoredEntry>(key: string | null): T | null {
  const entry = key ? memEntries.get(key) : undefined;
  if (!key || !entry) return null;
  if (!isFresh(entry.updatedAt)) {
    memEntries.delete(key);
    void deleteDbEntry(key);
    return null;
  }
  return entry as T;
}

async function readEntry<T extends StoredEntry>(
  accountKey: string,
  key: string | null,
): Promise<T | null> {
  const prefix = scopePrefix(accountKey);
  if (!prefix || !key) return null;
  const mem = peekEntry<T>(key);
  if (mem) return mem;
  const version = versionOf(prefix);
  const stored = await readDbEntry<T>(key);
  if (versionOf(prefix) !== version || !stored || typeof stored !== "object") {
    return null;
  }
  if (!isFresh(stored.updatedAt)) {
    void deleteDbEntry(key);
    return null;
  }
  remember(key, stored);
  return stored;
}

async function writeEntry<T extends StoredEntry>(
  accountKey: string,
  key: string | null,
  entry: T,
  prune: boolean,
): Promise<T | null> {
  const prefix = scopePrefix(accountKey);
  if (!prefix || !key) return null;
  const version = versionOf(prefix);
  remember(key, entry);
  await writeDbEntry(key, entry);
  if (versionOf(prefix) !== version) return null;
  if (prune) await pruneDbEntries(MAX_ENTRIES, updatedAtOf);
  return entry;
}

export function peekCachedYoutubePlaylist(
  accountKey: string,
  playlistId: string,
): CachedYoutubePlaylist | null {
  return peekEntry<CachedYoutubePlaylist>(playlistKey(accountKey, playlistId));
}

export function readCachedYoutubePlaylist(
  accountKey: string,
  playlistId: string,
): Promise<CachedYoutubePlaylist | null> {
  return readEntry<CachedYoutubePlaylist>(
    accountKey,
    playlistKey(accountKey, playlistId),
  );
}

export function writeCachedYoutubePlaylist(
  accountKey: string,
  playlist: CatalogPlaylistDetails,
): Promise<CachedYoutubePlaylist | null> {
  return writeEntry(
    accountKey,
    playlistKey(accountKey, playlist.id),
    { playlist, updatedAt: Date.now() },
    true,
  );
}

export function peekCachedYoutubePlaylists(
  accountKey: string,
): CachedYoutubePlaylistList | null {
  return peekEntry<CachedYoutubePlaylistList>(listKey(accountKey));
}

export function readCachedYoutubePlaylists(
  accountKey: string,
): Promise<CachedYoutubePlaylistList | null> {
  return readEntry<CachedYoutubePlaylistList>(accountKey, listKey(accountKey));
}

export function writeCachedYoutubePlaylists(
  accountKey: string,
  playlists: YoutubeAccountPlaylist[],
): Promise<CachedYoutubePlaylistList | null> {
  return writeEntry(
    accountKey,
    listKey(accountKey),
    { playlists, updatedAt: Date.now() },
    false,
  );
}

export async function clearYoutubePlaylistCache(
  accountKey?: string,
): Promise<void> {
  if (accountKey !== undefined) {
    const prefix = scopePrefix(accountKey);
    if (!prefix) return;
    scopeVersions.set(prefix, (scopeVersions.get(prefix) ?? 0) + 1);
    for (const key of memEntries.keys()) {
      if (key.startsWith(prefix)) memEntries.delete(key);
    }
    await deleteDbPrefix(prefix);
    return;
  }
  globalVersion += 1;
  memEntries.clear();
  await clearDbStore();
}

export async function getYoutubePlaylistCacheBytes(): Promise<number> {
  const dbBytes = await estimateDbBytes();
  if (dbBytes !== null) return dbBytes;
  let bytes = 0;
  for (const [key, entry] of memEntries.entries()) {
    try {
      bytes += key.length * 2 + JSON.stringify(entry).length * 2;
    } catch {
      bytes += key.length * 2;
    }
  }
  return bytes;
}
