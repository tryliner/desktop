import { useEffect, useRef, useState } from "react";
import { usePlayerState } from "@/features/player/hooks/usePlayerState";
import { useCoverSrc } from "@/features/covers";
import {
  primaryArtistId as resolvePrimaryArtistId,
  useArtistAvatar,
} from "@/features/artist";
import { api, mediaUrl, toMaxQualityAvatarUrl } from "@/shared/api";
import { getAuthSession } from "@/shared/api/auth-session";
import type { DiscordRpcStatePayload } from "../contracts";
import { useDiscordSettingsStore } from "../store/discordSettingsStore";
import { isLocalTrackId } from "@/shared/media/local";

const YTIMG_RE = /^https?:\/\/i\.ytimg\.com\//i;
const SQUARE_COVER_CACHE_LIMIT = 200;
const squareCoverCache = new Map<string, string | null>();

function needsSquareCoverLookup(url: string | undefined): boolean {
  return !url || YTIMG_RE.test(url);
}

function normalizeDiscordCoverUrl(url: string): string {
  // Upgrade tiny googleusercontent thumbnails (e.g. w120-h120) to crisp 544x544 square art
  if (/googleusercontent\.com|ggpht\.com/i.test(url)) {
    if (/=w\d+-h\d+/.test(url)) {
      return url.replace(/=w\d+-h\d+(?:-[a-zA-Z0-9_-]+)*/, "=w544-h544-l90-rj");
    }
  }
  return url;
}

function cacheSquareCover(trackId: string, url: string | null) {
  squareCoverCache.delete(trackId);
  squareCoverCache.set(trackId, url);
  if (squareCoverCache.size > SQUARE_COVER_CACHE_LIMIT) {
    const oldest = squareCoverCache.keys().next().value;
    if (oldest !== undefined) squareCoverCache.delete(oldest);
  }
}

export function useDiscordSync() {
  const player = usePlayerState();
  const currentTrack = player.currentTrack;
  const effectiveCover = useCoverSrc(currentTrack?.coverUrl);
  const baseCover = effectiveCover || currentTrack?.coverUrl;
  const [resolvedCover, setResolvedCover] = useState<{
    trackId: string;
    url: string | null;
  } | null>(null);

  // Wave/radio tracks often arrive without a cover URL or with a 4:3 letterboxed
  // i.ytimg.com thumbnail (which Liner auto-crops in CSS, but Discord RPC renders raw).
  // Look up the square YouTube Music / SoundCloud artwork once per track for Discord RPC.
  useEffect(() => {
    const trackId = currentTrack?.id;
    if (
      !trackId ||
      isLocalTrackId(trackId) ||
      !needsSquareCoverLookup(baseCover)
    ) {
      return;
    }

    if (squareCoverCache.has(trackId)) {
      const cached = squareCoverCache.get(trackId) ?? null;
      setResolvedCover((prev) =>
        prev?.trackId === trackId && prev.url === cached
          ? prev
          : { trackId, url: cached },
      );
      return;
    }

    let cancelled = false;
    void api
      .getTrack(trackId)
      .then((details) => {
        if (cancelled) return;
        const rawUrl = details.cover?.url ? mediaUrl(details.cover.url) : "";
        const squareUrl =
          rawUrl && !YTIMG_RE.test(rawUrl)
            ? normalizeDiscordCoverUrl(rawUrl)
            : null;
        cacheSquareCover(trackId, squareUrl);
        setResolvedCover({ trackId, url: squareUrl });
      })
      .catch(() => {
        if (cancelled) return;
        cacheSquareCover(trackId, null);
      });

    return () => {
      cancelled = true;
    };
  }, [currentTrack?.id, baseCover]);

  const discordCoverUrl =
    currentTrack?.id &&
    resolvedCover?.trackId === currentTrack.id &&
    resolvedCover.url
      ? resolvedCover.url
      : baseCover
        ? normalizeDiscordCoverUrl(baseCover)
        : undefined;

  const primaryArtistId = resolvePrimaryArtistId(
    currentTrack?.artistId,
    currentTrack?.artistList,
  );
  const rawArtistAvatar = useArtistAvatar(primaryArtistId);
  const artistAvatar =
    toMaxQualityAvatarUrl(rawArtistAvatar ?? undefined) || undefined;

  // Sync settings on mount
  useEffect(() => {
    const s = useDiscordSettingsStore.getState();
    window.linerElectron?.discordUpdateSettings?.({
      enabled: s.enabled,
      statusDisplayType: s.statusDisplayType,
      showArtwork: s.showArtwork,
      showArtistSmallImage: s.showArtistSmallImage,
      showTime: s.showTime,
      showPaused: s.showPaused,
      showButton: s.showButton,
      showDownloadButton: s.showDownloadButton,
    });
  }, []);

  // Clear Discord presence when logging out
  useEffect(() => {
    const handleAuthChange = () => {
      const session = getAuthSession();
      if (!session) {
        window.linerElectron?.discordUpdateState?.({
          status: "idle",
          track: null,
          positionMs: 0,
          durationMs: 0,
        });
      }
    };
    window.addEventListener("auth:changed", handleAuthChange);
    return () => {
      window.removeEventListener("auth:changed", handleAuthChange);
    };
  }, []);

  // Track position prediction for seek detection
  const lastStateRef = useRef<{
    trackId: string | null;
    status: string;
    positionMs: number;
    timestamp: number;
    artistAvatar: string | undefined;
    coverUrl: string | undefined;
  }>({
    trackId: null,
    status: "idle",
    positionMs: 0,
    timestamp: Date.now(),
    artistAvatar: undefined,
    coverUrl: undefined,
  });

  // Push updates to Electron
  useEffect(() => {
    if (!window.linerElectron?.discordUpdateState) return;

    const trackId = currentTrack?.id ?? null;
    const coverUrl = discordCoverUrl;
    const prev = lastStateRef.current;
    const now = Date.now();

    const trackChanged = prev.trackId !== trackId;
    const statusChanged = prev.status !== player.status;
    const avatarChanged = prev.artistAvatar !== artistAvatar;
    const coverChanged = prev.coverUrl !== coverUrl;

    // Detect manual seek (> 2500ms jump beyond normal elapsed time)
    let seeked = false;
    if (!trackChanged && !statusChanged && prev.status === "playing") {
      const elapsedSinceLastUpdate = now - prev.timestamp;
      const expectedPosition = prev.positionMs + elapsedSinceLastUpdate;
      if (Math.abs(player.positionMs - expectedPosition) > 2500) {
        seeked = true;
      }
    }

    // Only send IPC if there's a meaningful change (prevents rate-limiting Discord RPC)
    if (
      !trackChanged &&
      !statusChanged &&
      !avatarChanged &&
      !coverChanged &&
      !seeked
    ) {
      return;
    }

    lastStateRef.current = {
      trackId,
      status: player.status,
      positionMs: player.positionMs,
      timestamp: now,
      artistAvatar,
      coverUrl,
    };

    const artistName =
      (currentTrack?.artists && typeof currentTrack.artists === "string"
        ? currentTrack.artists
        : "") ||
      ((currentTrack as any)?.artist &&
      typeof (currentTrack as any).artist === "string"
        ? (currentTrack as any).artist
        : "") ||
      (Array.isArray(currentTrack?.artistList) &&
      currentTrack.artistList.length > 0
        ? currentTrack.artistList
            .map((a: any) => (typeof a === "string" ? a : a?.name))
            .filter(Boolean)
            .join(", ")
        : "") ||
      "";

    const payload: DiscordRpcStatePayload = {
      status: player.status,
      track: currentTrack
        ? {
            id: isLocalTrackId(currentTrack.id) ? "" : currentTrack.id,
            title: currentTrack.title,
            artist: artistName,
            artistId: primaryArtistId,
            album:
              typeof currentTrack.album === "string"
                ? currentTrack.album
                : currentTrack.album?.title,
            coverUrl,
            durationMs: currentTrack.durationMs || player.durationMs,
          }
        : null,
      positionMs: player.positionMs,
      durationMs: player.durationMs || currentTrack?.durationMs || 0,
      artistImageUrl: artistAvatar,
    };

    window.linerElectron.discordUpdateState(payload);
  }, [
    player.status,
    player.positionMs,
    player.durationMs,
    currentTrack,
    discordCoverUrl,
    artistAvatar,
    primaryArtistId,
  ]);
}
