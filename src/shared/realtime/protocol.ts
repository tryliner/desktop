import type { Notification, Share } from "@/shared/contracts";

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

export interface TrackRef {
  id: string;
  title: string;
  artists: TrackArtistRef[];
  durationMs: number | null;
  coverUrl?: string;
  explicit?: boolean;
}

export interface RoomSpeedPitch {
  playbackRate: number;
  pitchSemitones: number;
  isPitchLinked: boolean;
}

export interface PlaybackState {
  /** Missing on older servers, where the room plays at normal speed. */
  speedPitch?: RoomSpeedPitch;
  itemId: string | null;
  positionMs: number;
  serverTime: number;
  playing: boolean;
}

export interface QueueItem {
  itemId: string;
  track: TrackRef;
  addedBy: string;
  addedAt: number;
}

export type MemberControl = "none" | "granted" | "forbidden";

export interface RoomMember {
  userId: string;
  displayName: string;
  avatarUrl: string | null;
  joinedAt: number;
  online: boolean;
  control: MemberControl;
}

export type ControlMode = "host" | "members";

export interface RoomSettings {
  controlMode: ControlMode;
  maxMembers: number;
}

export interface RoomPerson {
  userId: string;
  displayName: string;
  avatarUrl: string | null;
}

export interface RoomInvitee extends RoomPerson {
  expiresAt: number;
}

export interface RoomView {
  id: string;
  version: number;
  hostId: string;
  hostOnline: boolean;
  createdAt: number;
  settings: RoomSettings;
  members: RoomMember[];
  invites: RoomInvitee[];
  current: QueueItem | null;
  queue: QueueItem[];
  /** Complete snapshots and atomic updates need no legacy per-item debounce. */
  queueComplete?: boolean;
  playback: PlaybackState;
}

export type RoomEndReason = "host_left" | "host_disconnected" | "removed";

type Empty = Record<string, never>;

interface VersionResult {
  version: number;
}

export interface HelloPayload {
  token: string;
  deviceId?: string;
  platform?: string;
  clientVersion?: string;
}

export interface HelloResult {
  room?: RoomView | null;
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
  "presence.query": {
    payload: { userIds: string[] };
    result: { online: string[] };
  };
  "room.create": {
    payload: { controlMode?: ControlMode };
    result: { room: RoomView };
  };
  "room.leave": { payload: Empty; result: Empty };
  "room.end": { payload: Empty; result: Empty };
  "room.snapshot": { payload: Empty; result: { room: RoomView } };
  "room.join": { payload: { roomId: string }; result: { room: RoomView } };
  "room.invite": { payload: { userId: string }; result: Empty };
  "room.invite.accept": {
    payload: { roomId: string };
    result: { room: RoomView };
  };
  "room.invite.decline": { payload: { roomId: string }; result: Empty };
  "room.invite.list": {
    payload: Empty;
    result: { invites: PendingRoomInvite[] };
  };
  "room.invite.cancel": { payload: { userId: string }; result: Empty };
  "room.invite.busy": {
    payload: { userIds: string[] };
    result: { busy: string[] };
  };
  "room.kick": { payload: { userId: string }; result: Empty };
  "room.play": { payload: Empty; result: VersionResult };
  "room.pause": { payload: Empty; result: VersionResult };
  "room.speedPitch": { payload: RoomSpeedPitch; result: VersionResult };
  "room.seek": { payload: { positionMs: number }; result: VersionResult };
  "room.jump": { payload: { itemId: string }; result: VersionResult };
  "room.queue.replace": {
    payload: {
      roomId: string;
      version: number;
      playFirst: boolean;
      offset: number;
      total: number;
      tracks: TrackRef[];
    };
    result: VersionResult;
  };
  "room.queue.remove": { payload: { itemId: string }; result: VersionResult };
  "room.queue.add": {
    payload: { track: TrackRef; afterItemId?: string | null };
    result: VersionResult & { itemId: string };
  };
  "room.settings": {
    payload: { controlMode: ControlMode };
    result: VersionResult;
  };
  "room.member.control": {
    payload: { userId: string; control: MemberControl };
    result: VersionResult;
  };
}

export type ClientRequestType = keyof ClientRequestMap;
export type ClientPayload<T extends ClientRequestType> =
  ClientRequestMap[T]["payload"];
export type ClientResult<T extends ClientRequestType> =
  ClientRequestMap[T]["result"];

export interface PendingRoomInvite {
  roomId: string;
  host: RoomPerson;
  expiresAt: number;
}

export interface ServerEventMap {
  "np.changed": {
    userId: string;
    online: boolean;
    nowPlaying: NowPlaying | null;
  };
  "np.revoked": { userId: string };
  "room.playback": {
    roomId: string;
    version: number;
    current: QueueItem | null;
    playback: PlaybackState;
  };
  "room.queue": {
    roomId: string;
    version: number;
    queue: QueueItem[];
    complete?: boolean;
  };
  "room.members": {
    roomId: string;
    version: number;
    hostId: string;
    hostOnline: boolean;
    members: RoomMember[];
    invites: RoomInvitee[];
  };
  "room.settings": { roomId: string; version: number; settings: RoomSettings };
  "room.ended": { roomId: string; reason: RoomEndReason };
  "room.invited": PendingRoomInvite;
  "room.invite.revoked": { roomId: string; reason: "cancelled" | "ended" };
  "notification.new": { notification: Notification; unreadCount: number };
  "share.new": { share: Share };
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
  | "room_full"
  | "room_not_found"
  | "not_in_room"
  | "already_in_room"
  | "not_friends"
  | "not_host"
  | "queue_full"
  | "item_not_found"
  | "nothing_to_play"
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
