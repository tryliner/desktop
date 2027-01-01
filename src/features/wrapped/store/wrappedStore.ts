import { create } from "zustand";
import type { WrappedReport } from "@/shared/api";

interface WrappedState {
  report: WrappedReport | null;
  show: (report: WrappedReport) => void;
  close: () => void;
}

export const useWrappedStore = create<WrappedState>()((set) => ({
  report: null,
  show: (report) => set({ report }),
  close: () => set({ report: null }),
}));
