import { isLocalTrackId } from "@/shared/media/local";
import type { Track } from "@/shared/types";
import type { ShuffleMode } from "../store/playerStore";

export const SMART_SHUFFLE_INTERVAL = 3;
export const SMART_SHUFFLE_SEED_COUNT = 3;

export function nextShuffleMode(
  current: ShuffleMode,
  isRadio: boolean,
): ShuffleMode {
  if (isRadio) return current === "off" ? "shuffle" : "off";
  if (current === "off") return "shuffle";
  if (current === "shuffle") return "smart";
  return "off";
}

export function interleaveSmartTracks(
  queue: readonly Track[],
  currentIndex: number,
  recommendations: readonly Track[],
  interval: number = SMART_SHUFFLE_INTERVAL,
): Track[] {
  if (currentIndex < 0 || currentIndex >= queue.length) return [...queue];
  const upcoming = queue.slice(currentIndex + 1);
  if (upcoming.length === 0 || recommendations.length === 0) return [...queue];

  const step = Math.max(1, Math.floor(interval));
  const seenIds = new Set(queue.map((track) => track.id));
  const candidates: Track[] = [];
  for (const track of recommendations) {
    if (track.unavailable || seenIds.has(track.id)) continue;
    seenIds.add(track.id);
    candidates.push({ ...track, isSmartShuffle: true });
  }
  if (candidates.length === 0) return [...queue];

  const interleaved: Track[] = [];
  let userSinceLastSmart = 0;
  let candidateCursor = 0;
  let hasSmartInUpcoming = false;

  for (let i = 0; i < upcoming.length; i++) {
    const track = upcoming[i];
    interleaved.push(track);

    if (track.isSmartShuffle) {
      userSinceLastSmart = 0;
      hasSmartInUpcoming = true;
      continue;
    }

    userSinceLastSmart += 1;
    const nextIsAlreadySmart = Boolean(upcoming[i + 1]?.isSmartShuffle);
    if (
      userSinceLastSmart >= step &&
      !nextIsAlreadySmart &&
      candidateCursor < candidates.length
    ) {
      interleaved.push(candidates[candidateCursor++]);
      userSinceLastSmart = 0;
      hasSmartInUpcoming = true;
    }
  }

  if (!hasSmartInUpcoming && candidateCursor === 0 && userSinceLastSmart > 0) {
    interleaved.push(candidates[0]);
  }

  return [...queue.slice(0, currentIndex + 1), ...interleaved];
}

export function stripUpcomingSmartTracks(
  queue: readonly Track[],
  currentIndex: number,
): Track[] {
  return queue.filter(
    (track, index) =>
      (currentIndex >= 0 && index <= currentIndex) || !track.isSmartShuffle,
  );
}

export function pickSmartShuffleSeeds(
  queue: readonly Track[],
  currentIndex: number,
  maxSeeds: number = SMART_SHUFFLE_SEED_COUNT,
): Track[] {
  if (queue.length === 0 || maxSeeds <= 0) return [];
  const isEligible = (track: Track | undefined): track is Track =>
    Boolean(track && !track.isSmartShuffle && !isLocalTrackId(track.id));

  const seeds: Track[] = [];
  const chosenIds = new Set<string>();
  const addSeed = (track: Track | undefined) => {
    if (!isEligible(track) || chosenIds.has(track.id)) return;
    chosenIds.add(track.id);
    seeds.push(track);
  };

  if (currentIndex >= 0 && currentIndex < queue.length) {
    addSeed(queue[currentIndex]);
  }
  if (seeds.length >= maxSeeds) return seeds;

  const pool = [
    ...queue.slice(Math.max(0, currentIndex + 1)),
    ...queue.slice(0, Math.max(0, currentIndex)),
  ].filter((track) => isEligible(track) && !chosenIds.has(track.id));

  const needed = maxSeeds - seeds.length;
  if (pool.length <= needed) {
    for (const track of pool) addSeed(track);
    return seeds;
  }

  for (let i = 0; i < needed; i++) {
    addSeed(pool[Math.floor(((i + 0.5) * pool.length) / needed)]);
  }
  return seeds;
}

export function mergeRecommendationBatches(
  batches: readonly (readonly Track[])[],
): Track[] {
  const merged: Track[] = [];
  const seen = new Set<string>();
  const maxLen = Math.max(0, ...batches.map((batch) => batch.length));
  for (let i = 0; i < maxLen; i++) {
    for (const batch of batches) {
      const track = batch[i];
      if (!track || seen.has(track.id)) continue;
      seen.add(track.id);
      merged.push(track);
    }
  }
  return merged;
}
