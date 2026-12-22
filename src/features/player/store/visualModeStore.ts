import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import type { LyricsMotionMode } from "@/features/lyrics/canvas/types";

export type VisualMode = "full" | "balanced" | "lite";

export const VISUAL_MODES: VisualMode[] = ["full", "balanced", "lite"];

export interface VisualModeState {
  mode: VisualMode;
  lyricsMotion: LyricsMotionMode;
  lyricsOpacity: number;
  ambientAvailable: boolean;
  setMode: (mode: VisualMode) => void;
  setLyricsMotion: (motion: LyricsMotionMode) => void;
  setLyricsOpacity: (opacity: number) => void;
  setAmbientAvailable: (available: boolean) => void;
}

export const useVisualModeStore = create<VisualModeState>()(
  persist(
    (set) => ({
      mode: "full",
      lyricsMotion: "smooth",
      lyricsOpacity: 1,
      ambientAvailable: false,
      setMode: (mode) => set({ mode }),
      setLyricsMotion: (lyricsMotion) => set({ lyricsMotion }),
      setLyricsOpacity: (lyricsOpacity) =>
        set({ lyricsOpacity: Math.min(1, Math.max(0.35, lyricsOpacity)) }),
      setAmbientAvailable: (ambientAvailable) => set({ ambientAvailable }),
    }),
    {
      name: "liner_visual_mode",
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        mode: state.mode,
        lyricsMotion: state.lyricsMotion,
        lyricsOpacity: state.lyricsOpacity,
      }),
    },
  ),
);

export const useAmbientEnabled = () =>
  useVisualModeStore((s) => s.mode !== "lite");

export const useLyricsEdgeFade = () =>
  useVisualModeStore((s) => s.mode !== "lite");

export const useLyricsEdgeBlur = () =>
  useVisualModeStore((s) => s.mode === "full");

export const useKawarpEnabled = () =>
  useVisualModeStore((s) => s.mode !== "lite");

export const useGlassBlur = () => useVisualModeStore((s) => s.mode === "full");
