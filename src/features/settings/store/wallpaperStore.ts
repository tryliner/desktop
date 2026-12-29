import { create } from "zustand";
import {
  clampFraming,
  defaultFraming,
  useMainMenuAppearanceStore,
  type Framing,
} from "./customizationStore";
import {
  deleteWallpaper,
  deleteWallpaperPlaylist,
  loadWallpaper,
  loadWallpaperPlaylist,
  saveWallpaper,
  saveWallpaperPlaylist,
  type StoredWallpaperSlide,
} from "./wallpaperStorage";

export const MAX_WALLPAPER_PLAYLIST_ITEMS = 15;
export const MAX_WALLPAPER_FILE_BYTES = 250 * 1024 * 1024;

export const WALLPAPER_ALL_ACCEPT =
  ".png,.jpg,.jpeg,.webp,.gif,.mp4,.webm,.mov,image/png,image/jpeg,image/webp,image/gif,video/mp4,video/webm,video/quicktime";
export const WALLPAPER_MOTION_ACCEPT =
  ".gif,.mp4,.webm,.mov,image/gif,video/mp4,video/webm,video/quicktime";
export const WALLPAPER_PLAYLIST_ACCEPT =
  ".png,.jpg,.jpeg,.webp,.gif,image/png,image/jpeg,image/webp,image/gif";

export interface WallpaperSlideItem {
  id: string;
  url: string;
  name: string;
  type: "image" | "video";
  animatedImage: boolean;
  framing: Framing;
}

export interface WallpaperMediaInfo {
  type: "image" | "video";
  animatedImage: boolean;
}

export function classifyWallpaperFile(file: {
  type: string;
  name: string;
}): WallpaperMediaInfo | null {
  const mime = file.type.toLowerCase();
  const name = file.name.toLowerCase();
  const isVideo =
    mime === "video/mp4" ||
    mime === "video/webm" ||
    mime === "video/quicktime" ||
    /\.(mp4|webm|mov)$/i.test(name);
  if (isVideo) return { type: "video", animatedImage: false };

  const isGif = mime === "image/gif" || /\.gif$/i.test(name);
  if (isGif) return { type: "image", animatedImage: true };

  const isStaticImage =
    mime === "image/png" ||
    mime === "image/jpeg" ||
    mime === "image/webp" ||
    /\.(png|jpe?g|webp)$/i.test(name);
  if (isStaticImage) return { type: "image", animatedImage: false };

  return null;
}

export function pickNextSlideIndex(
  currentIndex: number,
  length: number,
  shuffle: boolean,
  random: () => number = Math.random,
): number {
  if (length <= 1) return 0;
  const safeCurrent = ((currentIndex % length) + length) % length;
  if (!shuffle) return (safeCurrent + 1) % length;
  const offset = 1 + Math.floor(random() * (length - 1));
  return (safeCurrent + offset) % length;
}

function createSlideId(): string {
  if (
    typeof crypto !== "undefined" &&
    typeof crypto.randomUUID === "function"
  ) {
    return crypto.randomUUID();
  }
  return `slide-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

interface WallpaperState {
  url: string | null;
  name: string | null;
  type: "image" | "video" | null;
  animatedImage: boolean;
  playlist: WallpaperSlideItem[];
  activeSlideIndex: number;
  loading: boolean;
  error: string | null;
  load: () => Promise<void>;
  setFile: (file: File, framing?: Partial<Framing>) => Promise<boolean>;
  clear: () => Promise<void>;
  addPlaylistFiles: (
    files: File[],
  ) => Promise<{ added: number; skipped: number }>;
  removePlaylistSlide: (id: string) => Promise<void>;
  updatePlaylistSlideFraming: (
    id: string,
    framing: Partial<Framing>,
  ) => Promise<void>;
  reorderPlaylistSlide: (fromIndex: number, toIndex: number) => Promise<void>;
  clearPlaylist: () => Promise<void>;
  setActiveSlideIndex: (index: number) => void;
  advanceSlide: (shuffle?: boolean) => void;
}

let loadPromise: Promise<void> | null = null;
let currentUrl: string | null = null;
let storedSlides: StoredWallpaperSlide[] = [];
const slideUrls = new Map<string, string>();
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

function hydrateSlides(slides: StoredWallpaperSlide[]): WallpaperSlideItem[] {
  const keepIds = new Set(slides.map((s) => s.id));
  for (const [id, url] of slideUrls.entries()) {
    if (!keepIds.has(id)) {
      URL.revokeObjectURL(url);
      slideUrls.delete(id);
    }
  }
  storedSlides = slides;
  return slides.map((slide) => {
    let url = slideUrls.get(slide.id);
    if (!url) {
      url = URL.createObjectURL(slide.blob);
      slideUrls.set(slide.id, url);
    }
    const animatedImage =
      slide.type === "image" &&
      (slide.blob.type === "image/gif" || /\.gif$/i.test(slide.name));
    return {
      id: slide.id,
      url,
      name: slide.name,
      type: slide.type,
      animatedImage,
      framing: clampFraming(slide.framing),
    };
  });
}

function setPlaylistState(slides: StoredWallpaperSlide[]) {
  const hydrated = hydrateSlides(slides);
  useWallpaperStore.setState((state) => ({
    playlist: hydrated,
    activeSlideIndex:
      hydrated.length === 0
        ? 0
        : Math.min(state.activeSlideIndex, hydrated.length - 1),
  }));
}

export const useWallpaperStore = create<WallpaperState>((set, get) => ({
  url: null,
  name: null,
  type: null,
  animatedImage: false,
  playlist: [],
  activeSlideIndex: 0,
  loading: false,
  error: null,

  load: () => {
    if (loadPromise) return loadPromise;
    const loadRevision = revision;
    set({ loading: true, error: null });
    loadPromise = Promise.all([
      loadWallpaper().catch(() => null),
      loadWallpaperPlaylist().catch(() => [] as StoredWallpaperSlide[]),
    ])
      .then(([wallpaper, slides]) => {
        if (revision !== loadRevision) return;
        setAsset(
          wallpaper?.blob ?? null,
          wallpaper?.name ?? null,
          wallpaper?.type ?? null,
        );
        setPlaylistState(slides);
      })
      .catch(() => set({ error: "Could not load the saved wallpaper." }))
      .finally(() => {
        loadPromise = null;
        set({ loading: false });
      });
    return loadPromise;
  },

  setFile: async (file, framing) => {
    revision += 1;
    const classified = classifyWallpaperFile(file);
    if (!classified) {
      set({ error: "Choose a PNG, JPG, WebP, GIF, MP4, WebM, or MOV file." });
      return false;
    }
    if (file.size > MAX_WALLPAPER_FILE_BYTES) {
      set({ error: "Wallpaper files must be 250 MB or smaller." });
      return false;
    }
    set({ loading: true, error: null });
    try {
      await saveWallpaper({
        blob: file,
        name: file.name,
        type: classified.type,
      });
      if (framing) {
        useMainMenuAppearanceStore.getState().setAllFraming(framing);
      }
      setAsset(file, file.name, classified.type);
      return true;
    } catch {
      set({ error: "Could not save the wallpaper on this device." });
      return false;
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

  addPlaylistFiles: async (files) => {
    revision += 1;
    const remaining = Math.max(
      0,
      MAX_WALLPAPER_PLAYLIST_ITEMS - storedSlides.length,
    );
    if (remaining === 0) {
      set({
        error: `Background playlists can hold up to ${MAX_WALLPAPER_PLAYLIST_ITEMS} images.`,
      });
      return { added: 0, skipped: files.length };
    }

    const accepted: StoredWallpaperSlide[] = [];
    let skipped = 0;

    for (const file of files) {
      if (accepted.length >= remaining) {
        skipped += 1;
        continue;
      }
      const classified = classifyWallpaperFile(file);
      if (
        !classified ||
        classified.type !== "image" ||
        file.size > MAX_WALLPAPER_FILE_BYTES
      ) {
        skipped += 1;
        continue;
      }
      accepted.push({
        id: createSlideId(),
        blob: file,
        name: file.name,
        type: "image",
        framing: { ...defaultFraming },
      });
    }

    if (accepted.length === 0) {
      set({ error: "Choose PNG, JPG, WebP, or GIF images for the playlist." });
      return { added: 0, skipped };
    }

    set({ loading: true, error: null });
    try {
      const nextSlides = [...storedSlides, ...accepted];
      await saveWallpaperPlaylist(nextSlides);
      setPlaylistState(nextSlides);
      if (skipped > 0) {
        set({
          error: `Added ${accepted.length} image(s). Up to ${MAX_WALLPAPER_PLAYLIST_ITEMS} images are allowed.`,
        });
      }
      return { added: accepted.length, skipped };
    } catch {
      set({ error: "Could not save the wallpaper playlist on this device." });
      return { added: 0, skipped: files.length };
    } finally {
      set({ loading: false });
    }
  },

  removePlaylistSlide: async (id) => {
    revision += 1;
    const nextSlides = storedSlides.filter((slide) => slide.id !== id);
    set({ loading: true, error: null });
    try {
      if (nextSlides.length === 0) {
        await deleteWallpaperPlaylist();
      } else {
        await saveWallpaperPlaylist(nextSlides);
      }
      setPlaylistState(nextSlides);
    } catch {
      set({ error: "Could not update the wallpaper playlist." });
    } finally {
      set({ loading: false });
    }
  },

  updatePlaylistSlideFraming: async (id, framing) => {
    revision += 1;
    const normalized = clampFraming(framing);
    const nextSlides = storedSlides.map((slide) =>
      slide.id === id ? { ...slide, framing: normalized } : slide,
    );
    set({ loading: true, error: null });
    try {
      await saveWallpaperPlaylist(nextSlides);
      setPlaylistState(nextSlides);
    } catch {
      set({ error: "Could not save slide crop." });
    } finally {
      set({ loading: false });
    }
  },

  reorderPlaylistSlide: async (fromIndex, toIndex) => {
    if (
      fromIndex === toIndex ||
      fromIndex < 0 ||
      toIndex < 0 ||
      fromIndex >= storedSlides.length ||
      toIndex >= storedSlides.length
    ) {
      return;
    }
    revision += 1;
    const nextSlides = [...storedSlides];
    const [moved] = nextSlides.splice(fromIndex, 1);
    nextSlides.splice(toIndex, 0, moved);
    set({ loading: true, error: null });
    try {
      await saveWallpaperPlaylist(nextSlides);
      setPlaylistState(nextSlides);
    } catch {
      set({ error: "Could not reorder the wallpaper playlist." });
    } finally {
      set({ loading: false });
    }
  },

  clearPlaylist: async () => {
    revision += 1;
    set({ loading: true, error: null });
    try {
      await deleteWallpaperPlaylist();
      setPlaylistState([]);
    } catch {
      set({ error: "Could not clear the wallpaper playlist." });
    } finally {
      set({ loading: false });
    }
  },

  setActiveSlideIndex: (index) => {
    const length = get().playlist.length;
    if (length === 0) {
      set({ activeSlideIndex: 0 });
      return;
    }
    set({ activeSlideIndex: ((index % length) + length) % length });
  },

  advanceSlide: (shuffle = false) => {
    const { playlist, activeSlideIndex } = get();
    if (playlist.length <= 1) return;
    set({
      activeSlideIndex: pickNextSlideIndex(
        activeSlideIndex,
        playlist.length,
        shuffle,
      ),
    });
  },
}));
