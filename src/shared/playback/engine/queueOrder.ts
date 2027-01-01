import type { Track } from "@/shared/types";

export function shuffleArray<T>(array: T[]): T[] {
  const result = [...array];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

export function restoreOriginalRelativeOrder<T>(
  currentUpcoming: T[],
  referenceList: T[],
): T[] {
  if (referenceList.length === 0) return currentUpcoming;
  const originalPosMap = new Map<unknown, number>();
  referenceList.forEach((item: unknown, idx) => {
    const key = (item as { id?: string })?.id ?? item;
    if (!originalPosMap.has(key)) {
      originalPosMap.set(key, idx);
    }
  });

  return [...currentUpcoming].sort((a: unknown, b: unknown) => {
    const keyA = (a as { id?: string })?.id ?? a;
    const keyB = (b as { id?: string })?.id ?? b;
    const posA = originalPosMap.has(keyA)
      ? originalPosMap.get(keyA)!
      : Number.MAX_SAFE_INTEGER;
    const posB = originalPosMap.has(keyB)
      ? originalPosMap.get(keyB)!
      : Number.MAX_SAFE_INTEGER;
    return posA - posB;
  });
}

export function withoutUnavailable(
  queue: Track[],
  track: Track,
  queueIndex?: number,
): { queue: Track[]; track: Track; index: number | undefined } | null {
  if (!track.unavailable && !queue.some((item) => item.unavailable))
    return { queue, track, index: queueIndex };
  const at =
    queueIndex !== undefined && queue[queueIndex]?.id === track.id
      ? queueIndex
      : queue.findIndex((item) => item.id === track.id);
  const ordered = at >= 0 ? [...queue.slice(at), ...queue.slice(0, at)] : queue;
  const start = track.unavailable
    ? ordered.find((item) => !item.unavailable)
    : at >= 0
      ? queue[at]!
      : track;
  if (!start) return null;
  const playable = queue.filter((item) => !item.unavailable);
  if (playable.length === 0) return { queue: [start], track: start, index: 0 };
  const index = playable.indexOf(start);
  return {
    queue: playable,
    track: start,
    index:
      index >= 0
        ? index
        : Math.max(
            0,
            playable.findIndex((item) => item.id === start.id),
          ),
  };
}
