import { api, type LyricsCandidate } from "@/shared/api";
import { parseRawLyrics } from "./lyricsParser";
import { useLyricsStore } from "../store/lyricsStore";
import { type LyricsProviderOption } from "@/shared/storage/linerDbTypes";
import {
  lyricsCache,
  shouldCacheLyricsCandidate,
  compareLyricsCandidates,
  isBetterLyricsCandidate,
  type CachedLyricsItem,
} from "../store/lyricsCache";
import {
  readHeldLyrics,
  storeLyrics,
  needsServerCheck,
  conditionalEtag,
  markLyricsChecked,
} from "../store/lyricsLibrary";
import { isLocalTrackId } from "@/shared/media/local";
import type { Track } from "@/shared/types";
import { log, logger } from "@/shared/utils/logger";

export type LyricsHint = { title: string; artist: string; durationMs?: number };

function lyricsArtistName(raw: string): string {
  const cleaned = raw
    .replace(/(^|\s)[#@][^\s#@]+/g, " ")
    .replace(/\s+-\s+topic$/i, "")
    .replace(/\s+/g, " ")
    .trim();
  return cleaned || raw.trim();
}

export function lyricsHint(track: Track): LyricsHint {
  const artist =
    track.artistList?.[0]?.name || track.artists.split(",")[0] || "";
  return {
    title: track.title,
    artist: lyricsArtistName(artist),
    durationMs: track.durationMs,
  };
}

export class TrackLyricsLoader {
  private lyricsLoadToken = 0;
  private lyricsAbort: AbortController | null = null;
  private currentLyricsTrackId: string | null = null;
  private inFlightLyricsPrefetches = new Map<string, Promise<void>>();

  forgetCurrent(): void {
    this.currentLyricsTrackId = null;
  }

  cancel(): void {
    this.lyricsAbort?.abort();
    this.lyricsAbort = null;
    this.lyricsLoadToken += 1;
    this.currentLyricsTrackId = null;
  }

  async prefetchLyrics(trackId: string, hint?: LyricsHint): Promise<void> {
    if (!trackId || isLocalTrackId(trackId)) return;

    if (lyricsCache.has(trackId)) return;
    if (this.inFlightLyricsPrefetches.has(trackId)) {
      return this.inFlightLyricsPrefetches.get(trackId);
    }

    const prefetchPromise = (async () => {
      try {
        const held = await readHeldLyrics(trackId);
        if (held && !needsServerCheck(held, Date.now())) return;

        let bestCandidate: LyricsCandidate | null = null;
        const providers: LyricsProviderOption[] = [];
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 8000);
        let etag: string | undefined;
        for await (const event of api.streamLyrics(
          trackId,
          controller.signal,
          hint,
          held ? conditionalEtag(held) : undefined,
        )) {
          if (event.type === "validator") {
            etag = event.etag;
          } else if (event.type === "unchanged") {
            clearTimeout(timeout);
            void markLyricsChecked(trackId);
            return;
          } else if (event.type === "provider" && event.status === "found") {
            const candidate = event.candidate;
            providers.push({
              provider: candidate.provider,
              syncLevel: candidate.syncLevel,
              quality: candidate.quality.total,
              candidate,
            });
            if (
              shouldCacheLyricsCandidate(candidate) &&
              (!bestCandidate ||
                isBetterLyricsCandidate(candidate, bestCandidate))
            ) {
              bestCandidate = candidate;
            }
          } else if (event.type === "done") {
            break;
          }
        }
        clearTimeout(timeout);

        if (bestCandidate && shouldCacheLyricsCandidate(bestCandidate)) {
          void storeLyrics(trackId, bestCandidate, providers, etag);
        }
      } catch (error) {
        logger.warn("lyrics", "prefetch failed:", error);
      } finally {
        this.inFlightLyricsPrefetches.delete(trackId);
      }
    })();

    this.inFlightLyricsPrefetches.set(trackId, prefetchPromise);
    return prefetchPromise;
  }

  private showLyricsCandidate(
    trackId: string,
    candidate: LyricsCandidate,
    availableProviders: CachedLyricsItem["availableProviders"],
  ): void {
    const parsed = parseRawLyrics(
      candidate.lyrics.content,
      candidate.lyrics.format,
    );
    useLyricsStore.getState().setLyricsState({
      lyricsLoading: false,
      lyricsError: null,
      rawLyrics: candidate.lyrics.content,
      rawFormat: candidate.lyrics.format,
      braccatoLyrics: parsed.braccatoLyrics,
      syncedLines: parsed.syncedLines,
      plainLyrics: parsed.plainLyrics,
      lyricsQuality: candidate.quality.total,
      currentLyricsTrackId: trackId,
      activeProvider: candidate.provider,
      availableProviders,
    });
  }

  private showNoLyrics(trackId: string, lyricsError: string | null): void {
    useLyricsStore.getState().setLyricsState({
      lyricsLoading: false,
      lyricsError,
      rawLyrics: null,
      rawFormat: null,
      braccatoLyrics: [],
      syncedLines: [],
      plainLyrics: null,
      lyricsQuality: 0,
      currentLyricsTrackId: trackId,
      activeProvider: null,
      availableProviders: [],
    });
  }

  async fetchLyricsForTrack(track: Track | null): Promise<void> {
    const lyricsStore = useLyricsStore.getState();

    if (!track) {
      this.currentLyricsTrackId = null;
      lyricsStore.reset();
      return;
    }

    const trackId = track.id;
    if (
      this.currentLyricsTrackId === trackId &&
      lyricsStore.currentLyricsTrackId === trackId
    ) {
      return;
    }
    if (isLocalTrackId(trackId)) {
      this.currentLyricsTrackId = trackId;
      ++this.lyricsLoadToken;
      this.lyricsAbort?.abort();
      this.lyricsAbort = null;
      this.showNoLyrics(trackId, null);
      return;
    }

    this.currentLyricsTrackId = trackId;
    const token = ++this.lyricsLoadToken;
    this.lyricsAbort?.abort();
    const controller = new AbortController();
    this.lyricsAbort = controller;
    let bestCandidate: LyricsCandidate | null = null;
    const held = await readHeldLyrics(trackId);
    if (token !== this.lyricsLoadToken || controller.signal.aborted) return;

    if (held) {
      bestCandidate = held.candidate;
      this.showLyricsCandidate(
        trackId,
        held.candidate,
        held.availableProviders,
      );
      log(
        "cyan",
        "lyrics",
        `held ${held.origin} copy for "${track.title}" (checked ${Math.round((Date.now() - held.lastCheckedAt) / 1000)}s ago)`,
      );
      if (!needsServerCheck(held, Date.now())) return;
    } else {
      lyricsStore.setLyricsState({
        lyricsLoading: true,
        lyricsError: null,
        rawLyrics: null,
        rawFormat: null,
        braccatoLyrics: [],
        syncedLines: [],
        plainLyrics: null,
        lyricsQuality: 0,
        currentLyricsTrackId: trackId,
        activeProvider: null,
        availableProviders: [],
      });
    }

    if (this.inFlightLyricsPrefetches.has(trackId)) {
      try {
        await this.inFlightLyricsPrefetches.get(trackId);
        if (token !== this.lyricsLoadToken || controller.signal.aborted) return;
        const fresh = await readHeldLyrics(trackId);
        if (fresh && !needsServerCheck(fresh, Date.now())) {
          this.showLyricsCandidate(
            trackId,
            fresh.candidate,
            fresh.availableProviders,
          );
          return;
        }
      } catch (error) {
        logger.warn("lyrics", "in-flight prefetch failed:", error);
      }
    }

    log("cyan", "lyrics", `fetching for "${track.title}"`);

    try {
      const heldEtag = held ? conditionalEtag(held) : undefined;
      let etag: string | undefined;
      let replacesHeld = Boolean(held);
      for await (const event of api.streamLyrics(
        trackId,
        controller.signal,
        lyricsHint(track),
        heldEtag,
      )) {
        if (token !== this.lyricsLoadToken || controller.signal.aborted) break;

        if (event.type === "validator") {
          etag = event.etag;
        } else if (event.type === "unchanged") {
          log("cyan", "lyrics", "unchanged on the server, keeping the cache");
          void markLyricsChecked(trackId);
          break;
        } else if (event.type === "provider" && event.status === "found") {
          const candidate = event.candidate;
          const currentStore = useLyricsStore.getState();
          const option = {
            provider: candidate.provider,
            syncLevel: candidate.syncLevel,
            quality: candidate.quality.total,
            candidate,
          };
          const replacing =
            replacesHeld && shouldCacheLyricsCandidate(candidate);
          const updatedProviders = replacing
            ? [option]
            : [
                ...currentStore.availableProviders.filter(
                  (p) => p.provider !== candidate.provider,
                ),
                option,
              ].sort((a, b) =>
                compareLyricsCandidates(a.candidate, b.candidate),
              );

          if (replacing) lyricsCache.delete(trackId);
          if (shouldCacheLyricsCandidate(candidate)) {
            lyricsCache.setProvider(trackId, candidate);
          }

          if (
            shouldCacheLyricsCandidate(candidate) &&
            (!bestCandidate ||
              replacing ||
              isBetterLyricsCandidate(candidate, bestCandidate))
          ) {
            bestCandidate = candidate;
            if (replacing) replacesHeld = false;

            const parsed = parseRawLyrics(
              candidate.lyrics.content,
              candidate.lyrics.format,
            );
            if (token !== this.lyricsLoadToken || controller.signal.aborted)
              break;

            useLyricsStore.getState().setLyricsState({
              activeProvider: candidate.provider,
              availableProviders: updatedProviders,
              rawLyrics: candidate.lyrics.content,
              rawFormat: candidate.lyrics.format,
              braccatoLyrics: parsed.braccatoLyrics,
              syncedLines: parsed.syncedLines,
              plainLyrics: parsed.plainLyrics,
              lyricsQuality: candidate.quality.total,
            });
            void storeLyrics(trackId, candidate, updatedProviders, etag);
            log(
              "green",
              "lyrics",
              `candidate ${candidate.provider} q=${candidate.quality.total} sync=${candidate.syncLevel}`,
            );
          } else {
            useLyricsStore.getState().setLyricsState({
              availableProviders: updatedProviders,
            });
            log(
              "yellow",
              "lyrics",
              `skip worse candidate ${candidate.provider} q=${candidate.quality.total}`,
            );
          }
        } else if (event.type === "provider" && event.status === "error") {
          log(
            "yellow",
            "lyrics",
            `provider ${event.provider} error: ${event.message}`,
          );
        } else if (event.type === "done") {
          if (bestCandidate && shouldCacheLyricsCandidate(bestCandidate)) {
            void storeLyrics(
              trackId,
              bestCandidate,
              useLyricsStore.getState().availableProviders,
              etag,
            );
          }
          if (!bestCandidate && event.instrumental) {
            useLyricsStore.getState().setLyricsState({ instrumental: true });
          }
          log(
            "cyan",
            "lyrics",
            event.best
              ? `done, best=${event.best.provider} q=${event.best.quality}`
              : event.instrumental
                ? "done, instrumental"
                : "done, no lyrics found",
          );
          break;
        }
      }
    } catch (error) {
      if (token !== this.lyricsLoadToken || controller.signal.aborted) return;
      log(
        "red",
        "lyrics",
        `stream failed: ${error instanceof Error ? error.message : String(error)}`,
      );
      if (!held) {
        useLyricsStore.getState().setLyricsState({
          lyricsError: "Failed to load lyrics.",
        });
      }
    } finally {
      if (token === this.lyricsLoadToken) {
        useLyricsStore.getState().setLyricsState({ lyricsLoading: false });
      }
    }
  }
}
