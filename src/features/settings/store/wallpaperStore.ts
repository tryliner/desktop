import { create } from "zustand";
import {
  deleteWallpaper,
  loadWallpaper,
  saveWallpaper,
} from "./wallpaperStorage";

interface WallpaperState {
  url: string | null;
  name: string | null;
  type: "image" | "video" | null;
  animatedImage: boolean;
  loading: boolean;
  error: string | null;
  load: () => Promise<void>;
  setFile: (file: File) => Promise<void>;
  clear: () => Promise<void>;
}

let loadPromise: Promise<void> | null = null;
let currentUrl: string | null = null;
let revision = 0;

function setAsset(
  blob: Blob | null,
  name: string | null,
  type: "image" | "video" | null,
) {
  if (currentUrl) URL.revokeObjectURL(currentUrl);
  currentUrl = blob ? URL.createObjectURL(blob) : null;
  const animatedImage =
    type === "image" &&
    (blob?.type === "image/gif" || /\.gif$/i.test(name ?? ""));
  useWallpaperStore.setState({ url: currentUrl, name, type, animatedImage });
}

export const useWallpaperStore = create<WallpaperState>((set) => ({
  url: null,
  name: null,
  type: null,
  animatedImage: false,
  loading: false,
  error: null,
  load: () => {
    if (loadPromise) return loadPromise;
    const loadRevision = revision;
    set({ loading: true, error: null });
    loadPromise = loadWallpaper()
      .then((wallpaper) => {
        if (revision === loadRevision)
          setAsset(
            wallpaper?.blob ?? null,
            wallpaper?.name ?? null,
            wallpaper?.type ?? null,
          );
      })
      .catch(() => set({ error: "Could not load the saved wallpaper." }))
      .finally(() => {
        loadPromise = null;
        set({ loading: false });
      });
    return loadPromise;
  },
  setFile: async (file) => {
    revision += 1;
    const video =
      file.type === "video/mp4" || file.name.toLowerCase().endsWith(".mp4");
    const image =
      file.type === "image/jpeg" ||
      file.type === "image/png" ||
      file.type === "image/gif" ||
      /\.(jpe?g|png|gif)$/i.test(file.name);
    if (!video && !image) {
      set({ error: "Choose a JPG, PNG, GIF, or MP4 file." });
      return;
    }
    if (file.size > 250 * 1024 * 1024) {
      set({ error: "Wallpaper files must be 250 MB or smaller." });
      return;
    }
    set({ loading: true, error: null });
    try {
      const type = video ? "video" : "image";
      await saveWallpaper({ blob: file, name: file.name, type });
      setAsset(file, file.name, type);
    } catch {
      set({ error: "Could not save the wallpaper on this device." });
    } finally {
      set({ loading: false });
    }
  },
  clear: async () => {
    revision += 1;
    set({ loading: true, error: null });
    try {
      await deleteWallpaper();
      setAsset(null, null, null);
    } catch {
      set({ error: "Could not remove the saved wallpaper." });
    } finally {
      set({ loading: false });
    }
  },
}));
