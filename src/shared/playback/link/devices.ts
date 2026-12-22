import type { PlaybackDevice } from "@/shared/realtime/protocol";
import type { LinkView } from "./playbackLink";

export type DeviceStatus =
  | "playing"
  | "paused"
  | "moving"
  | "next_track"
  | "no_tracks"
  | "needs_tap"
  | "play_here"
  | "silent"
  | "offline"
  | "here"
  | "online";

export interface DeviceRow {
  device: PlaybackDevice;
  own: boolean;
  output: boolean;
  status: DeviceStatus;
}

const statusOf = (
  view: LinkView,
  { deviceId, online }: PlaybackDevice,
  playing: boolean,
): DeviceStatus => {
  const { session, moving, notice, self } = view;
  if (!online) return "offline";
  if (moving === deviceId) return "moving";
  if (session?.pending?.deferred && session.pending.deviceId === deviceId)
    return view.more ? "next_track" : "no_tracks";
  if (notice?.deviceId === deviceId) {
    if (notice.reason !== "needs_tap") return "silent";
    return deviceId === self ? "play_here" : "needs_tap";
  }
  if (session?.output.deviceId === deviceId)
    return playing ? "playing" : "paused";
  return deviceId === self ? "here" : "online";
};

export function deviceRows(view: LinkView, playing: boolean): DeviceRow[] {
  return [...view.devices]
    .sort(
      (a, b) =>
        Number(b.deviceId === view.self) - Number(a.deviceId === view.self),
    )
    .map((device) => ({
      device,
      own: device.deviceId === view.self,
      output: device.deviceId === view.session?.output.deviceId,
      status: statusOf(view, device, playing),
    }));
}

export const outputOf = (view: LinkView): PlaybackDevice | undefined =>
  view.devices.find(
    ({ deviceId }) => deviceId === view.session?.output.deviceId,
  );

export const hasOthers = (view: LinkView): boolean =>
  view.role === "remote" ||
  view.devices.some(({ deviceId, online }) => online && deviceId !== view.self);

export const severalDesktops = (devices: PlaybackDevice[]): boolean =>
  devices.filter(({ kind }) => kind === "desktop").length > 1;
