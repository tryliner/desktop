// generated from the api's realtime protocol, do not edit. Run: pnpm contract:snapshot (in tryliner/api)
/* eslint-disable */

export type Notification = {
  id: string;
  kind: "friend_request" | "friend_accepted";
  actor: {
    id: string;
    username: string | null;
    displayName: string | null;
    avatarUrl: string | null;
  };
  readAt: string | null;
  /** ISO 8601 time */
  createdAt: string;
};
export type Share = {
  id: string;
  kind: "track" | "album" | "playlist" | "artist" | "profile";
  itemId: string;
  title: string;
  subtitle: string | null;
  artworkUrl: string | null;
  actor: {
    id: string;
    username: string | null;
    displayName: string | null;
    avatarUrl: string | null;
  };
  /** ISO 8601 time */
  createdAt: string;
};

export interface RequestPayloads {
  "hello": {
    token: string;
    deviceId?: string;
    platform?: string;
    clientVersion?: string;
    apiVersion?: 2;
    scope?: "full" | "sync";
  };
  "time.sync": {
    t0: number;
  };
  "ping": Record<string, unknown>;
  "auth.refresh": {
    token: string;
  };
  "np.update": {
    trackId: string;
    positionMs: number;
    playing: boolean;
  };
  "np.clear": Record<string, unknown>;
  "np.watch": {
    userId: string;
  };
  "np.unwatch": {
    userId: string;
  };
  "presence.query": {
    userIds: string[];
  };
  "sync.versions": Record<string, unknown>;
  "watch.add": {
    kind: "profile" | "playlist";
    id: string;
  };
  "watch.remove": {
    kind: "profile" | "playlist";
    id: string;
  };
  "playback.attach": {
    kind: "desktop" | "ios" | "android";
    deviceId: string;
    instanceId: string;
    name?: string;
    volume?: number;
    sound?: {
      rate: number;
      pitch: number;
      linked: boolean;
      reverb: boolean;
      level: number;
      keep: boolean;
      own: boolean;
      eq: {
        on: boolean;
        bands: number[];
        gains: number[];
        own: boolean | null;
      };
    };
  };
  "playback.detach": Record<string, unknown>;
  "playback.discord": {
    active: boolean;
  };
  "playback.queue": {
    term: number | null;
    total: number;
    offset: number;
    items: {
      key: number;
      track: {
        id: string;
        title: string;
        artists: {
          id?: string;
          name: string;
        }[];
        durationMs: number | null;
        coverUrl?: string;
        explicit?: boolean;
      };
      batchId?: string;
    }[];
    state: {
      index: number;
      positionMs: number;
      playing: boolean;
      waiting?: boolean;
      rate: number;
      shuffle: boolean;
      repeat: "off" | "all" | "one";
      endless: {
        kind: "wave";
        style: string | null;
        discovery: string;
        artists?: string[];
        language?: string;
      } | {
        kind: "station";
        id: string;
      } | {
        kind: "mix";
      } | null;
      missing: number[];
    };
  };
  "playback.report": {
    term: number;
    trackId: string;
    state: {
      index: number;
      positionMs: number;
      playing: boolean;
      waiting?: boolean;
      rate: number;
      shuffle: boolean;
      repeat: "off" | "all" | "one";
      endless: {
        kind: "wave";
        style: string | null;
        discovery: string;
        artists?: string[];
        language?: string;
      } | {
        kind: "station";
        id: string;
      } | {
        kind: "mix";
      } | null;
      missing: number[];
    };
    volume?: number;
    sound?: {
      rate: number;
      pitch: number;
      linked: boolean;
      reverb: boolean;
      level: number;
      keep: boolean;
      own: boolean;
      eq: {
        on: boolean;
        bands: number[];
        gains: number[];
        own: boolean | null;
      };
    };
  };
  "playback.load": {
    total: number;
    offset: number;
    items: {
      key: number;
      track: {
        id: string;
        title: string;
        artists: {
          id?: string;
          name: string;
        }[];
        durationMs: number | null;
        coverUrl?: string;
        explicit?: boolean;
      };
      batchId?: string;
    }[];
    state: {
      index: number;
      positionMs: number;
      playing: boolean;
      waiting?: boolean;
      rate: number;
      shuffle: boolean;
      repeat: "off" | "all" | "one";
      endless: {
        kind: "wave";
        style: string | null;
        discovery: string;
        artists?: string[];
        language?: string;
      } | {
        kind: "station";
        id: string;
      } | {
        kind: "mix";
      } | null;
      missing: number[];
    };
  };
  "playback.command": {
    command: {
      type: "play" | "pause" | "clear";
    } | {
      type: "next" | "previous";
      trackId: string;
    } | {
      type: "seek";
      trackId: string;
      positionMs: number;
    } | {
      type: "jump" | "remove";
      index: number;
      trackId: string;
    } | {
      type: "move";
      from: number;
      to: number;
      trackId: string;
    } | {
      type: "shuffle";
      on: boolean;
    } | {
      type: "repeat";
      mode: "off" | "all" | "one";
    } | {
      type: "volume";
      volume: number;
    } | {
      type: "sound";
      trackId: string;
      sound: {
        rate: number;
        pitch: number;
        linked: boolean;
        reverb: boolean;
        level: number;
        keep: boolean;
        own: boolean;
        eq: {
          on: boolean;
          bands: number[];
          gains: number[];
          own: boolean | null;
        };
      };
    } | {
      type: "put";
      item: {
        key: number;
        track: {
          id: string;
          title: string;
          artists: {
            id?: string;
            name: string;
          }[];
          durationMs: number | null;
          coverUrl?: string;
          explicit?: boolean;
        };
        batchId?: string;
      };
      next: boolean;
    };
  };
  "playback.transfer": {
    deviceId: string;
  };
  "playback.claim": {
    term: number;
  };
  "playback.decline": {
    term: number;
    reason: "needs_tap" | "unavailable" | "failed";
  };
  "room.create": {
    controlMode?: "host" | "members";
    speedPitch?: {
      playbackRate: number;
      pitchSemitones: number;
      isPitchLinked: boolean;
    };
    sound?: {
      reverb: boolean;
      level: number;
      eq: {
        on: boolean;
        bands: number[];
        gains: number[];
      };
    };
  };
  "room.leave": Record<string, unknown>;
  "room.end": Record<string, unknown>;
  "room.snapshot": Record<string, unknown>;
  "room.invite": {
    userId: string;
  };
  "room.invite.list": Record<string, unknown>;
  "room.invite.cancel": {
    userId: string;
  };
  "room.invite.busy": {
    userIds: string[];
  };
  "room.invite.accept": {
    roomId: string;
    switch?: boolean;
  };
  "room.join": {
    roomId: string;
    switch?: boolean;
  };
  "room.invite.decline": {
    roomId: string;
  };
  "room.request": {
    userId: string;
  };
  "room.request.answer": {
    userId: string;
    accept: boolean;
  };
  "room.play": Record<string, unknown>;
  "room.pause": Record<string, unknown>;
  "room.speedPitch": {
    playbackRate: number;
    pitchSemitones: number;
    isPitchLinked: boolean;
  };
  "room.sound": {
    reverb: boolean;
    level: number;
    eq: {
      on: boolean;
      bands: number[];
      gains: number[];
    };
  };
  "room.mute": {
    muted: boolean;
  };
  "room.seek": {
    positionMs: number;
  };
  "room.skip": Record<string, unknown>;
  "room.jump": {
    itemId: string;
    dropSkipped?: boolean;
    positionMs?: number;
  };
  "room.queue.replace": {
    roomId: string;
    version: number;
    playFirst: boolean;
    total: number;
    offset: number;
    tracks: {
      id: string;
      title: string;
      artists: {
        id?: string;
        name: string;
      }[];
      durationMs: number | null;
      coverUrl?: string;
      explicit?: boolean;
    }[];
    positionMs?: number;
    playing?: boolean;
  };
  "room.queue.add": {
    track: {
      id: string;
      title: string;
      artists: {
        id?: string;
        name: string;
      }[];
      durationMs: number | null;
      coverUrl?: string;
      explicit?: boolean;
    };
    afterItemId?: string | null;
  } | {
    trackId: string;
    afterItemId?: string | null;
  };
  "room.queue.move": {
    itemId: string;
    afterItemId: string | null;
  };
  "room.queue.remove": {
    itemId: string;
  };
  "room.settings": {
    controlMode: "host" | "members";
  };
  "room.kick": {
    userId: string;
  };
  "room.member.control": {
    userId: string;
    control: "none" | "granted" | "forbidden";
  };
  "room.duration": {
    itemId: string;
    durationMs: number;
  };
}

export type SyncTopic = 'playlists' | 'likes' | 'saved' | 'hidden' | 'profile' | 'notifications' | 'friends' | 'shares';

export interface SyncChange {
  topic: SyncTopic;
  op: 'upsert' | 'remove';
  id?: string;
  kind?: 'album' | 'artist' | 'playlist';
  rev?: number;
}

export const PROTOCOL_VERSION = 1;

export const WS_PATH = '/v1/realtime/ws';

export const WATCH_LIMIT_PER_CONNECTION = 20;

export const PRESENCE_QUERY_LIMIT = 100;

export const PLAYBACK_MAX_QUEUE = 500;

export const HELLO_TIMEOUT_MS = 5_000;

export const KEEPALIVE_INTERVAL_MS = 25_000;

export const MAX_MESSAGE_BYTES = 16 * 1024;

export const TRACK_MAX_DURATION_MS = 6 * 60 * 60 * 1000;

export const LOCAL_TRACK_PREFIX = 'local:';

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

export interface RoomSound {
  reverb: boolean;
  level: number;
  eq: { on: boolean; bands: number[]; gains: number[] };
}

export interface PlaybackState {
  speedPitch: RoomSpeedPitch;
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

export type MemberControl = 'none' | 'granted' | 'forbidden';

export interface RoomMember {
  userId: string;
  displayName: string;
  avatarUrl: string | null;
  joinedAt: number;
  online: boolean;
  control: MemberControl;
  muted: boolean;
}

export type ControlMode = 'host' | 'members';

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

export interface PendingRoomInvite {
  roomId: string;
  host: RoomPerson;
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
  playback: PlaybackState;
  sound: RoomSound;
}

export type RoomEndReason = 'host_left' | 'host_disconnected' | 'removed';

/** The track of a now playing state as the catalog knows it; nothing in it comes from the listener. */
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

/** Whether the owner's profile shows their now playing to visitors (the module, not hidden, `everyone`). */
export interface ProfileVisibility {
  isPublic: boolean;
}

export type PlaybackDeviceKind = 'desktop' | 'ios' | 'android';

export type PlaybackRepeat = 'off' | 'all' | 'one';

export type PlaybackDeclineReason = 'needs_tap' | 'unavailable' | 'failed';

export type PlaybackEndless =
  { kind: 'wave'; style: string | null; discovery: string } | { kind: 'station'; id: string } | { kind: 'mix' };

export interface PlaybackItem {
  key: number;
  track: TrackRef;
  batchId?: string;
}

export interface PlaybackPosition {
  index: number;
  positionMs: number;
  playing: boolean;
  waiting?: boolean;
  rate: number;
  shuffle: boolean;
  repeat: PlaybackRepeat;
  endless: PlaybackEndless | null;
  missing: number[];
}

export interface PlaybackSound {
  rate: number;
  pitch: number;
  linked: boolean;
  reverb: boolean;
  level: number;
  keep: boolean;
  own: boolean;
  eq: { on: boolean; bands: number[]; gains: number[]; own: boolean | null };
}

export interface PlaybackDevice {
  deviceId: string;
  kind: PlaybackDeviceKind;
  name: string | null;
  volume: number | null;
  sound: PlaybackSound | null;
  online: boolean;
}

export interface PlaybackSession extends PlaybackPosition {
  term: number;
  version: number;
  queueVersion: number;
  serverTime: number;
  output: { deviceId: string; instanceId: string; online: boolean };
  pending: { term: number; deviceId: string; deferred: boolean } | null;
}

export type PlaybackCommand =
  | { type: 'play' | 'pause' | 'clear' }
  | { type: 'next' | 'previous'; trackId: string }
  | { type: 'seek'; trackId: string; positionMs: number }
  | { type: 'jump' | 'remove'; index: number; trackId: string }
  | { type: 'move'; from: number; to: number; trackId: string }
  | { type: 'shuffle'; on: boolean }
  | { type: 'repeat'; mode: PlaybackRepeat }
  | { type: 'volume'; volume: number }
  | { type: 'sound'; trackId: string; sound: PlaybackSound }
  | { type: 'put'; item: PlaybackItem; next: boolean };

export interface VersionStamp {
  epoch: string;
  version: number;
}

export type WatchKind = 'profile' | 'playlist';

export interface WatchTarget {
  kind: WatchKind;
  id: string;
}

export type Empty = Record<string, never>;

export interface HelloResult {
  userId: string;
  connectionId: string;
  serverTime: number;
  tokenExpiresAt: number;
  room: RoomView | null;
}

export interface PlaybackResult {
  term: number;
  version: number;
}

export interface VersionResult {
  version: number;
}

export interface ClientResultMap {
  hello: HelloResult;
  'time.sync': { t0: number; serverTime: number };
  ping: { serverTime: number };
  'auth.refresh': { tokenExpiresAt: number };
  'np.update': { nowPlaying: NowPlaying };
  'np.clear': Empty;
  /** anyone may watch: `online` always, `nowPlaying` only while the owner shares it (null otherwise) */
  'np.watch': { userId: string; online: boolean; nowPlaying: NowPlaying | null };
  'np.unwatch': Empty;
  /** which of up to 100 users have a connection now: online is public, as it is for `np.watch` */
  'presence.query': { online: string[] };
  'sync.versions': { epoch: string; versions: Partial<Record<SyncTopic, number>> };
  /** the answer is the version the watcher starts from; load the item after it */
  'watch.add': VersionStamp;
  'watch.remove': Empty;
  'playback.attach': { session: PlaybackSession | null; queue: PlaybackItem[]; devices: PlaybackDevice[] };
  'playback.detach': Empty;
  'playback.discord': Empty;
  'playback.queue': PlaybackResult | Empty;
  'playback.report': PlaybackResult;
  'playback.load': Empty;
  'playback.command': Empty;
  'playback.transfer': { term: number };
  'playback.claim': PlaybackResult;
  'playback.decline': Empty;
  'room.create': { room: RoomView };
  'room.leave': Empty;
  'room.end': Empty;
  'room.snapshot': { room: RoomView };
  'room.join': { room: RoomView };
  'room.invite': Empty;
  'room.invite.accept': { room: RoomView };
  'room.invite.decline': Empty;
  'room.invite.list': { invites: PendingRoomInvite[] };
  'room.invite.cancel': Empty;
  'room.invite.busy': { busy: string[] };
  'room.request': Empty;
  'room.request.answer': Empty;
  'room.play': VersionResult;
  'room.pause': VersionResult;
  'room.speedPitch': VersionResult;
  'room.sound': VersionResult;
  'room.mute': VersionResult;
  'room.seek': VersionResult;
  'room.skip': VersionResult;
  'room.jump': VersionResult;
  'room.queue.replace': VersionResult;
  'room.queue.add': VersionResult & { itemId: string };
  'room.queue.move': VersionResult;
  'room.queue.remove': VersionResult;
  'room.settings': VersionResult;
  'room.kick': Empty;
  'room.member.control': VersionResult;
  'room.duration': VersionResult;
}

export type ClientRequestType = keyof ClientResultMap;

export type ClientPayload<T extends ClientRequestType> = RequestPayloads[T];

export type ClientResult<T extends ClientRequestType> = ClientResultMap[T];

export interface ServerEventMap {
  'room.playback': {
    roomId: string;
    version: number;
    current: QueueItem | null;
    playback: PlaybackState;
    sound: RoomSound;
  };
  'room.queue': { roomId: string; version: number; queue: QueueItem[]; complete?: boolean };
  'room.members': {
    roomId: string;
    version: number;
    hostId: string;
    hostOnline: boolean;
    members: RoomMember[];
    invites: RoomInvitee[];
  };
  'room.settings': { roomId: string; version: number; settings: RoomSettings };
  'room.joined': { room: RoomView };
  'room.left': { roomId: string };
  'room.ended': { roomId: string; reason: RoomEndReason };
  'room.invited': PendingRoomInvite;
  'room.invite.revoked': { roomId: string; reason: 'cancelled' | 'ended' };
  'room.requested': { roomId: string; user: RoomPerson; expiresAt: number };
  'room.request.answered': { roomId: string; accepted: boolean; room: RoomView | null };
  /** `nowPlaying` is null for a watcher the owner does not share their track with; `online` always shows */
  'np.changed': { userId: string; online: boolean; nowPlaying: NowPlaying | null };
  /** the same notification `GET /v1/me/notifications` lists */
  'notification.new': { notification: Notification; unreadCount: number };
  'share.new': { share: Share };
  'session.expiring': { tokenExpiresAt: number };
  'sync.changed': SyncChange & VersionStamp;
  'watch.changed': WatchTarget & VersionStamp;
  'playback.changed': { session: PlaybackSession };
  'playback.queue': { queueVersion: number; queue: PlaybackItem[] };
  'playback.devices': { devices: PlaybackDevice[] };
  'playback.perform': {
    term: number;
    sentAt: number;
    command: PlaybackCommand | { type: 'load'; queue: PlaybackItem[]; state: PlaybackPosition };
  };
  'playback.prepare': { session: PlaybackSession; queue: PlaybackItem[]; term: number };
  'playback.declined': { deviceId: string; reason: PlaybackDeclineReason };
}

export type ServerEventType = keyof ServerEventMap;

export interface ClientEnvelope<T extends ClientRequestType = ClientRequestType> {
  v: number;
  id: string;
  type: T;
  payload: ClientPayload<T>;
}

export const ERROR_CODES = [
  'bad_request',
  'unknown_type',
  'not_authenticated',
  'already_authenticated',
  'unauthorized',
  'forbidden',
  'not_found',
  'rate_limited',
  'room_full',
  'room_not_found',
  'not_in_room',
  'already_in_room',
  'not_friends',
  'not_host',
  'queue_full',
  'item_not_found',
  'nothing_to_play',
  'watch_limit',
  'conflict',
  'internal',
] as const;

export type ErrorCode = (typeof ERROR_CODES)[number];

export interface ServerError {
  code: ErrorCode;
  message: string;
}

export type ServerResponse<T extends ClientRequestType = ClientRequestType> =
  { re: string; ok: true; result: ClientResult<T> } | { re: string; ok: false; error: ServerError };

export interface ServerEvent<T extends ServerEventType = ServerEventType> {
  event: T;
  payload: ServerEventMap[T];
}

export type ServerMessage = ServerResponse | ServerEvent;
