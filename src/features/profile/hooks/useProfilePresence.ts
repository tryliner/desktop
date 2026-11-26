import { usePlayerState } from "@/features/player/hooks/usePlayerState";
import { mediaUrl } from "@/shared/api";
import { isLocalTrackId } from "@/shared/media/local";
import { useNowPlaying, useRealtimeState } from "@/shared/realtime";
import type { ProfileCard } from "../model/types";

/** the track on the activity card; `positionMs` was the position at local time `at` */
export interface PresenceTrack {
  title: string;
  artists: string;
  coverUrl?: string;
  durationMs: number | null;
  positionMs: number;
  at: number;
}

export interface ProfilePresence {
  online: boolean;
  track: PresenceTrack | null;
  playing: boolean;
}

const OFFLINE: ProfilePresence = { online: false, track: null, playing: false };

/**
 * Whether the person of a profile is online and what they play. A visitor reads it from the socket
 * (the server's word, and only when the owner shares it); the owner reads their own player and
 * their own socket, so it shows at once and without asking the server.
 */
export function useProfilePresence(profile: ProfileCard): ProfilePresence {
  const own = profile.live === "own";
  const watched = useNowPlaying(own ? null : profile.userId);
  const socket = useRealtimeState();
  const player = usePlayerState();

  if (own) {
    const current = player.currentTrack;
    const shown =
      current && player.status !== "idle" && !isLocalTrackId(current.id)
        ? current
        : null;
    return {
      online: socket === "open",
      track: shown
        ? {
            title: shown.title,
            artists: shown.artists,
            coverUrl: shown.coverUrl || undefined,
            durationMs: player.durationMs > 0 ? player.durationMs : null,
            positionMs: player.positionMs,
            at: Date.now(),
          }
        : null,
      playing:
        shown !== null &&
        (player.status === "playing" || player.status === "loading"),
    };
  }

  if (!watched || watched.status !== "ready" || !watched.online) return OFFLINE;
  const song = watched.nowPlaying;
  return {
    online: true,
    track: song
      ? {
          title: song.track.title,
          artists: song.track.artists.map((artist) => artist.name).join(", "),
          coverUrl: song.track.coverUrl
            ? mediaUrl(song.track.coverUrl)
            : undefined,
          durationMs: song.track.durationMs,
          positionMs: song.positionMs,
          at: watched.receivedAt,
        }
      : null,
    playing: Boolean(song?.playing),
  };
}
