import { api, ApiError } from "@/shared/api";
import { isLocalTrackId } from "@/shared/media/local";
import type { Track } from "@/shared/types";

export type DuplicateStrategy = "skip" | "allow";

export interface DuplicateAnalysis {
  unique: Track[];
  duplicates: Track[];
  duplicateIds: Set<string>;
}

export interface BatchProgress {
  completed: number;
  total: number;
  added?: number;
  removed?: number;
  failed: number;
}

export interface BatchAddResult {
  total: number;
  added: number;
  skippedDuplicates: number;
  failed: number;
  failedTracks: Track[];
}

export interface BatchRemoveResult {
  total: number;
  removed: number;
  failed: number;
  failedTracks: Track[];
}

export interface BatchReorderResult {
  tracks: Track[];
  movedCount: number;
  failedCount: number;
  revision: number;
}

const ONLINE_BATCH_SIZE = 50;

export function analyzePlaylistDuplicates(
  incoming: readonly Track[],
  existing: readonly Track[],
): DuplicateAnalysis {
  const existingIds = new Set(existing.map((track) => track.id));
  const seenIncoming = new Set<string>();
  const unique: Track[] = [];
  const duplicates: Track[] = [];
  const duplicateIds = new Set<string>();

  for (const track of incoming) {
    if (existingIds.has(track.id) || seenIncoming.has(track.id)) {
      duplicates.push(track);
      duplicateIds.add(track.id);
    } else {
      seenIncoming.add(track.id);
      unique.push(track);
    }
  }

  return { unique, duplicates, duplicateIds };
}

export async function addTracksToPlaylistBatch(input: {
  playlistId: string;
  tracks: readonly Track[];
  existingTracks?: readonly Track[];
  duplicateStrategy?: DuplicateStrategy;
  onProgress?: (progress: BatchProgress) => void;
}): Promise<BatchAddResult> {
  const { playlistId, duplicateStrategy = "skip", onProgress } = input;
  const existing = input.existingTracks ?? [];

  let candidates: Track[];
  let skippedDuplicates = 0;

  if (duplicateStrategy === "skip") {
    const analysis = analyzePlaylistDuplicates(input.tracks, existing);
    candidates = analysis.unique;
    skippedDuplicates = analysis.duplicates.length;
  } else {
    candidates = [...input.tracks];
  }

  const total = candidates.length;
  if (total === 0) {
    onProgress?.({ completed: 0, total: 0, added: 0, failed: 0 });
    return {
      total: 0,
      added: 0,
      skippedDuplicates,
      failed: 0,
      failedTracks: [],
    };
  }

  let completed = 0;
  let added = 0;
  const failedTracks: Track[] = [];
  const report = () =>
    onProgress?.({
      completed,
      total,
      added,
      failed: failedTracks.length,
    });

  report();

  const onlineTracks = candidates.filter((t) => !isLocalTrackId(t.id));
  const localTracks = candidates.filter((t) => isLocalTrackId(t.id));

  if (localTracks.length > 0) {
    failedTracks.push(...localTracks);
    completed += localTracks.length;
    report();
  }

  if (onlineTracks.length > 0) {
    let useSingleMode = onlineTracks.length === 1;
    let cursor = 0;

    while (cursor < onlineTracks.length) {
      const chunkSize = useSingleMode ? 1 : ONLINE_BATCH_SIZE;
      const chunk = onlineTracks.slice(cursor, cursor + chunkSize);

      if (useSingleMode) {
        const track = chunk[0];
        try {
          const result = await api.addPlaylistTrack(playlistId, track.id);
          if (result.added > 0) {
            added += result.added;
          } else if (result.duplicates > 0) {
            skippedDuplicates += result.duplicates;
          } else {
            failedTracks.push(track);
          }
        } catch (err) {
          if (err instanceof ApiError && err.status === 409) {
            skippedDuplicates += 1;
          } else {
            failedTracks.push(track);
          }
        }
        completed += 1;
        cursor += 1;
        report();
      } else {
        try {
          const result = await api.addPlaylistTracks(
            playlistId,
            chunk.map((t) => t.id),
          );
          added += result.added;
          skippedDuplicates += result.duplicates;
          if (result.rejected > 0 || result.overLimit > 0) {
            const unaddedCount = result.rejected + result.overLimit;
            for (const track of chunk.slice(
              Math.max(0, chunk.length - unaddedCount),
            )) {
              failedTracks.push(track);
            }
          }
          completed += chunk.length;
          cursor += chunk.length;
          report();
        } catch {
          useSingleMode = true;
          continue;
        }
      }
    }
  }

  return {
    total,
    added,
    skippedDuplicates,
    failed: failedTracks.length,
    failedTracks,
  };
}

export async function removeTracksFromPlaylistBatch(input: {
  playlistId: string;
  tracks: readonly Track[];
  onProgress?: (progress: BatchProgress) => void;
}): Promise<BatchRemoveResult> {
  const { playlistId, tracks, onProgress } = input;
  const total = tracks.length;
  if (total === 0) {
    return { total: 0, removed: 0, failed: 0, failedTracks: [] };
  }

  let completed = 0;
  let removed = 0;
  const failedAt = new Map<number, Track>();
  const report = () =>
    onProgress?.({
      completed,
      total,
      removed,
      failed: failedAt.size,
    });
  report();

  const concurrency = 4;
  let cursor = 0;
  const worker = async () => {
    while (cursor < tracks.length) {
      const idx = cursor++;
      const track = tracks[idx];
      if (!track.playlistItemId) {
        failedAt.set(idx, track);
        completed += 1;
        report();
        continue;
      }
      try {
        await api.removePlaylistItem(playlistId, track.playlistItemId);
        removed += 1;
      } catch {
        failedAt.set(idx, track);
      }
      completed += 1;
      report();
    }
  };
  await Promise.all(
    Array.from({ length: Math.min(concurrency, tracks.length) }, worker),
  );

  const failedTracks = Array.from(failedAt.entries())
    .sort(([a], [b]) => a - b)
    .map(([, track]) => track);

  return {
    total,
    removed,
    failed: failedTracks.length,
    failedTracks,
  };
}

export function computeMultiTrackReorder(
  tracks: readonly Track[],
  selectedIndices: readonly number[],
  targetIndex: number,
): Track[] {
  if (tracks.length === 0 || selectedIndices.length === 0) {
    return [...tracks];
  }
  const indexSet = new Set(
    selectedIndices.filter((i) => i >= 0 && i < tracks.length),
  );
  if (indexSet.size === 0 || indexSet.size === tracks.length) {
    return [...tracks];
  }

  const moving: Track[] = [];
  const remaining: Track[] = [];
  let selectedBeforeTarget = 0;

  for (let i = 0; i < tracks.length; i++) {
    if (indexSet.has(i)) {
      moving.push(tracks[i]);
      if (i < targetIndex) selectedBeforeTarget += 1;
    } else {
      remaining.push(tracks[i]);
    }
  }

  const clampedTarget = Math.max(0, Math.min(tracks.length, targetIndex));
  const insertAt = Math.max(
    0,
    Math.min(remaining.length, clampedTarget - selectedBeforeTarget),
  );

  return [
    ...remaining.slice(0, insertAt),
    ...moving,
    ...remaining.slice(insertAt),
  ];
}

function computeMinimalMoves(
  oldIds: readonly string[],
  targetIds: readonly string[],
): Array<{ itemId: string; beforeItemId: string | null }> {
  const oldIndex = new Map<string, number>();
  oldIds.forEach((id, idx) => oldIndex.set(id, idx));

  const aligned = targetIds.filter((id) => oldIndex.has(id));
  const n = aligned.length;
  if (n <= 1) return [];

  const seq = aligned.map((id) => oldIndex.get(id)!);
  const tails: number[] = [];
  const tailIdx: number[] = [];
  const prev = Array.from({ length: n }, () => -1);

  for (let i = 0; i < n; i++) {
    const val = seq[i];
    let lo = 0;
    let hi = tails.length;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (tails[mid] < val) lo = mid + 1;
      else hi = mid;
    }
    tails[lo] = val;
    tailIdx[lo] = i;
    if (lo > 0) prev[i] = tailIdx[lo - 1];
  }

  const fixed = new Set<string>();
  let k = tailIdx.length > 0 ? tailIdx[tailIdx.length - 1] : -1;
  while (k >= 0) {
    fixed.add(aligned[k]);
    k = prev[k];
  }

  const moves: Array<{ itemId: string; beforeItemId: string | null }> = [];
  for (let i = n - 1; i >= 0; i--) {
    const itemId = aligned[i];
    if (fixed.has(itemId)) continue;
    const beforeItemId = aligned[i + 1] ?? null;
    moves.push({ itemId, beforeItemId });
  }
  return moves;
}

export async function reorderTracksInPlaylistBatch(input: {
  playlistId: string;
  currentTracks: readonly Track[];
  nextTracks: readonly Track[];
  revision: number;
  onProgress?: (progress: BatchProgress) => void;
}): Promise<BatchReorderResult> {
  const { playlistId, currentTracks, nextTracks, onProgress } = input;
  let revision = input.revision;

  const oldIds = currentTracks
    .filter((t) => Boolean(t.playlistItemId))
    .map((t) => t.playlistItemId!);
  const targetIds = nextTracks
    .filter((t) => Boolean(t.playlistItemId))
    .map((t) => t.playlistItemId!);

  const moves = computeMinimalMoves(oldIds, targetIds);

  let movedCount = 0;
  let failedCount = 0;

  if (moves.length > 0) {
    onProgress?.({ completed: 0, total: moves.length, failed: 0 });
    for (let i = 0; i < moves.length; i++) {
      const move = moves[i];
      try {
        const res = await api.movePlaylistItem(
          playlistId,
          move.itemId,
          move.beforeItemId,
          revision,
        );
        if (typeof res?.revision === "number") {
          revision = res.revision;
        } else {
          revision += 1;
        }
        movedCount += 1;
      } catch {
        failedCount += 1;
      }
      onProgress?.({
        completed: i + 1,
        total: moves.length,
        failed: failedCount,
      });
    }
  }

  return {
    tracks: [...nextTracks],
    movedCount,
    failedCount,
    revision,
  };
}

export async function fetchPlaylistTracksForCheck(
  playlistId: string,
): Promise<Track[]> {
  try {
    const detail = await api.readUserPlaylist(playlistId);
    if (detail.notModified) return [];
    return (detail.items ?? []).map((item) => ({
      id: item.track.id,
      playlistItemId: item.id,
      title: item.track.title,
      artists: item.track.artists.map((a) => a.name).join(", "),
      coverUrl: item.track.cover?.url ?? "",
      durationMs: item.track.durationMs ?? 0,
      playCount: 0,
      addedAt: item.addedAt,
    }));
  } catch {
    return [];
  }
}
