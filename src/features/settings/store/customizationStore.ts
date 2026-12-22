import { useTheme } from "next-themes";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { usePageBackdropStore } from "@/shared/lib";

export const defaultFraming = { focusX: 50, focusY: 50, zoom: 112 };
type Framing = typeof defaultFraming;

interface MainMenuAppearanceState extends Framing {
  setFraming: (axis: keyof Framing, value: number) => void;
  resetFraming: () => void;
  blur: number;
  dim: number;
  setBlur: (blur: number) => void;
  setDim: (dim: number) => void;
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
            Math.min(zoom ? 200 : 100, Math.round(value)),
          ),
        });
      },
      resetFraming: () => set(defaultFraming),
      blur: 56,
      dim: 0.22,
      setBlur: (blur) => set({ blur: Math.min(100, Math.max(0, blur)) }),
      setDim: (dim) => set({ dim: Math.min(0.8, Math.max(0, dim)) }),
    }),
    {
      name: "liner_main_menu_appearance",
      storage: createJSONStorage(() => localStorage),
      partialize: ({ blur, dim, focusX, focusY, zoom }) => ({
        blur,
        dim,
        focusX,
        focusY,
        zoom,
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
