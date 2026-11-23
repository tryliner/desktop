import { playerEngine } from "@/features/player";
import { fetchCollection } from "../hooks/useCollection";

export interface ReleaseHint {
  releaseType?: string;
  trackCount?: number;
}

const QUICK_LOOK_MS = 350;

export function isSingleRelease(hint: ReleaseHint): boolean | undefined {
  if (hint.releaseType === "single" || hint.trackCount === 1) return true;
  if (hint.releaseType === "ep") return false;
  if (hint.trackCount !== undefined && hint.trackCount > 1) return false;
  return undefined;
}

function wait(ms: number): Promise<null> {
  return new Promise((resolve) => setTimeout(() => resolve(null), ms));
}

export async function openRelease(
  id: string,
  open: () => void,
  hint: ReleaseHint = {},
): Promise<void> {
  const single = isSingleRelease(hint);
  if (single === false) {
    open();
    return;
  }
  const lookup = fetchCollection("album", id).catch(() => null);
  const data = single
    ? await lookup
    : await Promise.race([lookup, wait(QUICK_LOOK_MS)]);
  const tracks = data?.tracks ?? [];
  const playable = single ? tracks.length > 0 : tracks.length === 1;
  if (!data || !playable) {
    open();
    return;
  }
  playerEngine.clearQueue();
  playerEngine.playTrack(tracks[0], tracks, `album:${id}`, data.coverUrl);
}
