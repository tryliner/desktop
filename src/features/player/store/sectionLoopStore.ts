import { create } from "zustand";

export const MIN_SECTION_MS = 1_000;

export interface SectionLoop {
  startMs: number;
  endMs: number | null;
}

interface SectionLoopStore {
  section: SectionLoop | null;
  markNext: (positionMs: number) => void;
  moveStart: (startMs: number) => void;
  moveEnd: (endMs: number) => void;
  clear: () => void;
}

export const useSectionLoopStore = create<SectionLoopStore>()((set) => ({
  section: null,
  markNext: (positionMs) =>
    set(({ section }) => {
      if (section && section.endMs !== null) return { section: null };
      if (section && positionMs - section.startMs >= MIN_SECTION_MS) {
        return { section: { startMs: section.startMs, endMs: positionMs } };
      }
      return { section: { startMs: positionMs, endMs: null } };
    }),
  moveStart: (startMs) =>
    set(({ section }) => {
      if (!section) return {};
      const latest = (section.endMs ?? Infinity) - MIN_SECTION_MS;
      return {
        section: {
          ...section,
          startMs: Math.max(0, Math.min(latest, startMs)),
        },
      };
    }),
  moveEnd: (endMs) =>
    set(({ section }) => {
      if (!section) return {};
      const earliest = section.startMs + MIN_SECTION_MS;
      return { section: { ...section, endMs: Math.max(earliest, endMs) } };
    }),
  clear: () => set({ section: null }),
}));
