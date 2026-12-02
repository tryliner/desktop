import {
  lyricsCache,
  shouldCacheLyricsCandidate,
  compareLyricsCandidates,
  isBetterLyricsCandidate,
  type LyricsProviderOption,
} from "@/features/lyrics";
import { api, type LyricsCandidate } from "@/shared/api";
import { linerDb } from "@/shared/storage";
import { isLocalTrackId } from "@/shared/media/local";
import type { Track } from "@/shared/types";

type LyricsHint = { title: string; artist: string; durationMs?: number };

export type ResolvedLyrics = {
  candidate: LyricsCandidate;
  providers: LyricsProviderOption[];
};

export function lyricsOptionOf(
  candidate: LyricsCandidate,
): LyricsProviderOption {
  return {
    provider: candidate.provider,
    syncLevel: candidate.syncLevel,
    quality: candidate.quality.total,
    candidate,
  };
}

export async function resolveTrackLyrics(
  track: Track,
  hint: LyricsHint,
  signal: AbortSignal,
): Promise<ResolvedLyrics | null> {
  if (isLocalTrackId(track.id)) return null;

  const cached =
    lyricsCache.get(track.id) ||
    (await linerDb.getLyrics(track.id).catch(() => null));
  if (cached?.candidate && shouldCacheLyricsCandidate(cached.candidate)) {
    return {
      candidate: cached.candidate,
      providers: cached.availableProviders?.length
        ? cached.availableProviders
        : [lyricsOptionOf(cached.candidate)],
    };
  }

  let best: LyricsCandidate | null = null;
  const providers: LyricsProviderOption[] = [];
  for await (const event of api.streamLyrics(track.id, signal, hint)) {
    if (event.type === "provider" && event.status === "found") {
      const candidate = event.candidate;
      if (!shouldCacheLyricsCandidate(candidate)) continue;
      providers.push(lyricsOptionOf(candidate));
      if (!best || isBetterLyricsCandidate(candidate, best)) best = candidate;
    } else if (event.type === "done") {
      break;
    }
  }
  if (!best) return null;
  providers.sort((a, b) => compareLyricsCandidates(a.candidate, b.candidate));
  lyricsCache.set(track.id, best, providers);
  return { candidate: best, providers };
}

export async function lockLyrics(
  trackId: string,
  { candidate, providers }: ResolvedLyrics,
): Promise<void> {
  lyricsCache.delete(trackId);
  lyricsCache.set(trackId, candidate, providers);
  await linerDb.putLyrics({
    trackId,
    syncLevel: candidate.syncLevel,
    quality: candidate.quality.total,
    activeProvider: candidate.provider,
    availableProviders: providers,
    rawLyrics: candidate.lyrics.content,
    rawFormat: candidate.lyrics.format,
    candidate,
    lastCheckedAt: Date.now(),
    updatedAt: Date.now(),
    userLocked: true,
  });
}
