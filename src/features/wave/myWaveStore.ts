import { create } from "zustand";
import { persist } from "zustand/middleware";

export type WaveBalance = "familiar" | "balanced" | "discovery";

const MAX_RECENT_WAVE_IDS = 120;

interface MyWaveStoreState {
  balance: WaveBalance;
  recentIds: string[];
  tasteArtists: string[];
  coldStart: boolean;
  isLoading: boolean;
  error: string | null;
  setBalance: (balance: WaveBalance) => void;
  rememberTracks: (ids: readonly string[]) => void;
  setMeta: (meta: { tasteArtists: string[]; coldStart: boolean }) => void;
  setLoading: (loading: boolean, error?: string | null) => void;
  clearHistory: () => void;
}

export const useMyWaveStore = create<MyWaveStoreState>()(
  persist(
    (set) => ({
      balance: "balanced",
      recentIds: [],
      tasteArtists: [],
      coldStart: false,
      isLoading: false,
      error: null,

      setBalance: (balance) => set({ balance }),

      rememberTracks: (ids) =>
        set((state) => {
          if (ids.length === 0) return state;
          const merged = [...state.recentIds];
          for (const id of ids) {
            if (!id) continue;
            const existing = merged.indexOf(id);
            if (existing >= 0) merged.splice(existing, 1);
            merged.push(id);
          }
          return {
            recentIds: merged.slice(-MAX_RECENT_WAVE_IDS),
          };
        }),

      setMeta: ({ tasteArtists, coldStart }) =>
        set({
          tasteArtists: tasteArtists.slice(0, 4),
          coldStart,
        }),

      setLoading: (isLoading, error = null) => set({ isLoading, error }),

      clearHistory: () => set({ recentIds: [] }),
    }),
    {
      name: "liner_my_wave_v1",
      partialize: (state) => ({
        balance: state.balance,
        recentIds: state.recentIds,
        tasteArtists: state.tasteArtists,
      }),
    },
  ),
);
