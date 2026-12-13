import { create } from "zustand";
import {
  isLocalTrackId,
  localRecordToTrack,
  toLocalTrackId,
  type LocalTrackRecord,
} from "@/shared/media/local";
import { playerEngine } from "@/features/player/engine/playerEngine";

async function releasePlayingTrack(fileIds: string[] | "all") {
  const current = playerEngine.getSnapshot().currentTrack?.id;
  if (!current || !isLocalTrackId(current)) return;
  const removed =
    fileIds === "all" || fileIds.map(toLocalTrackId).includes(current);
  if (removed) await playerEngine.stopAndClear().catch(() => {});
}
import type { Track } from "@/shared/types";

type LoadState = "idle" | "loading" | "ready" | "unavailable";

interface LocalLibraryState {
  records: LocalTrackRecord[];
  tracks: Track[];
  loadState: LoadState;
  importing: boolean;
  addRecords: (added: LocalTrackRecord[]) => void;
  remove: (fileIds: string[]) => Promise<void>;
  removeAll: () => Promise<number>;
}

const newestFirst = (records: LocalTrackRecord[]) =>
  [...records].sort((a, b) => b.addedAt - a.addedAt);

const withTracks = (records: LocalTrackRecord[]) => {
  const sorted = newestFirst(records);
  return { records: sorted, tracks: sorted.map(localRecordToTrack) };
};

export const useLocalLibraryStore = create<LocalLibraryState>((set, get) => {
  return {
    records: [],
    tracks: [],
    loadState: "unavailable",
    importing: false,

    addRecords: (added) => set(withTracks([...get().records, ...added])),

    remove: async (fileIds) => {
      if (fileIds.length === 0) return;
      const removing = new Set(fileIds);
      set(
        withTracks(get().records.filter((record) => !removing.has(record.id))),
      );
      await releasePlayingTrack(fileIds);
    },

    removeAll: async () => {
      const count = get().records.length;
      set(withTracks([]));
      await releasePlayingTrack("all");
      return count;
    },
  };
});
