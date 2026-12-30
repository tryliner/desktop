import { toVolumeLevel, type PlayerState } from "@/features/player";
import type { MprisStatePayload } from "@/features/mpris";
import { trackArtistNames } from "@/shared/lib/trackArtistNames";

export interface MprisPayloadOptions {
  explicitSeek?: boolean;
  volumeAckId?: number | null;
  handledVolumeActionId?: number;
}

export function toPayload(
  state: PlayerState,
  options: MprisPayloadOptions = {},
): MprisStatePayload {
  const track = state.currentTrack;
  const durationMs = state.durationMs || track?.durationMs || 0;
  const rate =
    Number.isFinite(state.playbackRate) && state.playbackRate > 0
      ? state.playbackRate
      : 1;

  return {
    status: state.status,
    track: track
      ? {
          id: track.id,
          title: track.title,
          artist: trackArtistNames(track),
          ...(track.album?.title ? { album: track.album.title } : {}),
          ...(track.coverUrl ? { coverUrl: track.coverUrl } : {}),
          durationMs: track.durationMs || durationMs,
        }
      : null,
    positionMs: state.positionMs,
    durationMs,
    volume: toVolumeLevel(state.volume),
    playbackRate: rate,
    shuffle: state.shuffle,
    repeat: state.repeat,
    ...(options.explicitSeek ? { explicitSeek: true } : {}),
    ...(options.volumeAckId != null
      ? { volumeAckId: options.volumeAckId }
      : {}),
    ...(options.handledVolumeActionId && options.handledVolumeActionId > 0
      ? { handledVolumeActionId: options.handledVolumeActionId }
      : {}),
  };
}

export function hasMeaningfulChange(
  state: PlayerState,
  prev: PlayerState,
): boolean {
  return (
    state.status !== prev.status ||
    state.currentTrack !== prev.currentTrack ||
    state.durationMs !== prev.durationMs ||
    state.volume !== prev.volume ||
    state.playbackRate !== prev.playbackRate ||
    state.shuffle !== prev.shuffle ||
    state.repeat !== prev.repeat
  );
}
