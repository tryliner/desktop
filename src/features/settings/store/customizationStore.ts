import { useTheme } from "next-themes";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { usePageBackdropStore } from "@/shared/lib";

export const defaultFraming = { focusX: 50, focusY: 50, zoom: 112 };
export type Framing = typeof defaultFraming;
export type WallpaperMode = "single" | "playlist";

export const MIN_PLAYLIST_INTERVAL_SEC = 2;
export const MAX_PLAYLIST_INTERVAL_SEC = 120;
export const DEFAULT_PLAYLIST_INTERVAL_SEC = 8;

export function clampFraming(framing: Partial<Framing>): Framing {
  const clamp = (val: unknown, fallback: number, min: number, max: number) =>
    typeof val === "number" && Number.isFinite(val)
      ? Math.max(min, Math.min(max, Math.round(val)))
      : fallback;
  return {
    focusX: clamp(framing.focusX, defaultFraming.focusX, 0, 100),
    focusY: clamp(framing.focusY, defaultFraming.focusY, 0, 100),
    zoom: clamp(framing.zoom, defaultFraming.zoom, 100, 250),
  };
}

export function clampPlaylistIntervalSec(seconds: number): number {
  if (!Number.isFinite(seconds)) return DEFAULT_PLAYLIST_INTERVAL_SEC;
  return Math.max(
    MIN_PLAYLIST_INTERVAL_SEC,
    Math.min(MAX_PLAYLIST_INTERVAL_SEC, Math.round(seconds)),
  );
}

interface MainMenuAppearanceState extends Framing {
  setFraming: (axis: keyof Framing, value: number) => void;
  setAllFraming: (framing: Partial<Framing>) => void;
  resetFraming: () => void;
  blur: number;
  dim: number;
  setBlur: (blur: number) => void;
  setDim: (dim: number) => void;
  wallpaperMode: WallpaperMode;
  setWallpaperMode: (mode: WallpaperMode) => void;
  playlistIntervalSec: number;
  setPlaylistIntervalSec: (seconds: number) => void;
  playlistShuffle: boolean;
  setPlaylistShuffle: (shuffle: boolean) => void;
}

export const useMainMenuAppearanceStore = create<MainMenuAppearanceState>()(
  persist(
    (set) => ({
      ...defaultFraming,
      setFraming: (axis, value) => {
        if (!Number.isFinite(value)) return;
        const zoom = axis === "zoom";
        set({
          [axis]: Math.max(
            zoom ? 100 : 0,
            Math.min(zoom ? 250 : 100, Math.round(value)),
          ),
        });
      },
      setAllFraming: (framing) => set(clampFraming(framing)),
      resetFraming: () => set(defaultFraming),
      blur: 56,
      dim: 0.22,
      setBlur: (blur) => set({ blur: Math.min(100, Math.max(0, blur)) }),
      setDim: (dim) => set({ dim: Math.min(0.8, Math.max(0, dim)) }),
      wallpaperMode: "single",
      setWallpaperMode: (wallpaperMode) =>
        set({
          wallpaperMode: wallpaperMode === "playlist" ? "playlist" : "single",
        }),
      playlistIntervalSec: DEFAULT_PLAYLIST_INTERVAL_SEC,
      setPlaylistIntervalSec: (seconds) =>
        set({ playlistIntervalSec: clampPlaylistIntervalSec(seconds) }),
      playlistShuffle: false,
      setPlaylistShuffle: (playlistShuffle) =>
        set({ playlistShuffle: Boolean(playlistShuffle) }),
    }),
    {
      name: "liner_main_menu_appearance",
      storage: createJSONStorage(() => localStorage),
      partialize: ({
        blur,
        dim,
        focusX,
        focusY,
        zoom,
        wallpaperMode,
        playlistIntervalSec,
        playlistShuffle,
      }) => ({
        blur,
        dim,
        focusX,
        focusY,
        zoom,
        wallpaperMode,
        playlistIntervalSec,
        playlistShuffle,
      }),
    },
  ),
);

function getIsDarkTheme(): boolean {
  if (typeof document === "undefined") return false;
  const attr = document.documentElement.getAttribute("data-theme");
  if (attr === "dark") return true;
  if (attr === "light") return false;
  try {
    const saved = localStorage.getItem("theme");
    if (saved === "dark") return true;
    if (saved === "light") return false;
  } catch {}
  return window.matchMedia?.("(prefers-color-scheme: dark)")?.matches ?? false;
}

export function useIsDarkTheme(): boolean {
  const { resolvedTheme } = useTheme();
  return resolvedTheme ? resolvedTheme === "dark" : getIsDarkTheme();
}

export function useEffectiveCoverGlow(): boolean {
  return useIsDarkTheme();
}

export function useHasPageBackdrop(): boolean {
  const coverGlow = useEffectiveCoverGlow();
  const hasCover = usePageBackdropStore((s) => Boolean(s.coverUrl));
  return coverGlow && hasCover;
}
