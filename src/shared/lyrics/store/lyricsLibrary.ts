import type { LyricsCandidate } from "@/shared/contracts/lyrics";
import { isSavedTrack, readSavedLyrics } from "@/shared/media/saved";
import { linerDb, type CachedLyricsRecord } from "@/shared/storage/linerDb";
import {
  compareLyricsCandidates,
  isLyricsCandidate,
  isProvisionalLyricsCandidate,
  lyricsCache,
  lyricsTtlMs,
  mergeLyricsProvider,
  shouldCacheLyricsCandidate,
} from "./lyricsCache";
import type { LyricsProviderOption } from "@/shared/storage/linerDbTypes";

export type HeldOrigin = "cache" | "device";

export interface HeldLyrics {
  trackId: string;
  candidate: LyricsCandidate;
  availableProviders: LyricsProviderOption[];
  etag?: string;
  lastCheckedAt: number;
  userLocked: boolean;
  stale: boolean;
  origin: HeldOrigin;
}

function optionOf(candidate: LyricsCandidate): LyricsProviderOption {
  return {
    provider: candidate.provider,
    syncLevel: candidate.syncLevel,
    quality: candidate.quality.total,
    candidate,
  };
}

export function needsServerCheck(held: HeldLyrics, now: number): boolean {
  if (held.userLocked) return false;
  if (held.stale || held.origin === "device") return true;
  if (isProvisionalLyricsCandidate(held.candidate)) return true;
  return now - held.lastCheckedAt >= lyricsTtlMs(held.candidate.syncLevel);
}

export function conditionalEtag(held: HeldLyrics): string | undefined {
  return held.origin === "cache" && !held.stale ? held.etag : undefined;
}

export async function readHeldLyrics(
  trackId: string,
): Promise<HeldLyrics | null> {
  const record = await linerDb.getLyrics(trackId).catch(() => null);
  if (record?.candidate) {
    return {
      trackId,
      candidate: record.candidate,
      availableProviders: record.availableProviders?.length
        ? record.availableProviders
        : [optionOf(record.candidate)],
      ...(record.etag ? { etag: record.etag } : {}),
      lastCheckedAt: record.lastCheckedAt || 0,
      userLocked: Boolean(record.userLocked),
      stale: Boolean(record.stale),
      origin: "cache",
    };
  }
  const saved = await readSavedLyrics(trackId, isLyricsCandidate);
  if (!saved) return null;
  return {
    trackId,
    candidate: saved,
    availableProviders: [optionOf(saved)],
    lastCheckedAt: 0,
    userLocked: false,
    stale: false,
    origin: "device",
  };
}

async function putLyricsRecord(record: CachedLyricsRecord): Promise<void> {
  const providers: Record<string, LyricsCandidate> = {
    ...record.providers,
  };

  if (record.candidate) mergeLyricsProvider(providers, record.candidate);

  if (record.availableProviders) {
    for (const opt of record.availableProviders) {
      if (opt.candidate) mergeLyricsProvider(providers, opt.candidate);
    }
  }

  const validCandidates = Object.values(providers).filter(
    shouldCacheLyricsCandidate,
  );
  if (validCandidates.length === 0) {
    return;
  }

  const validOptions: LyricsProviderOption[] = validCandidates
    .map((c) => ({
      provider: c.provider,
      syncLevel: c.syncLevel,
      quality: c.quality.total,
      candidate: c,
    }))
    .sort((a, b) => compareLyricsCandidates(a.candidate, b.candidate));

  const primaryCandidate =
    record.candidate && shouldCacheLyricsCandidate(record.candidate)
      ? record.candidate
      : validOptions[0].candidate;

  await linerDb.putLyrics({
    ...record,
    syncLevel: primaryCandidate.syncLevel,
    quality: primaryCandidate.quality.total,
    activeProvider: primaryCandidate.provider,
    rawLyrics: primaryCandidate.lyrics.content,
    rawFormat: primaryCandidate.lyrics.format,
    candidate: primaryCandidate,
    providers,
    availableProviders: validOptions,
  });
}

export async function storeLyrics(
  trackId: string,
  candidate: LyricsCandidate,
  providers: LyricsProviderOption[],
  etag?: string,
): Promise<void> {
  if (!shouldCacheLyricsCandidate(candidate)) return;
  const now = Date.now();
  lyricsCache.delete(trackId);
  lyricsCache.set(trackId, candidate, providers);
  await putLyricsRecord({
    trackId,
    syncLevel: candidate.syncLevel,
    quality: candidate.quality.total,
    activeProvider: candidate.provider,
    availableProviders: providers,
    rawLyrics: candidate.lyrics.content,
    rawFormat: candidate.lyrics.format,
    candidate,
    ...(etag ? { etag } : {}),
    lastCheckedAt: now,
    updatedAt: now,
  }).catch(() => undefined);
  const bridge =
    typeof window === "undefined" ? undefined : window.linerElectron;
  if (bridge && isSavedTrack(trackId)) {
    void bridge
      .savedTracksSetLyrics(trackId, "found", candidate)
      .catch(() => false);
  }
}

export async function markLyricsChecked(trackId: string): Promise<void> {
  await linerDb.updateLyricsChecked(trackId).catch(() => undefined);
}

export async function markLyricsStale(trackIds: string[]): Promise<void> {
  for (const trackId of trackIds) lyricsCache.delete(trackId);
  await linerDb.markLyricsStale(trackIds);
}

export async function markAllLyricsStale(): Promise<void> {
  lyricsCache.clear();
  await linerDb.markAllLyricsStale();
}

export async function hasStoredLyrics(trackId: string): Promise<boolean> {
  return Boolean(await linerDb.getLyrics(trackId).catch(() => null));
}

export async function removeStoredLyrics(trackId: string): Promise<void> {
  lyricsCache.delete(trackId);
  await linerDb.deleteLyrics(trackId);
}
