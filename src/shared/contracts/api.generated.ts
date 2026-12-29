// generated from the api's route schemas, do not edit. Run: pnpm contract:export <desktop>/src/shared/contracts/api.generated.ts (in tryliner/api)
/* eslint-disable */

export type AccountSession = {
  id: string;
  device: SessionDevice;
  /** ISO 8601 time */
  signedInAt: string;
  /** ISO 8601 time */
  lastActiveAt: string;
  current: boolean;
};

export type AccountSessions = {
  items: AccountSession[];
};

export type ActivitySettings = {
  listeningHistory: boolean;
};

export type AddItemsResult = {
  added: number;
  duplicates: number;
  rejected: number;
  overLimit: number;
  playlist: Playlist;
};

export type ArtistSnapshot = {
  name: string;
  cover?: Cover;
};

export type AuthTokens = {
  accessToken: string;
  refreshToken: string;
  /** ISO 8601 time */
  accessTokenExpiresAt: string;
  user: AuthUser;
};

export type AuthUser = {
  id: string;
  email: string;
  username: string | null;
  displayName: string | null;
  avatarUrl: string | null;
  passwordChangedAt: string | null;
  hasPassword: boolean;
  /** ISO 8601 time */
  createdAt: string;
};

export type BundleManifest = {
  bundleVersion: string;
  minAppVersion: string;
  downloadUrl: string;
  sha256: string;
  size: number;
  signature: string;
  /** ISO 8601 time */
  releasedAt: string;
  releaseNotes?: string;
};

export type CatalogAlbumDetails = {
  type: "album";
  id: string;
  title: string;
  artists: {
    id: string | null;
    name: string;
  }[];
  year?: number;
  cover?: Cover;
  trackCount?: number;
  tracks: Track[];
};

export type CatalogArtistDetails = {
  type: "artist";
  id: string;
  name: string;
  cover?: Cover;
  monthlyListeners?: string;
  followers?: number;
  bio?: string;
  geniusImageUrl?: string;
  geniusAka?: string[];
  geniusUsername?: string;
  verified: boolean;
  tracks: Track[];
  albums: {
    id: string;
    title: string;
    year?: number;
    cover?: Cover;
    explicit?: boolean;
    trackCount?: number;
  }[];
  singles: {
    id: string;
    title: string;
    year?: number;
    cover?: Cover;
    explicit?: boolean;
    trackCount?: number;
    releaseType: "single" | "ep";
  }[];
};

export type CatalogPlaylistDetails = {
  type: "playlist";
  id: string;
  title: string;
  author?: string;
  description?: string;
  year?: number;
  cover?: Cover;
  trackCount?: number;
  tracks: Track[];
};

export type CatalogSearchItem = {
  type: "track";
  /** youtube video id or sc:<soundcloud id> */
  id: string;
  title: string;
  artists: {
    id: string | null;
    name: string;
  }[];
  durationMs: number | null;
  album?: {
    id: string;
    title: string;
  };
  cover?: Cover;
  explicit?: boolean;
  audioVariant?: "music-video" | "premium-only";
} | {
  type: "artist";
  id: string;
  name: string;
  cover?: Cover;
} | {
  type: "album";
  id: string;
  title: string;
  artists: {
    id: string | null;
    name: string;
  }[];
  year?: number;
  cover?: Cover;
} | {
  type: "playlist";
  id: string;
  title: string;
  author?: string;
  cover?: Cover;
};

export type CatalogSearchResponse = {
  items: CatalogSearchItem[];
};

export type CatalogTrackDetails = {
  /** youtube video id or sc:<soundcloud id> */
  id: string;
  title: string;
  artists: {
    id: string | null;
    name: string;
  }[];
  durationMs: number | null;
  album?: {
    id: string;
    title: string;
  };
  cover?: Cover;
  explicit?: boolean;
  audioVariant?: "music-video" | "premium-only";
  /** release year, e.g. 2021 */
  releaseDate?: string;
};

export type Challenge = {
  mode: "off" | "optional" | "required";
  algorithm: "argon2id-v1";
  token: string;
  salt: string;
  difficulty: number;
  memoryKiB: number;
  iterations: number;
  parallelism: 1;
  hashLength: 32;
  /** ISO 8601 time */
  expiresAt: string;
  turnstile: {
    mode: "off" | "optional" | "required";
    siteKey?: string;
    edge: boolean;
  };
};

export type ClientPlan = {
  source: "client";
  reason: ClientReason;
  ingest: IngestState | null;
  retryAfterSeconds: number | null;
};

export type ClientReason = "unsupported_provider" | "not_cached" | "budget_exhausted" | "daily_cap" | "ip_cap" | "unavailable";

export type CollectionKind = "album" | "playlist";

export type CollectionSnapshot = {
  title: string;
  author?: string;
  cover?: Cover;
  artists?: {
    id: string;
    name: string;
  }[];
  trackCount?: number;
};

export type Connection = {
  provider: Provider;
  available: boolean;
  account: DiscordConnection | null;
  onlySignInMethod: boolean;
};

export type ConnectionAuthorize = {
  authorizeUrl: string;
};

export type Connections = {
  items: Connection[];
};

export type Cover = {
  url: string;
  width: number | null;
  height: number | null;
};

export type DailyMix = {
  id: string;
  title: string;
  clusterArtists: string[];
  tracks: Track[];
};

export type DailyMixes = {
  items: DailyMix[];
};

export type DiscordConnection = {
  username: string;
  displayName: string | null;
  avatarUrl: string | null;
};

export type EdgeChallengeResponse = {
  challenge: EdgeChallengeSchema | null;
  rotatesAt: string | null;
};

export type EdgeChallengeSchema = {
  seed: string;
  rounds: number;
  ops: ({
    op: "xor";
    mask: number[];
  } | {
    op: "add";
    delta: number;
  } | {
    op: "rotl";
    bits: number;
  } | {
    op: "rev";
  } | {
    op: "swap";
    i: number;
    j: number;
  })[];
  payload: string;
};

export type EdgeKeyResponse = {
  key: string | null;
  rotatesAt: string | null;
};

export type ErrorResponse = {
  statusCode: number;
  /** standard status phrase, e.g. Not Found */
  error: string;
  /** stable UPPER_SNAKE code */
  code: string;
  message: string;
  /** only on 429 */
  retryAfterSeconds?: number;
};

export type Friend = {
  user: FriendUser;
  /** ISO 8601 time */
  since: string;
  /** whether the friend has a desktop connected right now */
  online: boolean;
};

export type FriendRequest = {
  user: FriendUser;
  /** ISO 8601 time */
  createdAt: string;
};

export type FriendRequestDirection = "incoming" | "outgoing";

export type FriendRequestResult = {
  status: "sent";
} | Friendship;

export type FriendRequestsPage = {
  items: FriendRequest[];
  nextCursor: string | null;
  total: number;
};

export type Friendship = {
  status: "friends";
  /** ISO 8601 time */
  since: string;
};

export type FriendsPage = {
  items: Friend[];
  nextCursor: string | null;
  total: number;
};

export type FriendUser = {
  id: string;
  username: string | null;
  displayName: string | null;
  avatarUrl: string | null;
};

export type HealthResponse = {
  status: "ok";
  service: "data-service";
  instance: string;
  /** ISO 8601 time */
  timestamp: string;
};

export type HiddenItem = {
  id: string;
  kind: HiddenKind;
  track: Track;
  createdAt: string;
};

export type HiddenKind = "track" | "artist";

export type HiddenList = {
  items: HiddenItem[];
};

export type HistoryEntry = {
  bundleVersion: string;
  minAppVersion: string;
  downloadUrl: string;
  sha256: string;
  size: number;
  signature: string;
  /** ISO 8601 time */
  releasedAt: string;
  releaseNotes?: string;
  rollout: number;
  event: "publish" | "rollback";
  /** ISO 8601 time */
  at: string;
};

export type HistoryItem = {
  id: string;
  playbackSessionId: string;
  listeningSessionId: string;
  track: Track;
  playedDurationMs: number;
  completionRate: number;
  completed: boolean;
  skipped: boolean;
  loopCount: number;
  hasSeekBackward: boolean;
  context: {
    type: string;
    id?: string;
  } | null;
  /** ISO 8601 time */
  listenedAt: string;
};

export type HistoryPage = {
  items: HistoryItem[];
  nextCursor: string | null;
};

export type HistoryResponse = {
  items: HistoryEntry[];
};

export type IngestState = "queued" | "waiting_demand" | "unfindable" | "skipped";

export type LayoutModule = {
  id: string;
  type: "top_tracks";
  visibility: "everyone" | "friends";
  settings: {
    range: "week" | "month" | "all";
    limit: number;
  };
} | {
  id: string;
  type: "top_artists";
  visibility: "everyone" | "friends";
  settings: {
    range: "week" | "month" | "all";
    limit: number;
  };
} | {
  id: string;
  type: "recent_tracks";
  visibility: "everyone" | "friends";
  settings: {
    limit: number;
  };
} | {
  id: string;
  type: "pinned_playlists";
  visibility: "everyone" | "friends";
  settings: {
    playlistIds: string[];
  };
} | {
  id: string;
  type: "saved";
  visibility: "everyone" | "friends";
  settings: {
    albumIds: string[];
  };
} | {
  id: string;
  type: "now_playing";
  visibility: "everyone" | "friends";
  settings: Record<string, unknown>;
};

export type LikedTrack = {
  track: Track;
  /** ISO 8601 time */
  likedAt: string;
};

export type LikedTracksPage = {
  items: LikedTrack[];
  nextCursor: string | null;
};

export type LyricsCandidateSchema = Record<string, unknown>;

export type LyricsReportReason = "wrong_song" | "wrong_words" | "out_of_sync";

export type MediaImage = {
  kind: "avatar";
  url: string;
  width: number;
  height: number;
  animated: boolean;
};

export type MediaUpload = {
  uploadId: string;
  url: string;
  method: "PUT";
  headers: {
    "content-type": string;
    "content-length": string;
  };
  maxBytes: number;
  /** ISO 8601 time */
  expiresAt: string;
};

export type ModuleType = "top_tracks" | "top_artists" | "recent_tracks" | "pinned_playlists" | "saved" | "now_playing";

export type MostSaved = {
  items: MostSavedItem[];
};

export type MostSavedItem = {
  type: CollectionKind;
  id: string;
  title: string;
  subtitle: string;
  artists?: {
    id: string;
    name: string;
  }[];
  coverUrl: string;
  saves: number;
};

export type MyProfile = {
  revision: number;
  layout: ProfileLayout;
  activity: ActivitySettings;
  identity: ProfileIdentity;
  incomingFriendRequests: number;
};

export type NameFont = "medeo" | "medeo-pixel" | "pixelify" | "playfair" | "barcode" | "broken-fax" | "comic";

export type Notification = {
  id: string;
  kind: NotificationKind;
  actor: FriendUser;
  readAt: string | null;
  /** ISO 8601 time */
  createdAt: string;
};

export type NotificationKind = "friend_request" | "friend_accepted";

export type NotificationsPage = {
  items: Notification[];
  nextCursor: string | null;
  unreadCount: number;
};

export type PlaybackContext = {
  type: string;
  id?: string;
};

export type PlaybackPlan = R2Plan | ClientPlan;

export type Playlist = {
  id: string;
  ownerId: string;
  author: FriendUser | null;
  sourcePlaylistId: string | null;
  title: string;
  description: string | null;
  isPublic: boolean;
  revision: number;
  trackCount: number;
  durationMs: number;
  coverUrl: string | null;
  coverUrls: string[];
  /** ISO 8601 time */
  createdAt: string;
  /** ISO 8601 time */
  updatedAt: string;
};

export type PlaylistDetails = {
  playlist: Playlist;
  owner: PlaylistOwner;
  items: PlaylistItem[];
  nextCursor: string | null;
};

export type PlaylistItem = {
  id: string;
  track: Track;
  /** ISO 8601 time */
  addedAt: string;
};

export type PlaylistList = {
  items: Playlist[];
};

export type PlaylistOwner = {
  username: string | null;
  displayName: string | null;
  avatarUrl: string | null;
};

export type PlaylistSearchResult = {
  items: PublicPlaylistSearchItem[];
};

export type PopularAlbum = {
  id: string;
  title: string;
  artist: string;
  artists?: {
    id: string;
    name: string;
  }[];
  coverUrl: string | null;
  year?: number;
  playCount: number;
  uniqueListeners: number;
  trackCount: number;
};

export type PopularAlbums = {
  /** how far back plays are counted */
  window: PopularWindow;
  items: PopularAlbum[];
};

export type PopularTrack = {
  track: Track;
  playCount: number;
  uniqueListeners: number;
};

export type PopularTracks = {
  /** how far back plays are counted */
  window: PopularWindow;
  items: PopularTrack[];
};

export type PopularWindow = "12h" | "24h" | "7d" | "30d" | "all";

export type PowSolution = {
  token: string;
  nonce: string;
};

export type ProfileBadge = {
  id: string;
  name: string;
  color: string | null;
  iconUrl: string | null;
};

export type ProfileFriend = {
  user: FriendUser;
  /** ISO 8601 time */
  since: string;
  friendship: "none" | "sent" | "received" | "friends" | "self" | null;
};

export type ProfileFriends = {
  count: number;
  preview: FriendUser[];
};

export type ProfileFriendship = {
  status: "none";
} | {
  status: "sent";
} | {
  status: "received";
} | Friendship;

export type ProfileFriendsPage = {
  items: ProfileFriend[];
  nextCursor: string | null;
  total: number;
};

export type ProfileIdentity = {
  displayName: string | null;
  bio: string | null;
  nameFont: NameFont | null;
  telegramHandle: string | null;
  discord: DiscordConnection | null;
};

export type ProfileLayout = {
  columns: LayoutModule[][];
  hidden: LayoutModule[][];
};

export type ProfileModule = {
  id: string;
  visibility?: "everyone" | "friends";
  type: "top_tracks";
  state: "ready";
  data: {
    range: "week" | "month" | "all";
    listenedMs: number;
    items: {
      track: Track;
      plays: number;
    }[];
  };
} | {
  id: string;
  visibility?: "everyone" | "friends";
  type: "top_artists";
  state: "ready";
  data: {
    range: "week" | "month" | "all";
    items: {
      artist: {
        id: string;
        name: string;
      };
      plays: number;
      cover: Cover | null;
    }[];
  };
} | {
  id: string;
  visibility?: "everyone" | "friends";
  type: "recent_tracks";
  state: "ready";
  data: {
    items: {
      track: Track;
      /** ISO 8601 time */
      playedAt: string;
    }[];
  };
} | {
  id: string;
  visibility?: "everyone" | "friends";
  type: "pinned_playlists";
  state: "ready";
  data: PlaylistList;
} | {
  id: string;
  visibility?: "everyone" | "friends";
  type: "saved";
  state: "ready";
  data: {
    total: number;
    items: {
      id: string;
      album: CollectionSnapshot;
    }[];
  };
} | {
  id: string;
  visibility?: "everyone" | "friends";
  type: "now_playing";
  state: "ready";
  data: Record<string, unknown>;
} | {
  id: string;
  visibility?: "everyone" | "friends";
  type: ModuleType;
  state: "empty" | "unavailable";
};

export type ProfileModuleCatalogue = {
  items: ProfileModuleInfo[];
};

export type ProfileModuleInfo = {
  type: ModuleType;
  defaultVisibility: "everyone" | "friends";
  needsSetup: boolean;
  activity: "listeningHistory" | null;
  viewerDependent: boolean;
  settings: ({
    name: "range";
    kind: "range";
    values: ("week" | "month" | "all")[];
    default: "week" | "month" | "all";
  } | {
    name: "limit";
    kind: "count";
    min: number;
    max: number;
    default: number;
  } | {
    name: "playlistIds";
    kind: "playlists";
    max: number;
    default: string[];
  } | {
    name: "albumIds";
    kind: "albums";
    max: number;
    default: string[];
  })[];
};

export type ProfileSearchItem = {
  id: string;
  username: string | null;
  displayName: string | null;
  avatarUrl: string | null;
  bio: string | null;
};

export type ProfileSearchResult = {
  items: ProfileSearchItem[];
};

export type ProfileUser = {
  id: string;
  username: string | null;
  displayName: string | null;
  avatarUrl: string | null;
  bio: string | null;
  nameFont: NameFont | null;
  telegramHandle: string | null;
  discord: DiscordConnection | null;
  badges: ProfileBadge[];
};

export type ProfileView = {
  user: ProfileUser;
  isOwner: boolean;
  friends: ProfileFriends;
  friendship: ProfileFriendship | null;
  columns: ProfileModule[][];
  hidden?: ProfileModule[][];
};

export type Provider = "discord" | "google";

export type PublicPlaylistSearchItem = {
  playlist: Playlist;
  owner: PlaylistOwner;
};

export type R2Plan = {
  source: "r2";
  url: string;
  /** ISO 8601 time */
  expiresAt: string;
  mimeType: string;
  codec: string | null;
  size: number;
};

export type RadioFallbackReport = {
  stationId: string;
  provider: "youtube" | "soundcloud";
  reason: string;
  trackIds: string[];
};

export type RadioStation = {
  stationId: string;
  items: Track[];
};

export type RecoveryLinkInfo = {
  maskedEmail: string;
  expiresAt: string;
};

export type RecoveryLinkPassword = {
  password: string;
};

export type RecoveryRequestAccepted = {
  expiresInMinutes: number;
};

export type Release = {
  bundleVersion: string;
  minAppVersion: string;
  downloadUrl: string;
  sha256: string;
  size: number;
  signature: string;
  /** ISO 8601 time */
  releasedAt: string;
  releaseNotes?: string;
  rollout: number;
};

export type ReleaseResponse = {
  release: Release | null;
};

export type RemoveAmbientResponse = {
  removed: number;
};

export type RolloutState = {
  latest: {
    bundleVersion: string;
    rollout: number;
  } | null;
  stable: {
    bundleVersion: string;
  } | null;
};

export type SaveAmbientResponse = {
  version: string;
  trackIds: string[];
};

export type SavedArtist = {
  id: string;
  snapshot: ArtistSnapshot | null;
  /** ISO 8601 time */
  savedAt: string;
};

export type SavedArtists = {
  items: SavedArtist[];
};

export type SavedCollection = {
  id: string;
  snapshot: CollectionSnapshot | null;
  /** ISO 8601 time */
  savedAt: string;
};

export type SavedCollections = {
  items: SavedCollection[];
};

export type SavedType = "all" | "album" | "playlist";

export type SessionDevice = {
  os: "windows" | "macos" | "linux" | "ios" | "android" | null;
  client: "desktop" | "browser" | null;
  appVersion: string | null;
  browser: string | null;
};

export type Share = {
  id: string;
  kind: "track" | "album" | "playlist" | "artist" | "profile";
  itemId: string;
  title: string;
  subtitle: string | null;
  artworkUrl: string | null;
  actor: FriendUser;
  /** ISO 8601 time */
  createdAt: string;
};

export type SharesList = {
  items: Share[];
};

export type SignInAttempt = {
  status: "pending" | "signed_in" | "failed" | "link_required" | "email_required";
  reason: "cancelled" | "expired" | "failed" | null;
  tokens: AuthTokens | null;
  emailHint: string | null;
  link: {
    email: string;
    hasPassword: boolean;
    canTakeOver: boolean;
  } | null;
};

export type SignInStart = {
  attemptId: string;
  authorizeUrl: string;
};

export type Track = {
  /** youtube video id or sc:<soundcloud id> */
  id: string;
  title: string;
  artists: {
    id: string | null;
    name: string;
  }[];
  durationMs: number | null;
  album?: {
    id: string;
    title: string;
  };
  cover?: Cover;
  explicit?: boolean;
  audioVariant?: "music-video" | "premium-only";
};

export type UpdaterHealth = {
  status: "ok";
};

export type UploadContentType = "image/png" | "image/jpeg" | "image/webp";

export type UsernameAvailability = {
  username: string;
  valid: boolean;
  available: boolean;
};

export type WaveBatch = {
  batchId: string;
  items: Track[];
};

export type WaveDiscovery = "familiar" | "balanced" | "fresh";

export type WaveStyle = {
  id: string;
  label: string;
  artist: {
    id: string | null;
    name: string;
  };
  share: number;
};

export type WaveStyles = {
  items: WaveStyle[];
};

/**
 * Every route of the api by `METHOD url` as fastify registers it. The link host is served
 * under /link and the updates host under /updater (platform/http/hosts.ts rewrites the path).
 * `never` means the route takes no such input; responses are keyed by status code.
 */
export interface ApiRoutes {
  "GET /health": {
    params: never;
    query: never;
    body: never;
    responses: {
      200: HealthResponse;
      500: ErrorResponse;
    };
  };
  "POST /v1/auth/challenge": {
    params: never;
    query: never;
    body: {
      purpose: "login" | "register" | "reset";
      email: string;
    };
    responses: {
      200: Challenge;
      400: ErrorResponse;
      429: ErrorResponse;
      500: ErrorResponse;
    };
  };
  "GET /v1/admin/tracks/:trackId/listen": {
    params: {
      trackId: string;
    };
    query: never;
    body: never;
    responses: {
      200: TrackListen;
      400: ErrorResponse;
      401: ErrorResponse;
      403: ErrorResponse;
      429: ErrorResponse;
      500: ErrorResponse;
      502: ErrorResponse;
      503: ErrorResponse;
    };
  };
  "GET /v1/moderator/tracks/:trackId/listen": {
    params: {
      trackId: string;
    };
    query: never;
    body: never;
    responses: {
      200: TrackListen;
      400: ErrorResponse;
      401: ErrorResponse;
      403: ErrorResponse;
      429: ErrorResponse;
      500: ErrorResponse;
      502: ErrorResponse;
      503: ErrorResponse;
    };
  };
  "GET /v1/auth/verify": {
    params: never;
    query: {
      action?: string;
    };
    body: never;
    responses: {
      200: string;
      400: ErrorResponse;
      404: ErrorResponse;
      500: ErrorResponse;
    };
  };
  "GET /v1/auth/username-available": {
    params: never;
    query: {
      username: string;
    };
    body: never;
    responses: {
      200: UsernameAvailability;
      400: ErrorResponse;
      429: ErrorResponse;
      500: ErrorResponse;
    };
  };
  "POST /v1/auth/register": {
    params: never;
    query: never;
    body: {
      email: string;
      password: string;
      username: string;
      displayName: string;
      pow?: PowSolution;
      turnstile?: string;
    };
    responses: {
      201: AuthTokens;
      400: ErrorResponse;
      403: ErrorResponse;
      409: ErrorResponse;
      429: ErrorResponse;
      500: ErrorResponse;
      503: ErrorResponse;
    };
  };
  "POST /v1/auth/login": {
    params: never;
    query: never;
    body: {
      email: string;
      password: string;
      pow?: PowSolution;
      turnstile?: string;
    };
    responses: {
      200: AuthTokens;
      400: ErrorResponse;
      401: ErrorResponse;
      403: ErrorResponse;
      429: ErrorResponse;
      500: ErrorResponse;
      503: ErrorResponse;
    };
  };
  "POST /v1/auth/refresh": {
    params: never;
    query: never;
    body: {
      refreshToken: string;
    };
    responses: {
      200: AuthTokens;
      400: ErrorResponse;
      401: ErrorResponse;
      403: ErrorResponse;
      500: ErrorResponse;
    };
  };
  "POST /v1/auth/logout": {
    params: never;
    query: never;
    body: {
      refreshToken: string;
    };
    responses: {
      204: null;
      400: ErrorResponse;
      500: ErrorResponse;
    };
  };
  "GET /v1/me": {
    params: never;
    query: never;
    body: never;
    responses: {
      200: AuthUser;
      401: ErrorResponse;
      403: ErrorResponse;
      429: ErrorResponse;
      500: ErrorResponse;
    };
  };
  "POST /v1/auth/recovery-link": {
    params: never;
    query: never;
    body: {
      email: string;
      pow?: PowSolution;
      turnstile?: string;
    };
    responses: {
      202: RecoveryRequestAccepted;
      400: ErrorResponse;
      403: ErrorResponse;
      429: ErrorResponse;
      500: ErrorResponse;
      503: ErrorResponse;
    };
  };
  "POST /v1/internal/users/:userId/recovery-link": {
    params: {
      userId: string;
    };
    query: never;
    body: never;
    responses: {
      200: {
        email: string;
        expiresInMinutes: number;
      };
      400: ErrorResponse;
      401: ErrorResponse;
      404: ErrorResponse;
      429: ErrorResponse;
      500: ErrorResponse;
      503: ErrorResponse;
    };
  };
  "GET /v1/auth/recovery-links/:token": {
    params: {
      token: string;
    };
    query: never;
    body: never;
    responses: {
      200: RecoveryLinkInfo;
      400: ErrorResponse;
      410: ErrorResponse;
      500: ErrorResponse;
    };
  };
  "POST /v1/auth/recovery-links/:token": {
    params: {
      token: string;
    };
    query: never;
    body: RecoveryLinkPassword;
    responses: {
      204: null;
      400: ErrorResponse;
      410: ErrorResponse;
      429: ErrorResponse;
      500: ErrorResponse;
    };
  };
  "GET /reset": {
    params: never;
    query: {
      token?: string;
    };
    body: never;
    responses: {
      200: string;
      400: ErrorResponse;
      410: string;
      500: ErrorResponse;
    };
  };
  "POST /reset": {
    params: never;
    query: never;
    body: {
      token: string;
      password: string;
      confirm: string;
    };
    responses: {
      200: string;
      400: ErrorResponse;
      410: string;
      422: string;
      429: string;
      500: ErrorResponse;
    };
  };
  "GET /reset/assets/:name": {
    params: {
      name: string;
    };
    query: never;
    body: never;
    responses: {
      200: unknown;
      400: ErrorResponse;
      404: ErrorResponse;
      500: ErrorResponse;
    };
  };
  "POST /v1/me/media/:kind/uploads": {
    params: {
      kind: "avatar";
    };
    query: never;
    body: {
      contentType: UploadContentType;
      size: number;
    };
    responses: {
      201: MediaUpload;
      400: ErrorResponse;
      401: ErrorResponse;
      429: ErrorResponse;
      500: ErrorResponse;
      503: ErrorResponse;
    };
  };
  "PUT /v1/me/media/:kind": {
    params: {
      kind: "avatar";
    };
    query: never;
    body: {
      uploadId: string;
    };
    responses: {
      200: MediaImage;
      400: ErrorResponse;
      401: ErrorResponse;
      404: ErrorResponse;
      409: ErrorResponse;
      500: ErrorResponse;
      503: ErrorResponse;
    };
  };
  "DELETE /v1/me/media/:kind": {
    params: {
      kind: "avatar";
    };
    query: never;
    body: never;
    responses: {
      204: null;
      400: ErrorResponse;
      401: ErrorResponse;
      500: ErrorResponse;
      503: ErrorResponse;
    };
  };
  "GET /v1/me/playlists": {
    params: never;
    query: never;
    body: never;
    responses: {
      200: PlaylistList;
      401: ErrorResponse;
      500: ErrorResponse;
    };
  };
  "POST /v1/me/playlists": {
    params: never;
    query: never;
    body: {
      title: string;
      description?: string | null;
    };
    responses: {
      201: Playlist;
      400: ErrorResponse;
      401: ErrorResponse;
      500: ErrorResponse;
    };
  };
  "GET /v1/playlists": {
    params: never;
    query: {
      q: string;
      limit?: number;
    };
    body: never;
    responses: {
      200: PlaylistSearchResult;
      400: ErrorResponse;
      500: ErrorResponse;
    };
  };
  "GET /v1/playlists/:playlistId": {
    params: {
      playlistId: string;
    };
    query: {
      cursor?: string;
      /** default: the whole playlist */
      limit?: number;
    };
    body: never;
    responses: {
      200: PlaylistDetails;
      304: null;
      400: ErrorResponse;
      401: ErrorResponse;
      404: ErrorResponse;
      500: ErrorResponse;
    };
  };
  "PATCH /v1/playlists/:playlistId": {
    params: {
      playlistId: string;
    };
    query: never;
    body: {
      title?: string;
      description?: string | null;
    };
    responses: {
      200: Playlist;
      400: ErrorResponse;
      401: ErrorResponse;
      404: ErrorResponse;
      500: ErrorResponse;
    };
  };
  "PUT /v1/playlists/:playlistId/visibility": {
    params: {
      playlistId: string;
    };
    query: never;
    body: {
      public: boolean;
    };
    responses: {
      200: Playlist;
      400: ErrorResponse;
      401: ErrorResponse;
      404: ErrorResponse;
      500: ErrorResponse;
    };
  };
  "POST /v1/playlists/:playlistId/cover/uploads": {
    params: {
      playlistId: string;
    };
    query: never;
    body: {
      contentType: UploadContentType;
      size: number;
    };
    responses: {
      201: MediaUpload;
      400: ErrorResponse;
      401: ErrorResponse;
      404: ErrorResponse;
      429: ErrorResponse;
      500: ErrorResponse;
      503: ErrorResponse;
    };
  };
  "PUT /v1/playlists/:playlistId/cover": {
    params: {
      playlistId: string;
    };
    query: never;
    body: {
      uploadId: string;
    };
    responses: {
      200: Playlist;
      400: ErrorResponse;
      401: ErrorResponse;
      404: ErrorResponse;
      409: ErrorResponse;
      500: ErrorResponse;
      503: ErrorResponse;
    };
  };
  "DELETE /v1/playlists/:playlistId/cover": {
    params: {
      playlistId: string;
    };
    query: never;
    body: never;
    responses: {
      200: Playlist;
      400: ErrorResponse;
      401: ErrorResponse;
      404: ErrorResponse;
      500: ErrorResponse;
      503: ErrorResponse;
    };
  };
  "POST /v1/playlists/:playlistId/copies": {
    params: {
      playlistId: string;
    };
    query: never;
    body: never;
    responses: {
      200: Playlist;
      201: Playlist;
      400: ErrorResponse;
      401: ErrorResponse;
      404: ErrorResponse;
      409: ErrorResponse;
      500: ErrorResponse;
    };
  };
  "DELETE /v1/playlists/:playlistId": {
    params: {
      playlistId: string;
    };
    query: never;
    body: never;
    responses: {
      204: null;
      400: ErrorResponse;
      401: ErrorResponse;
      404: ErrorResponse;
      500: ErrorResponse;
    };
  };
  "POST /v1/playlists/:playlistId/items": {
    params: {
      playlistId: string;
    };
    query: never;
    body: {
      trackIds: string[];
    };
    responses: {
      200: AddItemsResult;
      400: ErrorResponse;
      401: ErrorResponse;
      404: ErrorResponse;
      413: ErrorResponse;
      500: ErrorResponse;
    };
  };
  "DELETE /v1/playlists/:playlistId/items/:itemId": {
    params: {
      playlistId: string;
      itemId: string;
    };
    query: never;
    body: never;
    responses: {
      204: null;
      400: ErrorResponse;
      401: ErrorResponse;
      404: ErrorResponse;
      500: ErrorResponse;
    };
  };
  "POST /v1/playlists/:playlistId/items/:itemId/move": {
    params: {
      playlistId: string;
      itemId: string;
    };
    query: never;
    body: {
      beforeItemId?: string | null;
      revision: number;
    };
    responses: {
      200: Playlist;
      400: ErrorResponse;
      401: ErrorResponse;
      404: ErrorResponse;
      409: ErrorResponse;
      500: ErrorResponse;
    };
  };
  "GET /v1/me/likes": {
    params: never;
    query: {
      cursor?: string;
      /** default 30 */
      limit?: number;
    };
    body: never;
    responses: {
      200: LikedTracksPage;
      400: ErrorResponse;
      401: ErrorResponse;
      500: ErrorResponse;
    };
  };
  "PUT /v1/me/likes/:trackId": {
    params: {
      /** youtube video id or sc:<soundcloud id> */
      trackId: string;
    };
    query: never;
    body: {
      waveBatchId?: string;
    } | null;
    responses: {
      204: null;
      400: ErrorResponse;
      401: ErrorResponse;
      404: ErrorResponse;
      500: ErrorResponse;
    };
  };
  "DELETE /v1/me/likes/:trackId": {
    params: {
      /** youtube video id or sc:<soundcloud id> */
      trackId: string;
    };
    query: never;
    body: never;
    responses: {
      204: null;
      400: ErrorResponse;
      401: ErrorResponse;
      500: ErrorResponse;
    };
  };
  "GET /v1/me/saved/albums": {
    params: never;
    query: never;
    body: never;
    responses: {
      200: SavedCollections;
      401: ErrorResponse;
      500: ErrorResponse;
    };
  };
  "PUT /v1/me/saved/albums/:albumId": {
    params: {
      albumId: string;
    };
    query: never;
    body: never;
    responses: {
      204: null;
      400: ErrorResponse;
      401: ErrorResponse;
      404: ErrorResponse;
      500: ErrorResponse;
      503: ErrorResponse;
    };
  };
  "DELETE /v1/me/saved/albums/:albumId": {
    params: {
      albumId: string;
    };
    query: never;
    body: never;
    responses: {
      204: null;
      400: ErrorResponse;
      401: ErrorResponse;
      500: ErrorResponse;
    };
  };
  "GET /v1/me/saved/artists": {
    params: never;
    query: never;
    body: never;
    responses: {
      200: SavedArtists;
      401: ErrorResponse;
      500: ErrorResponse;
    };
  };
  "PUT /v1/me/saved/artists/:artistId": {
    params: {
      artistId: string;
    };
    query: never;
    body: never;
    responses: {
      204: null;
      400: ErrorResponse;
      401: ErrorResponse;
      404: ErrorResponse;
      500: ErrorResponse;
      503: ErrorResponse;
    };
  };
  "DELETE /v1/me/saved/artists/:artistId": {
    params: {
      artistId: string;
    };
    query: never;
    body: never;
    responses: {
      204: null;
      400: ErrorResponse;
      401: ErrorResponse;
      500: ErrorResponse;
    };
  };
  "GET /v1/me/saved/playlists": {
    params: never;
    query: never;
    body: never;
    responses: {
      200: SavedCollections;
      401: ErrorResponse;
      500: ErrorResponse;
    };
  };
  "PUT /v1/me/saved/playlists/:playlistId": {
    params: {
      playlistId: string;
    };
    query: never;
    body: never;
    responses: {
      204: null;
      400: ErrorResponse;
      401: ErrorResponse;
      404: ErrorResponse;
      500: ErrorResponse;
      503: ErrorResponse;
    };
  };
  "DELETE /v1/me/saved/playlists/:playlistId": {
    params: {
      playlistId: string;
    };
    query: never;
    body: never;
    responses: {
      204: null;
      400: ErrorResponse;
      401: ErrorResponse;
      500: ErrorResponse;
    };
  };
  "GET /v1/me/friends": {
    params: never;
    query: {
      cursor?: string;
      /** default 30 */
      limit?: number;
    };
    body: never;
    responses: {
      200: FriendsPage;
      400: ErrorResponse;
      401: ErrorResponse;
      500: ErrorResponse;
    };
  };
  "GET /v1/me/friend-requests": {
    params: never;
    query: {
      cursor?: string;
      /** default 30 */
      limit?: number;
      direction: FriendRequestDirection;
    };
    body: never;
    responses: {
      200: FriendRequestsPage;
      400: ErrorResponse;
      401: ErrorResponse;
      500: ErrorResponse;
    };
  };
  "POST /v1/me/friend-requests": {
    params: never;
    query: never;
    body: {
      userId: string;
    };
    responses: {
      200: FriendRequestResult;
      400: ErrorResponse;
      401: ErrorResponse;
      404: ErrorResponse;
      409: ErrorResponse;
      500: ErrorResponse;
    };
  };
  "DELETE /v1/me/friend-requests/:userId": {
    params: {
      userId: string;
    };
    query: never;
    body: never;
    responses: {
      204: null;
      400: ErrorResponse;
      401: ErrorResponse;
      500: ErrorResponse;
    };
  };
  "PUT /v1/me/friends/:userId": {
    params: {
      userId: string;
    };
    query: never;
    body: never;
    responses: {
      200: Friendship;
      400: ErrorResponse;
      401: ErrorResponse;
      404: ErrorResponse;
      409: ErrorResponse;
      500: ErrorResponse;
    };
  };
  "DELETE /v1/me/friends/:userId": {
    params: {
      userId: string;
    };
    query: never;
    body: never;
    responses: {
      204: null;
      400: ErrorResponse;
      401: ErrorResponse;
      500: ErrorResponse;
    };
  };
  "POST /v1/me/shares": {
    params: never;
    query: never;
    body: {
      userId: string;
      kind: "track" | "album" | "playlist" | "artist" | "profile";
      itemId: string;
      title: string;
      subtitle?: string;
      artworkUrl?: string;
    };
    responses: {
      204: null;
      400: ErrorResponse;
      401: ErrorResponse;
      403: ErrorResponse;
      500: ErrorResponse;
    };
  };
  "GET /v1/me/shares": {
    params: never;
    query: never;
    body: never;
    responses: {
      200: SharesList;
      401: ErrorResponse;
      500: ErrorResponse;
    };
  };
  "DELETE /v1/me/shares/:shareId": {
    params: {
      shareId: string;
    };
    query: never;
    body: never;
    responses: {
      204: null;
      400: ErrorResponse;
      401: ErrorResponse;
      500: ErrorResponse;
    };
  };
  "GET /v1/me/history": {
    params: never;
    query: {
      cursor?: string;
      /** default 30 */
      limit?: number;
    };
    body: never;
    responses: {
      200: HistoryPage;
      400: ErrorResponse;
      401: ErrorResponse;
      500: ErrorResponse;
    };
  };
  "POST /v1/me/history": {
    params: never;
    query: never;
    body: {
      playbackSessionId: string;
      listeningSessionId: string;
      /** youtube video id or sc:<soundcloud id> */
      trackId: string;
      playedDurationMs: number;
      trackDurationMs?: number;
      completionRate: number;
      completed?: boolean;
      skipped?: boolean;
      loopCount?: number;
      hasSeekBackward?: boolean;
      context?: PlaybackContext;
    };
    responses: {
      204: null;
      400: ErrorResponse;
      401: ErrorResponse;
      404: ErrorResponse;
      500: ErrorResponse;
    };
  };
  "GET /v1/charts/tracks": {
    params: never;
    query: {
      /** how far back plays are counted */
      window?: PopularWindow;
      /** default 50 */
      limit?: number;
    };
    body: never;
    responses: {
      200: PopularTracks;
      400: ErrorResponse;
      500: ErrorResponse;
    };
  };
  "GET /v1/charts/albums": {
    params: never;
    query: {
      /** how far back plays are counted */
      window?: PopularWindow;
      /** default 50 */
      limit?: number;
    };
    body: never;
    responses: {
      200: PopularAlbums;
      400: ErrorResponse;
      500: ErrorResponse;
    };
  };
  "GET /v1/charts/saved": {
    params: never;
    query: {
      /** which saved collections are counted, default all */
      type?: SavedType;
      /** default 50 */
      limit?: number;
    };
    body: never;
    responses: {
      200: MostSaved;
      400: ErrorResponse;
      500: ErrorResponse;
    };
  };
  "POST /v1/tracks/:trackId/playback": {
    params: {
      /** youtube video id or sc:<soundcloud id> */
      trackId: string;
    };
    query: never;
    body: never;
    responses: {
      200: PlaybackPlan;
      400: ErrorResponse;
      401: ErrorResponse;
      500: ErrorResponse;
    };
  };
  "GET /v1/catalog/search": {
    params: never;
    query: {
      q: string;
      type?: "all" | "track" | "artist" | "album" | "playlist";
    };
    body: never;
    responses: {
      200: CatalogSearchResponse;
      400: ErrorResponse;
      401: ErrorResponse;
      429: ErrorResponse;
      500: ErrorResponse;
      503: ErrorResponse;
    };
  };
  "GET /v1/catalog/artists/:id": {
    params: {
      id: string;
    };
    query: never;
    body: never;
    responses: {
      200: CatalogArtistDetails;
      400: ErrorResponse;
      401: ErrorResponse;
      404: ErrorResponse;
      429: ErrorResponse;
      500: ErrorResponse;
      503: ErrorResponse;
    };
  };
  "GET /v1/catalog/albums/:id": {
    params: {
      id: string;
    };
    query: never;
    body: never;
    responses: {
      200: CatalogAlbumDetails;
      400: ErrorResponse;
      401: ErrorResponse;
      404: ErrorResponse;
      429: ErrorResponse;
      500: ErrorResponse;
      503: ErrorResponse;
    };
  };
  "GET /v1/catalog/playlists/:id": {
    params: {
      id: string;
    };
    query: never;
    body: never;
    responses: {
      200: CatalogPlaylistDetails;
      400: ErrorResponse;
      401: ErrorResponse;
      404: ErrorResponse;
      429: ErrorResponse;
      500: ErrorResponse;
      503: ErrorResponse;
    };
  };
  "GET /v1/catalog/tracks/:id": {
    params: {
      /** youtube video id or sc:<soundcloud id> */
      id: string;
    };
    query: never;
    body: never;
    responses: {
      200: CatalogTrackDetails;
      400: ErrorResponse;
      401: ErrorResponse;
      404: ErrorResponse;
      429: ErrorResponse;
      500: ErrorResponse;
      503: ErrorResponse;
    };
  };
  "GET /v1/realtime/ws": {
    params: never;
    query: never;
    body: never;
    responses: {
      429: ErrorResponse;
      500: ErrorResponse;
    };
  };
  "GET /v1/me/notifications": {
    params: never;
    query: {
      cursor?: string;
      /** default 30 */
      limit?: number;
    };
    body: never;
    responses: {
      200: NotificationsPage;
      400: ErrorResponse;
      401: ErrorResponse;
      500: ErrorResponse;
    };
  };
  "PATCH /v1/me/notifications": {
    params: never;
    query: never;
    body: {
      read: true;
    };
    responses: {
      204: null;
      400: ErrorResponse;
      401: ErrorResponse;
      500: ErrorResponse;
    };
  };
  "PATCH /v1/me/notifications/:notificationId": {
    params: {
      notificationId: string;
    };
    query: never;
    body: {
      read: true;
    };
    responses: {
      204: null;
      400: ErrorResponse;
      401: ErrorResponse;
      500: ErrorResponse;
    };
  };
  "DELETE /v1/me/notifications/:notificationId": {
    params: {
      notificationId: string;
    };
    query: never;
    body: never;
    responses: {
      204: null;
      400: ErrorResponse;
      401: ErrorResponse;
      500: ErrorResponse;
    };
  };
  "GET /v1/profile-modules": {
    params: never;
    query: never;
    body: never;
    responses: {
      200: ProfileModuleCatalogue;
      500: ErrorResponse;
    };
  };
  "GET /v1/profiles": {
    params: never;
    query: {
      q: string;
      limit?: number;
    };
    body: never;
    responses: {
      200: ProfileSearchResult;
      400: ErrorResponse;
      500: ErrorResponse;
    };
  };
  "GET /v1/profiles/:ref": {
    params: {
      ref: string;
    };
    query: never;
    body: never;
    responses: {
      200: ProfileView;
      400: ErrorResponse;
      404: ErrorResponse;
      500: ErrorResponse;
    };
  };
  "GET /v1/profiles/:ref/friends": {
    params: {
      ref: string;
    };
    query: {
      cursor?: string;
      /** default 30 */
      limit?: number;
    };
    body: never;
    responses: {
      200: ProfileFriendsPage;
      400: ErrorResponse;
      404: ErrorResponse;
      500: ErrorResponse;
    };
  };
  "GET /v1/profiles/:ref/modules/:moduleId": {
    params: {
      ref: string;
      moduleId: string;
    };
    query: never;
    body: never;
    responses: {
      200: ProfileModule;
      400: ErrorResponse;
      404: ErrorResponse;
      500: ErrorResponse;
    };
  };
  "GET /v1/me/profile": {
    params: never;
    query: never;
    body: never;
    responses: {
      200: MyProfile;
      401: ErrorResponse;
      500: ErrorResponse;
    };
  };
  "PATCH /v1/me/profile": {
    params: never;
    query: never;
    body: {
      displayName?: string;
      bio?: string | null;
      nameFont?: NameFont | null;
      telegramHandle?: string | null;
    };
    responses: {
      200: MyProfile;
      400: ErrorResponse;
      401: ErrorResponse;
      404: ErrorResponse;
      500: ErrorResponse;
      503: ErrorResponse;
    };
  };
  "PUT /v1/me/profile/layout": {
    params: never;
    query: never;
    body: {
      revision: number;
      columns: ({
        id?: string;
        type: "top_tracks";
        visibility?: "everyone" | "friends";
        settings?: {
          range?: "week" | "month" | "all";
          limit?: number;
        };
      } | {
        id?: string;
        type: "top_artists";
        visibility?: "everyone" | "friends";
        settings?: {
          range?: "week" | "month" | "all";
          limit?: number;
        };
      } | {
        id?: string;
        type: "recent_tracks";
        visibility?: "everyone" | "friends";
        settings?: {
          limit?: number;
        };
      } | {
        id?: string;
        type: "pinned_playlists";
        visibility?: "everyone" | "friends";
        settings?: {
          playlistIds?: string[];
        };
      } | {
        id?: string;
        type: "saved";
        visibility?: "everyone" | "friends";
        settings?: {
          albumIds?: string[];
        };
      } | {
        id?: string;
        type: "now_playing";
        visibility?: "everyone" | "friends";
        settings?: Record<string, unknown>;
      })[][];
      hidden: ({
        id?: string;
        type: "top_tracks";
        visibility?: "everyone" | "friends";
        settings?: {
          range?: "week" | "month" | "all";
          limit?: number;
        };
      } | {
        id?: string;
        type: "top_artists";
        visibility?: "everyone" | "friends";
        settings?: {
          range?: "week" | "month" | "all";
          limit?: number;
        };
      } | {
        id?: string;
        type: "recent_tracks";
        visibility?: "everyone" | "friends";
        settings?: {
          limit?: number;
        };
      } | {
        id?: string;
        type: "pinned_playlists";
        visibility?: "everyone" | "friends";
        settings?: {
          playlistIds?: string[];
        };
      } | {
        id?: string;
        type: "saved";
        visibility?: "everyone" | "friends";
        settings?: {
          albumIds?: string[];
        };
      } | {
        id?: string;
        type: "now_playing";
        visibility?: "everyone" | "friends";
        settings?: Record<string, unknown>;
      })[][];
    };
    responses: {
      200: MyProfile;
      400: ErrorResponse;
      401: ErrorResponse;
      404: ErrorResponse;
      409: ErrorResponse;
      500: ErrorResponse;
    };
  };
  "PUT /v1/me/profile/activity": {
    params: never;
    query: never;
    body: ActivitySettings;
    responses: {
      200: MyProfile;
      400: ErrorResponse;
      401: ErrorResponse;
      500: ErrorResponse;
    };
  };
  "GET /v1/me/connections": {
    params: never;
    query: never;
    body: never;
    responses: {
      200: Connections;
      401: ErrorResponse;
      500: ErrorResponse;
    };
  };
  "POST /v1/me/connections/:provider": {
    params: {
      provider: Provider;
    };
    query: never;
    body: {
      returnTo?: string;
    };
    responses: {
      200: ConnectionAuthorize;
      400: ErrorResponse;
      401: ErrorResponse;
      500: ErrorResponse;
      503: ErrorResponse;
    };
  };
  "DELETE /v1/me/connections/:provider": {
    params: {
      provider: Provider;
    };
    query: never;
    body: never;
    responses: {
      204: null;
      400: ErrorResponse;
      401: ErrorResponse;
      409: ErrorResponse;
      500: ErrorResponse;
    };
  };
  "GET /v1/connections/:provider/callback": {
    params: {
      provider: Provider;
    };
    query: {
      code?: string;
      state?: string;
      error?: string;
      scope?: string;
      authuser?: string;
      prompt?: string;
      hd?: string;
    };
    body: never;
    responses: {
      200: string;
      302: null;
      400: ErrorResponse;
      500: ErrorResponse;
    };
  };
  "GET /v1/auth/connections/:provider/callback": {
    params: {
      provider: Provider;
    };
    query: {
      code?: string;
      state?: string;
      error?: string;
      scope?: string;
      authuser?: string;
      prompt?: string;
      hd?: string;
    };
    body: never;
    responses: {
      200: string;
      302: null;
      400: ErrorResponse;
      500: ErrorResponse;
    };
  };
  "POST /v1/auth/oauth/:provider": {
    params: {
      provider: Provider;
    };
    query: never;
    body: {
      secretHash: string;
      returnTo?: string;
    };
    responses: {
      200: SignInStart;
      400: ErrorResponse;
      429: ErrorResponse;
      500: ErrorResponse;
      503: ErrorResponse;
    };
  };
  "POST /v1/auth/oauth/attempts/:attemptId": {
    params: {
      attemptId: string;
    };
    query: never;
    body: {
      secret: string;
    };
    responses: {
      200: SignInAttempt;
      400: ErrorResponse;
      401: ErrorResponse;
      403: ErrorResponse;
      500: ErrorResponse;
    };
  };
  "POST /v1/auth/oauth/attempts/:attemptId/connection": {
    params: {
      attemptId: string;
    };
    query: never;
    body: {
      secret: string;
      password?: string;
      takeOver?: boolean;
    };
    responses: {
      200: AuthTokens;
      400: ErrorResponse;
      401: ErrorResponse;
      403: ErrorResponse;
      404: ErrorResponse;
      409: ErrorResponse;
      429: ErrorResponse;
      500: ErrorResponse;
    };
  };
  "POST /v1/auth/oauth/attempts/:attemptId/account": {
    params: {
      attemptId: string;
    };
    query: never;
    body: {
      secret: string;
      email: string;
    };
    responses: {
      200: AuthTokens;
      400: ErrorResponse;
      401: ErrorResponse;
      403: ErrorResponse;
      404: ErrorResponse;
      409: ErrorResponse;
      500: ErrorResponse;
    };
  };
  "GET /v1/me/sessions": {
    params: never;
    query: never;
    body: never;
    responses: {
      200: AccountSessions;
      401: ErrorResponse;
      500: ErrorResponse;
    };
  };
  "DELETE /v1/me/sessions": {
    params: never;
    query: never;
    body: never;
    responses: {
      204: null;
      401: ErrorResponse;
      500: ErrorResponse;
    };
  };
  "DELETE /v1/me/sessions/:sessionId": {
    params: {
      sessionId: string;
    };
    query: never;
    body: never;
    responses: {
      204: null;
      400: ErrorResponse;
      401: ErrorResponse;
      404: ErrorResponse;
      500: ErrorResponse;
    };
  };
  "PUT /v1/me/password": {
    params: never;
    query: never;
    body: {
      currentPassword?: string;
      newPassword: string;
      signOutOtherSessions: boolean;
    };
    responses: {
      204: null;
      400: ErrorResponse;
      401: ErrorResponse;
      429: ErrorResponse;
      500: ErrorResponse;
    };
  };
  "PUT /v1/me/email": {
    params: never;
    query: never;
    body: {
      email: string;
      password: string;
    };
    responses: {
      200: AuthUser;
      400: ErrorResponse;
      401: ErrorResponse;
      409: ErrorResponse;
      429: ErrorResponse;
      500: ErrorResponse;
    };
  };
  "PUT /v1/me/username": {
    params: never;
    query: never;
    body: {
      username: string;
    };
    responses: {
      200: AuthUser;
      400: ErrorResponse;
      401: ErrorResponse;
      409: ErrorResponse;
      500: ErrorResponse;
    };
  };
  "DELETE /v1/me": {
    params: never;
    query: never;
    body: {
      password?: string;
      confirmation?: string;
    };
    responses: {
      204: null;
      400: ErrorResponse;
      401: ErrorResponse;
      429: ErrorResponse;
      500: ErrorResponse;
    };
  };
  "GET /v1/tracks/:trackId/ambient": {
    params: {
      /** youtube video id or sc:<soundcloud id> */
      trackId: string;
    };
    query: never;
    body: never;
    responses: {
      200: string;
      304: null;
      400: ErrorResponse;
      404: ErrorResponse;
      500: ErrorResponse;
    };
  };
  "PUT /v1/admin/ambient": {
    params: never;
    query: never;
    body: {
      trackIds: string[];
      script: string;
    };
    responses: {
      200: SaveAmbientResponse;
      400: ErrorResponse;
      401: ErrorResponse;
      413: ErrorResponse;
      500: ErrorResponse;
      503: ErrorResponse;
    };
  };
  "DELETE /v1/admin/ambient": {
    params: never;
    query: never;
    body: {
      trackIds: string[];
    };
    responses: {
      200: RemoveAmbientResponse;
      400: ErrorResponse;
      401: ErrorResponse;
      500: ErrorResponse;
      503: ErrorResponse;
    };
  };
  "GET /v1/me/mixes": {
    params: never;
    query: never;
    body: never;
    responses: {
      200: DailyMixes;
      401: ErrorResponse;
      500: ErrorResponse;
    };
  };
  "GET /v1/me/radio/:trackId": {
    params: {
      trackId: string;
    };
    query: {
      k?: number;
      exclude?: string;
    };
    body: never;
    responses: {
      200: RadioStation;
      400: ErrorResponse;
      401: ErrorResponse;
      404: ErrorResponse;
      500: ErrorResponse;
    };
  };
  "POST /v1/me/radio/:trackId/fallbacks": {
    params: {
      trackId: string;
    };
    query: never;
    body: RadioFallbackReport;
    responses: {
      204: null;
      400: ErrorResponse;
      401: ErrorResponse;
      500: ErrorResponse;
    };
  };
  "GET /v1/me/wave": {
    params: never;
    query: {
      k?: number;
      exclude?: string;
      style?: string;
      discovery?: WaveDiscovery;
    };
    body: never;
    responses: {
      200: WaveBatch;
      400: ErrorResponse;
      401: ErrorResponse;
      404: ErrorResponse;
      500: ErrorResponse;
    };
  };
  "GET /v1/me/wave/styles": {
    params: never;
    query: never;
    body: never;
    responses: {
      200: WaveStyles;
      401: ErrorResponse;
      404: ErrorResponse;
      500: ErrorResponse;
    };
  };
  "GET /v1/me/hidden": {
    params: never;
    query: never;
    body: never;
    responses: {
      200: HiddenList;
      401: ErrorResponse;
      500: ErrorResponse;
    };
  };
  "POST /v1/me/hidden": {
    params: never;
    query: never;
    body: {
      kind: HiddenKind;
      /** youtube video id or sc:<soundcloud id> */
      trackId: string;
      waveBatchId?: string;
    };
    responses: {
      200: HiddenItem;
      400: ErrorResponse;
      401: ErrorResponse;
      404: ErrorResponse;
      500: ErrorResponse;
    };
  };
  "DELETE /v1/me/hidden/:hiddenId": {
    params: {
      hiddenId: string;
    };
    query: never;
    body: never;
    responses: {
      204: null;
      400: ErrorResponse;
      401: ErrorResponse;
      500: ErrorResponse;
    };
  };
  "GET /v1/edge/challenge": {
    params: never;
    query: never;
    body: never;
    responses: {
      200: EdgeChallengeResponse;
      429: ErrorResponse;
      500: ErrorResponse;
    };
  };
  "GET /v1/edge/key": {
    params: never;
    query: never;
    body: never;
    responses: {
      200: EdgeKeyResponse;
      401: ErrorResponse;
      429: ErrorResponse;
      500: ErrorResponse;
    };
  };
  "GET /v1/tracks/:id/lyrics": {
    params: {
      /** youtube video id or sc:<soundcloud id> */
      id: string;
    };
    query: Record<string, unknown>;
    body: never;
    responses: Record<number, unknown>;
  };
  "GET /v1/me/lyrics/search": {
    params: never;
    query: {
      title?: string;
      artist?: string;
      durationMs?: string;
    };
    body: never;
    responses: {
      200: {
        provider: string;
        cached: boolean;
        candidate: LyricsCandidateSchema;
      };
      400: ErrorResponse;
      401: ErrorResponse;
      404: ErrorResponse;
      429: ErrorResponse;
      500: ErrorResponse;
      502: ErrorResponse;
      503: ErrorResponse;
    };
  };
  "GET /v1/me/lyrics/changes": {
    params: never;
    query: {
      since?: string;
    };
    body: never;
    responses: {
      200: {
        ids: string[];
        now: string;
        reset: boolean;
      };
      400: ErrorResponse;
      401: ErrorResponse;
      429: ErrorResponse;
      500: ErrorResponse;
    };
  };
  "PUT /v1/me/lyrics/reports/:id": {
    params: {
      /** youtube video id or sc:<soundcloud id> */
      id: string;
    };
    query: never;
    body: {
      reasons: LyricsReportReason[];
      note?: string;
      title?: string;
      artist?: string;
      durationMs?: number;
      provider?: string;
      syncLevel?: "plain" | "line_level" | "word_level" | "syllable_level";
      offsetMs?: number;
    };
    responses: {
      204: null;
      400: ErrorResponse;
      401: ErrorResponse;
      429: ErrorResponse;
      500: ErrorResponse;
    };
  };
  "GET /link/assets/:name": {
    params: {
      name: string;
    };
    query: never;
    body: never;
    responses: {
      200: unknown;
      400: string;
      404: string;
      414: string;
      500: string;
    };
  };
  "GET /link": {
    params: never;
    query: never;
    body: never;
    responses: {
      200: string;
      414: string;
      500: string;
    };
  };
  "GET /link/health": {
    params: never;
    query: never;
    body: never;
    responses: {
      200: UpdaterHealth;
      414: string;
      500: string;
    };
  };
  "GET /link/artist": {
    params: never;
    query: {
      id: string;
    };
    body: never;
    responses: {
      200: string;
      400: string;
      404: string;
      414: string;
      500: string;
    };
  };
  "GET /link/album": {
    params: never;
    query: {
      id: string;
    };
    body: never;
    responses: {
      200: string;
      400: string;
      404: string;
      414: string;
      500: string;
    };
  };
  "GET /link/playlist": {
    params: never;
    query: {
      id: string;
    };
    body: never;
    responses: {
      200: string;
      400: string;
      404: string;
      414: string;
      500: string;
    };
  };
  "GET /link/track": {
    params: never;
    query: {
      /** youtube video id or sc:<soundcloud id> */
      id: string;
    };
    body: never;
    responses: {
      200: string;
      400: string;
      404: string;
      414: string;
      500: string;
    };
  };
  "GET /link/profile": {
    params: never;
    query: {
      id: string;
    };
    body: never;
    responses: {
      200: string;
      400: string;
      404: string;
      414: string;
      500: string;
    };
  };
  "GET /updater/health": {
    params: never;
    query: never;
    body: never;
    responses: {
      200: UpdaterHealth;
      500: ErrorResponse;
    };
  };
  "GET /updater/updates/manifest.json": {
    params: never;
    query: never;
    body: never;
    responses: {
      200: BundleManifest;
      404: ErrorResponse;
      500: ErrorResponse;
    };
  };
  "GET /updater/updates/bundles/:file": {
    params: {
      file: string;
    };
    query: never;
    body: never;
    responses: {
      200: string;
      206: string;
      400: ErrorResponse;
      404: ErrorResponse;
      416: ErrorResponse;
      500: ErrorResponse;
    };
  };
  "POST /updater/api/publish": {
    params: never;
    query: never;
    body: never;
    responses: {
      200: ReleaseResponse;
      400: ErrorResponse;
      401: ErrorResponse;
      409: ErrorResponse;
      413: ErrorResponse;
      500: ErrorResponse;
      503: ErrorResponse;
    };
  };
  "GET /updater/api/history": {
    params: never;
    query: never;
    body: never;
    responses: {
      200: HistoryResponse;
      401: ErrorResponse;
      500: ErrorResponse;
      503: ErrorResponse;
    };
  };
  "GET /updater/api/rollout": {
    params: never;
    query: never;
    body: never;
    responses: {
      200: RolloutState;
      401: ErrorResponse;
      500: ErrorResponse;
      503: ErrorResponse;
    };
  };
  "POST /updater/api/rollout": {
    params: never;
    query: never;
    body: {
      percent: number;
    };
    responses: {
      200: RolloutState;
      400: ErrorResponse;
      401: ErrorResponse;
      404: ErrorResponse;
      500: ErrorResponse;
      503: ErrorResponse;
    };
  };
  "POST /updater/api/rollback": {
    params: never;
    query: never;
    body: {
      version?: string;
      clear?: true;
    };
    responses: {
      200: ReleaseResponse;
      400: ErrorResponse;
      401: ErrorResponse;
      404: ErrorResponse;
      409: ErrorResponse;
      500: ErrorResponse;
      503: ErrorResponse;
    };
  };
}

/** `METHOD url` of a route. */
export type ApiRoute = keyof ApiRoutes;
/** Path parameters of a route. */
export type ApiParams<R extends ApiRoute> = ApiRoutes[R]["params"];
/** Query of a route. */
export type ApiQuery<R extends ApiRoute> = ApiRoutes[R]["query"];
/** Body of a route. */
export type ApiBody<R extends ApiRoute> = ApiRoutes[R]["body"];
/** The answer of a route for one status (200 by default). */
export type ApiResponse<
  R extends ApiRoute,
  S extends keyof ApiRoutes[R]["responses"] = 200 & keyof ApiRoutes[R]["responses"],
> = ApiRoutes[R]["responses"][S];
