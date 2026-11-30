import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import { debouncedStorage } from "@/shared/utils/storage";
import type { DiscordConnection, ProfileBadge } from "@/shared/contracts";

interface DiscordLinkSnapshot {
  userId: string | null;
  connection: DiscordConnection | null;
  badges: ProfileBadge[];
  checked: boolean;
}

interface DiscordLinkState extends DiscordLinkSnapshot {
  setConnection: (userId: string, connection: DiscordConnection | null) => void;
  setBadges: (userId: string, badges: ProfileBadge[]) => void;
  reset: () => void;
}

const EMPTY: DiscordLinkSnapshot = {
  userId: null,
  connection: null,
  badges: [],
  checked: false,
};

export const useDiscordLinkStore = create<DiscordLinkState>()(
  persist(
    (set, get) => ({
      ...EMPTY,
      setConnection: (userId, connection) => {
        const sameUser = get().userId === userId;
        set({
          userId,
          connection,
          checked: true,
          badges: connection && sameUser ? get().badges : [],
        });
      },
      setBadges: (userId, badges) => {
        if (get().userId !== userId) set({ ...EMPTY, userId });
        set({ badges });
      },
      reset: () => set(EMPTY),
    }),
    {
      name: "liner_discord_link_v1",
      storage: createJSONStorage(() => debouncedStorage),
      partialize: (state): DiscordLinkSnapshot => ({
        userId: state.userId,
        connection: state.connection,
        badges: state.badges,
        checked: state.checked,
      }),
    },
  ),
);
