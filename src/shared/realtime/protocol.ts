// The realtime socket protocol, copied from the api (`src/modules/realtime/protocol`) without the
// listening rooms: staging answers `room.*` with `unknown_type`, they live in the Plus build.
import type { Notification } from "@/shared/contracts";

export const PROTOCOL_VERSION = 1;
export const WS_PATH = "/v1/realtime/ws";

export const CLOSE_CODES = {
  helloTimeout: 4000,
  badHello: 4001,
  unauthorized: 4003,
  sessionExpired: 4004,
  rateLimited: 4008,
  slowConsumer: 4009,
  shuttingDown: 4100,
} as const;

export interface TrackArtistRef {
  id?: string;
  name: string;
}

/** The track of a now playing state as the catalog knows it. */
export interface NowPlayingTrack {
  id: string;
  title: string;
  artists: TrackArtistRef[];
  /** null when the catalog does not know it */
  durationMs: number | null;
  coverUrl?: string;
  explicit?: boolean;
}

export interface NowPlaying {
  userId: string;
  track: NowPlayingTrack;
  positionMs: number;
  serverTime: number;
  playing: boolean;
  updatedAt: number;
}

export interface ProfileVisibility {
  isPublic: boolean;
  showActivity: boolean;
}

type Empty = Record<string, never>;

export interface HelloPayload {
  token: string;
  deviceId?: string;
  platform?: string;
  clientVersion?: string;
}

export interface HelloResult {
  userId: string;
  connectionId: string;
  serverTime: number;
  tokenExpiresAt: number;
}

export interface ClientRequestMap {
  hello: { payload: HelloPayload; result: HelloResult };
  "time.sync": {
    payload: { t0: number };
    result: { t0: number; serverTime: number };
  };
  ping: { payload: Empty; result: { serverTime: number } };
  "auth.refresh": {
    payload: { token: string };
    result: { tokenExpiresAt: number };
  };
  "profile.refresh": { payload: Empty; result: ProfileVisibility };
  /** the listener names a track by id; the server looks up what it is */
  "np.update": {
    payload: { trackId: string; positionMs: number; playing: boolean };
    result: { nowPlaying: NowPlaying };
  };
  "np.clear": { payload: Empty; result: Empty };
  "np.watch": {
    payload: { userId: string };
    result: { userId: string; online: boolean; nowPlaying: NowPlaying | null };
  };
  "np.unwatch": { payload: { userId: string }; result: Empty };
}

export type ClientRequestType = keyof ClientRequestMap;
export type ClientPayload<T extends ClientRequestType> =
  ClientRequestMap[T]["payload"];
export type ClientResult<T extends ClientRequestType> =
  ClientRequestMap[T]["result"];

export interface ServerEventMap {
  "np.changed": {
    userId: string;
    online: boolean;
    nowPlaying: NowPlaying | null;
  };
  "np.revoked": { userId: string };
  "notification.new": { notification: Notification; unreadCount: number };
  "session.expiring": { tokenExpiresAt: number };
}

export type ServerEventType = keyof ServerEventMap;

export type ErrorCode =
  | "bad_request"
  | "unknown_type"
  | "not_authenticated"
  | "already_authenticated"
  | "unauthorized"
  | "forbidden"
  | "not_found"
  | "rate_limited"
  | "watch_limit"
  | "profile_private"
  | "plus_required"
  | "internal";

export interface ServerError {
  code: ErrorCode;
  message: string;
}

export type ServerMessage =
  | { re: string; ok: true; result: unknown }
  | { re: string; ok: false; error: ServerError }
  | { event: string; payload: unknown };
