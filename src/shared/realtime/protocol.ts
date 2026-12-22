import type {
  PlaybackState as ServerPlaybackState,
  RoomSpeedPitch,
  RoomView as ServerRoomView,
} from "../contracts/realtime.generated";

export * from "../contracts/realtime.generated";

export type PlaybackState = Omit<ServerPlaybackState, "speedPitch"> & {
  speedPitch?: RoomSpeedPitch;
};

export type RoomView = Omit<ServerRoomView, "playback"> & {
  playback: PlaybackState;
  queueComplete?: boolean;
};
