import { bestEffort } from "@/shared/lib/bestEffort";

export const DB_NAME = "liner_db_v1";
export const DB_VERSION = 4;

export function upgradeLinerDb(
  request: IDBOpenDBRequest,
  oldVersion: number,
): void {
  const db = request.result;

  if (!db.objectStoreNames.contains("tracks")) {
    const trackStore = db.createObjectStore("tracks", { keyPath: "id" });
    trackStore.createIndex("savedAt", "savedAt", { unique: false });
  }

  if (!db.objectStoreNames.contains("audio")) {
    const audioStore = db.createObjectStore("audio", {
      keyPath: "trackId",
    });
    audioStore.createIndex("savedAt", "savedAt", { unique: false });
    audioStore.createIndex("byteSize", "byteSize", { unique: false });
    audioStore.createIndex("lastPlayedAt", "lastPlayedAt", {
      unique: false,
    });
  } else {
    const audioStore = request.transaction?.objectStore("audio");
    if (audioStore && !audioStore.indexNames.contains("lastPlayedAt")) {
      audioStore.createIndex("lastPlayedAt", "lastPlayedAt", {
        unique: false,
      });
    }
  }

  if (!db.objectStoreNames.contains("lyrics")) {
    const lyricsStore = db.createObjectStore("lyrics", {
      keyPath: "trackId",
    });
    lyricsStore.createIndex("lastCheckedAt", "lastCheckedAt", {
      unique: false,
    });
    lyricsStore.createIndex("syncLevel", "syncLevel", { unique: false });
  } else if (oldVersion < 4) {
    bestEffort(() => request.transaction?.objectStore("lyrics").clear());
  }

  if (!db.objectStoreNames.contains("artists")) {
    const artistStore = db.createObjectStore("artists", {
      keyPath: "id",
    });
    artistStore.createIndex("lastCheckedAt", "lastCheckedAt", {
      unique: false,
    });
  }
}

export function rememberLimited<T>(
  map: Map<string, T>,
  key: string,
  value: T,
  limit: number,
): void {
  map.delete(key);
  map.set(key, value);
  while (map.size > limit) {
    const oldest = map.keys().next().value;
    if (oldest === undefined) break;
    map.delete(oldest);
  }
}
