export interface WallpaperFraming {
  focusX: number;
  focusY: number;
  zoom: number;
}

export interface StoredWallpaper {
  blob: Blob;
  name: string;
  type: "image" | "video";
}

export interface StoredWallpaperSlide {
  id: string;
  blob: Blob;
  name: string;
  type: "image" | "video";
  framing: WallpaperFraming;
}

const DB_NAME = "liner_wallpaper_v1";
const STORE_NAME = "wallpapers";
const WALLPAPER_KEY = "main-menu";
const PLAYLIST_KEY = "main-menu-playlist";
let dbPromise: Promise<IDBDatabase> | null = null;

function openDatabase(): Promise<IDBDatabase> {
  if (typeof indexedDB === "undefined")
    return Promise.reject(new Error("Wallpaper storage is unavailable."));
  dbPromise ??= new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () =>
      request.result.createObjectStore(STORE_NAME);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  return dbPromise;
}

export async function saveWallpaper(wallpaper: StoredWallpaper) {
  const db = await openDatabase();
  await new Promise<void>((resolve, reject) => {
    const request = db
      .transaction(STORE_NAME, "readwrite")
      .objectStore(STORE_NAME)
      .put(wallpaper, WALLPAPER_KEY);
    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error);
  });
}

export async function loadWallpaper(): Promise<StoredWallpaper | null> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const request = db
      .transaction(STORE_NAME, "readonly")
      .objectStore(STORE_NAME)
      .get(WALLPAPER_KEY);
    request.onsuccess = () =>
      resolve((request.result as StoredWallpaper) ?? null);
    request.onerror = () => reject(request.error);
  });
}

export async function deleteWallpaper() {
  const db = await openDatabase();
  await new Promise<void>((resolve, reject) => {
    const request = db
      .transaction(STORE_NAME, "readwrite")
      .objectStore(STORE_NAME)
      .delete(WALLPAPER_KEY);
    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error);
  });
}

export async function saveWallpaperPlaylist(slides: StoredWallpaperSlide[]) {
  const db = await openDatabase();
  await new Promise<void>((resolve, reject) => {
    const request = db
      .transaction(STORE_NAME, "readwrite")
      .objectStore(STORE_NAME)
      .put(slides, PLAYLIST_KEY);
    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error);
  });
}

export async function loadWallpaperPlaylist(): Promise<StoredWallpaperSlide[]> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const request = db
      .transaction(STORE_NAME, "readonly")
      .objectStore(STORE_NAME)
      .get(PLAYLIST_KEY);
    request.onsuccess = () => {
      const result = request.result;
      resolve(Array.isArray(result) ? (result as StoredWallpaperSlide[]) : []);
    };
    request.onerror = () => reject(request.error);
  });
}

export async function deleteWallpaperPlaylist() {
  const db = await openDatabase();
  await new Promise<void>((resolve, reject) => {
    const request = db
      .transaction(STORE_NAME, "readwrite")
      .objectStore(STORE_NAME)
      .delete(PLAYLIST_KEY);
    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error);
  });
}
