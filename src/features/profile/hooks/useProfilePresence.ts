import { usePlayerState } from "@/features/player/hooks/usePlayerState";
import { isLocalTrackId } from "@/shared/media/local";
import { useNowPlaying, useRealtimeState } from "@/shared/realtime";
import type { ProfileCard } from "../model/types";

export interface ProfilePresence {
  online: boolean;
  /** "Title · Artists" of what plays; null when nothing does */
  song: string | null;
  playing: boolean;
}

const OFFLINE: ProfilePresence = { online: false, song: null, playing: false };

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
    const track = player.currentTrack;
    const shown =
      track && player.status !== "idle" && !isLocalTrackId(track.id)
        ? `${track.title} · ${track.artists}`
        : null;
    return {
      online: socket === "open",
      song: shown,
      playing:
        shown !== null &&
        (player.status === "playing" || player.status === "loading"),
    };
  }

  if (!watched || watched.status !== "ready" || !watched.online) return OFFLINE;
  const song = watched.nowPlaying;
  return {
    online: true,
    song: song
      ? `${song.track.title} · ${song.track.artists.map((a) => a.name).join(", ")}`
      : null,
    playing: Boolean(song?.playing),
  };
}
