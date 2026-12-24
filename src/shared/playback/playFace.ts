import type { PlayerStatus, RoomSeat } from "./store/playerStoreTypes";

export type PlayFace = "play" | "pause" | "sound" | "muted";

export function playFace(
  status: PlayerStatus,
  room: RoomSeat | null,
): PlayFace {
  const playing = status === "playing";
  if (!room) return playing ? "pause" : "play";
  if (!room.live) return "play";
  if (room.muted) return "muted";
  if (room.control) return playing ? "pause" : "play";
  return playing || status === "loading" || !room.playing ? "sound" : "play";
}

const PLAY_FACE_NAME: Record<PlayFace, string> = {
  play: "Play",
  pause: "Pause",
  sound: "player.room.mute",
  muted: "player.room.unmute",
};

export function playFaceLabel(
  face: PlayFace,
  t: (key: string) => string,
): string {
  const name = PLAY_FACE_NAME[face];
  return face === "sound" || face === "muted" ? t(name) : name;
}
