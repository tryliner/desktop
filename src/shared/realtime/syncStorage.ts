import type { SyncSnapshot, SyncStorage } from "./syncEngine";

const PREFIX = "liner.sync:";

export function localSyncStorage(userId: () => string | null): SyncStorage {
  return {
    read: () => {
      const owner = userId();
      if (!owner) return null;
      try {
        const raw = localStorage.getItem(PREFIX + owner);
        return raw ? (JSON.parse(raw) as SyncSnapshot) : null;
      } catch {
        return null;
      }
    },
    write: (snapshot) => {
      const owner = userId();
      if (!owner) return;
      try {
        localStorage.setItem(PREFIX + owner, JSON.stringify(snapshot));
      } catch {
        return;
      }
    },
  };
}
