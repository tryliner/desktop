import { useEffect, useMemo, useRef, useState } from "react";
import { playerEngine } from "@/features/player/engine/playerEngine";
import { usePlayerStore } from "@/features/player/store/playerStore";
import {
  stepVolumeGain,
  toVolumeGain,
  toVolumeLevel,
} from "@/features/player/engine/volume";
import { useIsTrackLiked, useToggleTrackLike } from "@/features/library/hooks";
import { useCoverSrc } from "@/features/covers";
import { getAuthSession } from "@/shared/api";
import { useAuthStore } from "@/features/auth/store/authStore";
import { showToast } from "@/shared/ui/Toast";
import { trackArtistNames } from "@/shared/lib/trackArtistNames";
import type { OverlayAction, OverlayStatePayload } from "../contracts";
import { useOverlaySettingsStore } from "../store/overlaySettingsStore";
import { useShortcutsStore } from "@/features/shortcuts/store/shortcutsStore";
import { useLyricsStore } from "@/features/lyrics/store/lyricsStore";
import {
  accentTones,
  useAccentStore,
} from "@/features/settings/store/accentStore";
import { toOverlayLyrics } from "../lib/overlayLyrics";

const PLAYING_RESYNC_DRIFT_MS = 1_500;
const PAUSED_RESYNC_DRIFT_MS = 250;
const DEFAULT_UNMUTE_LEVEL = 0.7;

interface SentPosition {
  positionMs: number;
  at: number;
  rate: number;
  playing: boolean;
}

export function useOverlaySync() {
  const authStatus = useAuthStore((s) => s.status);
  const isAuthenticated =
    authStatus === "authenticated" || Boolean(getAuthSession());
  const status = usePlayerStore((s) => s.status);
  const currentTrack = usePlayerStore((s) => s.currentTrack);
  const durationMs = usePlayerStore((s) => s.durationMs);
  const volume = usePlayerStore((s) => s.volume);
  const playbackRate = usePlayerStore((s) => s.playbackRate);
  const effectiveCover = useCoverSrc(currentTrack?.coverUrl);
  const isLiked = useIsTrackLiked(currentTrack?.id);
  const toggleLike = useToggleTrackLike();
  // the current track's synced lyrics for the overlay's lyrics tray
  const syncedLines = useLyricsStore((s) => s.syncedLines);
  const lyricsTrackId = useLyricsStore((s) => s.currentLyricsTrackId);
  const currentTrackId = currentTrack?.id;
  const showLyrics = useOverlaySettingsStore((s) => s.showLyrics);
  const overlayLyrics = useMemo(
    () =>
      showLyrics && currentTrackId && lyricsTrackId === currentTrackId
        ? toOverlayLyrics(currentTrackId, syncedLines)
        : null,
    [showLyrics, currentTrackId, lyricsTrackId, syncedLines],
  );
  const mascot = useOverlaySettingsStore((s) => s.mascot);
  const accentChoice = useAccentStore((s) => s.accent);
  const accent = accentTones(accentChoice, true).fill;
  const openMainOnDoubleClick = useOverlaySettingsStore(
    (s) => s.openMainOnDoubleClick,
  );
  const clickThrough = useOverlaySettingsStore((s) => s.clickThrough);
  const sentPositionRef = useRef<SentPosition | null>(null);
  const lastUnmutedLevelRef = useRef(DEFAULT_UNMUTE_LEVEL);
  const [seekTick, setSeekTick] = useState(0);

  // Sync auth status to Electron overlay manager
  useEffect(() => {
    window.linerElectron?.setOverlayAuthenticated?.(isAuthenticated);
    if (!isAuthenticated) {
      window.linerElectron?.closeOverlay?.();
    }
  }, [isAuthenticated]);

  // Sync settings on mount
  useEffect(() => {
    const s = useOverlaySettingsStore.getState();
    window.linerElectron?.updateOverlaySettings?.({
      enabled: s.enabled,
      position: s.position,
      shortcut: s.shortcut,
      autoShowOnMinimize: s.autoShowOnMinimize,
      alwaysOnTop: s.alwaysOnTop,
      autoShowOnBlur: s.autoShowOnBlur,
      rememberPosition: s.rememberPosition,
      clickThrough: s.clickThrough,
    });
  }, []);

  useEffect(() => {
    if (!window.linerElectron?.onOverlaySettingsChanged) return;
    return window.linerElectron.onOverlaySettingsChanged((patch) => {
      if (
        typeof patch.clickThrough === "boolean" &&
        useOverlaySettingsStore.getState().clickThrough !== patch.clickThrough
      ) {
        useOverlaySettingsStore.setState({ clickThrough: patch.clickThrough });
      }
    });
  }, []);

  // Hide overlay when user logs out or session is cleared
  useEffect(() => {
    const handleAuthChange = () => {
      const session = getAuthSession();
      const authed = Boolean(session);
      window.linerElectron?.setOverlayAuthenticated?.(authed);
      if (!authed) {
        window.linerElectron?.closeOverlay?.();
        window.linerElectron?.sendOverlayAction?.({ type: "closeOverlay" });
      }
    };
    window.addEventListener("auth:changed", handleAuthChange);
    return () => {
      window.removeEventListener("auth:changed", handleAuthChange);
    };
  }, []);

  // Listen for actions from overlay
  useEffect(() => {
    if (!window.linerElectron?.onOverlayAction) return;

    const cleanup = window.linerElectron.onOverlayAction(
      (action: OverlayAction) => {
        switch (action.type) {
          case "togglePlay":
            void playerEngine.togglePlayPause();
            break;
          case "play":
            void playerEngine.resume();
            break;
          case "pause":
            playerEngine.pause();
            break;
          case "next":
            void playerEngine.skipNext();
            break;
          case "prev":
            void playerEngine.skipPrevious();
            break;
          case "seek":
            if (typeof action.payload?.positionMs === "number") {
              playerEngine.seek(action.payload.positionMs);
            }
            break;
          case "seekBy": {
            const deltaMs = action.payload?.deltaMs;
            if (typeof deltaMs !== "number") break;
            const { positionMs, durationMs: total } = usePlayerStore.getState();
            const upperBound =
              total > 0 ? total : positionMs + Math.abs(deltaMs);
            playerEngine.seek(
              Math.min(upperBound, Math.max(0, positionMs + deltaMs)),
            );
            break;
          }
          case "toggleMute": {
            const level = toVolumeLevel(usePlayerStore.getState().volume);
            if (level > 0) {
              lastUnmutedLevelRef.current = level;
              playerEngine.setVolume(0);
            } else {
              playerEngine.setVolume(
                toVolumeGain(
                  lastUnmutedLevelRef.current || DEFAULT_UNMUTE_LEVEL,
                ),
              );
            }
            break;
          }
          case "like":
            if (currentTrack) {
              const fromGlobal = Boolean(action.payload?.fromGlobalShortcut);
              toggleLike(currentTrack.id, {
                onSuccess: (liked) => {
                  if (!fromGlobal) return;
                  showToast(
                    currentTrack.title || "Song",
                    liked ? "checkmark" : "info",
                    {
                      id: `like-toast-${currentTrack.id}`,
                      description: liked
                        ? "Added to favorites"
                        : "Removed from favorites",
                    },
                  );
                },
              });
            }
            break;
          case "volumeUp":
          case "volumeDown": {
            const current = usePlayerStore.getState().volume;
            const { volumeStep } = useShortcutsStore.getState();
            const direction = action.type === "volumeUp" ? 1 : -1;
            playerEngine.setVolume(
              stepVolumeGain(current, direction, volumeStep),
            );
            break;
          }
          case "setVolume": {
            if (typeof action.payload?.volume === "number") {
              const next = Math.min(1, Math.max(0, action.payload.volume));
              playerEngine.setVolume(next);
            }
            break;
          }
          case "focusMainWindow":
            break;
        }
      },
    );

    return cleanup;
  }, [currentTrack, toggleLike]);

  useEffect(() => {
    return usePlayerStore.subscribe((state, prev) => {
      if (state.positionMs === prev.positionMs) return;
      const sent = sentPositionRef.current;
      if (!sent) return;
      const expected = sent.playing
        ? sent.positionMs + (Date.now() - sent.at) * sent.rate
        : sent.positionMs;
      const allowedDrift = sent.playing
        ? PLAYING_RESYNC_DRIFT_MS
        : PAUSED_RESYNC_DRIFT_MS;
      if (Math.abs(state.positionMs - expected) > allowedDrift) {
        sentPositionRef.current = null;
        setSeekTick((t) => t + 1);
      }
    });
  }, []);

  useEffect(() => {
    if (!window.linerElectron?.overlayUpdateState) return;
    if (!isAuthenticated) return;

    const artistName = trackArtistNames(currentTrack);

    const positionMs = usePlayerStore.getState().positionMs;
    const positionAt = Date.now();
    const rate = playbackRate > 0 ? playbackRate : 1;

    const payload: OverlayStatePayload = {
      status,
      track: currentTrack
        ? {
            id: currentTrack.id,
            title: currentTrack.title,
            artist: artistName,
            album:
              typeof currentTrack.album === "string"
                ? currentTrack.album
                : currentTrack.album?.title,
            cover: effectiveCover || currentTrack.coverUrl,
            coverUrl: effectiveCover || currentTrack.coverUrl,
            durationMs: currentTrack.durationMs || durationMs,
          }
        : null,
      positionMs,
      positionAt,
      playbackRate: rate,
      durationMs,
      volume,
      isLiked,
      lyrics: overlayLyrics,
      mascot,
      accent,
      openMainOnDoubleClick,
      clickThrough,
    };

    sentPositionRef.current = {
      positionMs,
      at: positionAt,
      rate,
      playing: status === "playing",
    };
    window.linerElectron.overlayUpdateState(payload);
  }, [
    isAuthenticated,
    status,
    durationMs,
    volume,
    playbackRate,
    currentTrack,
    effectiveCover,
    isLiked,
    seekTick,
    overlayLyrics,
    mascot,
    accent,
    openMainOnDoubleClick,
    clickThrough,
  ]);
}
