import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import type { AccountConnection, AccountSession } from "@/shared/api";
import { debouncedStorage } from "@/shared/utils/storage";

interface AccountCacheSnapshot {
  userId: string | null;
  connections: AccountConnection[] | null;
  sessions: AccountSession[] | null;
  nameFont: string | null;
}

interface AccountCacheState extends AccountCacheSnapshot {
  setConnections: (userId: string, connections: AccountConnection[]) => void;
  setSessions: (userId: string, sessions: AccountSession[]) => void;
  setNameFont: (userId: string, nameFont: string | null) => void;
}

const EMPTY: AccountCacheSnapshot = {
  userId: null,
  connections: null,
  sessions: null,
  nameFont: null,
};

export const useAccountCacheStore = create<AccountCacheState>()(
  persist(
    (set, get) => {
      const forUser = (
        userId: string,
        patch: Partial<AccountCacheSnapshot>,
      ) => {
        const base = get().userId === userId ? {} : { ...EMPTY, userId };
        set({ ...base, ...patch });
      };
      return {
        ...EMPTY,
        setConnections: (userId, connections) =>
          forUser(userId, { connections }),
        setSessions: (userId, sessions) => forUser(userId, { sessions }),
        setNameFont: (userId, nameFont) => forUser(userId, { nameFont }),
      };
    },
    {
      name: "liner_account_cache_v1",
      storage: createJSONStorage(() => debouncedStorage),
      partialize: (state): AccountCacheSnapshot => ({
        userId: state.userId,
        connections: state.connections,
        sessions: state.sessions,
        nameFont: state.nameFont,
      }),
    },
  ),
);

export function useCachedAccount<K extends keyof AccountCacheSnapshot>(
  userId: string | undefined,
  key: K,
): AccountCacheSnapshot[K] | null {
  return useAccountCacheStore((state) =>
    userId && state.userId === userId ? state[key] : null,
  );
}
