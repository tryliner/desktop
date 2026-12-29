import { create } from "zustand";
import { persist } from "zustand/middleware";

export const homeSectionIds = [
  "myWave",
  "dailyMixes",
  "popularAlbums",
  "whatEveryonesOn",
  "jumpBackIn",
  "mostListened",
  "mostSaved",
] as const;
export type HomeSectionId = (typeof homeSectionIds)[number];
interface HomeSection {
  id: HomeSectionId;
  pinned: boolean;
  visible: boolean;
}

function defaults(): HomeSection[] {
  return homeSectionIds.map((id) => ({ id, pinned: false, visible: true }));
}

function pinsFirst(sections: HomeSection[]) {
  return [
    ...sections.filter((s) => s.pinned),
    ...sections.filter((s) => !s.pinned),
  ];
}

function restoreSections(stored: unknown): HomeSection[] {
  const sections: HomeSection[] = [];
  if (Array.isArray(stored)) {
    for (const item of stored) {
      if (
        !item ||
        !homeSectionIds.includes(item.id) ||
        sections.some((s) => s.id === item.id)
      )
        continue;
      sections.push({
        id: item.id,
        pinned: item.pinned === true,
        visible: item.visible !== false,
      });
    }
  }
  return pinsFirst([
    ...sections,
    ...defaults().filter((s) => !sections.some((item) => item.id === s.id)),
  ]);
}

interface FeedPreferences {
  sections: HomeSection[];
  toggleVisible: (id: HomeSectionId) => void;
  togglePinned: (id: HomeSectionId) => void;
  move: (id: HomeSectionId, direction: -1 | 1) => void;
  reset: () => void;
}

export const useHomeFeedPreferences = create<FeedPreferences>()(
  persist(
    (set) => ({
      sections: defaults(),
      toggleVisible: (id) =>
        set(({ sections }) => ({
          sections: sections.map((s) =>
            s.id === id ? { ...s, visible: !s.visible } : s,
          ),
        })),
      togglePinned: (id) =>
        set(({ sections }) => ({
          sections: pinsFirst(
            sections.map((s) =>
              s.id === id ? { ...s, pinned: !s.pinned } : s,
            ),
          ),
        })),
      move: (id, direction) =>
        set(({ sections }) => {
          const from = sections.findIndex((s) => s.id === id);
          const to = from + direction;
          if (from < 0 || sections[to]?.pinned !== sections[from].pinned)
            return { sections };
          const ordered = [...sections];
          [ordered[from], ordered[to]] = [ordered[to], ordered[from]];
          return { sections: ordered };
        }),
      reset: () => set({ sections: defaults() }),
    }),
    {
      name: "liner_home_feed",
      partialize: ({ sections }) => ({ sections }),
      merge: (stored, current) => ({
        ...current,
        sections: restoreSections(
          (stored as { sections?: unknown } | null)?.sections,
        ),
      }),
    },
  ),
);
