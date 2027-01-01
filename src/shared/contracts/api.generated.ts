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

export type ActivityDays = {
  timeZone: string;
  /** ISO 8601 time */
  from: string;
  /** ISO 8601 time */
  to: string;
  totalSessions: number;
  days: {
    date: string;
    sessions: number;
    tracks: number;
    playedSeconds: number;
  }[];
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

export type AdminOverview = {
  totalUsers: number;
  totalStreams: number;
  streamsLast24h: number;
  onlineUsersCount: number;
  onlineUsers: {
    userId: string;
    username?: string;
    email?: string;
    displayName?: string;
    avatarUrl?: string;
    platform?: string;
    clientVersion?: string;
    ip?: string;
    /** epoch milliseconds */
    lastSeenAt: number;
  }[];
  redis: {
    connected: boolean;
    latencyMs: number | null;
    memoryUsed: string;
    keys: number;
    presenceUsers: number;
    version: string | null;
  };
  database: {
    connected: boolean;
    latencyMs: number | null;
    sizeBytes: number;
    size: string;
    cacheEntries: number;
    cacheSize: string;
    presenceRows: number;
    activeConnections: number;
    version: string | null;
  };
};

export type AdminSession = {
  ok: true;
  sessionToken: string;
  expiresAt: string;
};

export type ArtistSnapshot = {
  name: string;
  cover?: Cover;
};

export type AudienceAnalytics = {
  timeRange: string;
  /** ISO 8601 time */
  startDate: string;
  /** ISO 8601 time */
  endDate: string;
  summary: {
    totalUsers: number;
    newUsersToday: number;
    newUsersYesterday: number;
    newUsersPeriod: number;
    growthRatePeriod: number;
    activeUsersPeriod: number;
    onlineUsersNow: number;
    peakOnlineAllTime: number;
    peakOnlineAllTimeAt: string | null;
    tracksListenedPeriod: number;
    tracksListenedToday: number;
    totalOnlineMinutesPeriod: number;
    totalOnlineMinutesToday: number;
    avgOnlineMinutesPerActiveUser: number;
    sessionsPeriod: number;
    sessionsToday: number;
    avgTracksPerUser: number;
    completionRatePercent: number;
  };
  charts: {
    userGrowthByDay: {
      date: string;
      label: string;
      newUsers: number;
      cumulativeUsers: number;
    }[];
    onlineTimeByDay: {
      date: string;
      label: string;
      totalOnlineMinutes: number;
      avgMinutesPerUser: number;
      activeUsersCount: number;
    }[];
    tracksPlayedByDay: {
      date: string;
      label: string;
      trackPlays: number;
      completedPlays: number;
      skippedPlays: number;
      uniqueListeners: number;
      totalDurationMs: number;
    }[];
    activityByDay: {
      date: string;
      label: string;
      activeUsers: number;
      sessionsCount: number;
      requestsCount: number;
    }[];
  };
  topActiveUsers: {
    userId: string;
    name: string;
    email: string;
    avatarUrl?: string;
    totalRequests: number;
    /** ISO 8601 time */
    lastActive: string;
    isOnline: boolean;
    /** ISO 8601 time */
    registeredAt: string;
    tracksListenedCount: number;
    playedDurationMs: number;
  }[];
  recentRegistrations: {
    userId: string;
    name: string;
    email: string;
    avatarUrl?: string;
    totalRequests: number;
    /** ISO 8601 time */
    lastActive: string;
    isOnline: boolean;
    /** ISO 8601 time */
    createdAt: string;
    tracksListened: number;
  }[];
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

export type BoardMember = {
  id: string;
  name: string;
  role: string;
  roleLabel: string;
  status: "active" | "suspended" | "revoked";
  today: number;
  week: number;
  month: number;
  total: number;
  lastFixAt: string | null;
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
  queuePosition?: number;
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

export type CountryDistribution = {
  /** ISO 8601 time */
  generatedAt: string;
  totalUsers: number;
  locatedUsers: number;
  unknownUsers: number;
  distinctCountries: number;
  countries: {
    code: string;
    users: number;
    percent: number;
  }[];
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

export type DiscordStart = {
  url: string;
  state: string;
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

export type GateMember = {
  discordId: string;
  allowed: boolean;
  /** gets the next version before everybody */
  next: boolean;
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

export type HourlyPresenceTimeline = {
  timeline: {
    hour: string;
    label: string;
    avgOnline: number;
    peakOnline: number;
    minOnline: number;
    uniqueUsersCount: number;
    activeUsers: {
      id: string;
      displayName: string;
      email: string;
      avatarUrl?: string;
    }[];
  }[];
  maxOnlineOverall: number;
  minOnlineOverall: number;
  currentPeakToday: number;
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

export type Leaderboard = {
  members: BoardMember[];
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

export type LinerPlan = {
  source: "liner" | "r2";
  url: string;
  /** ISO 8601 time */
  expiresAt: string;
  mimeType: string;
  codec: string | null;
  size: number;
};

export type ListeningSessions = {
  sessions: {
    sessionId: string;
    startTimeMs: number;
    endTimeMs: number;
    /** ISO 8601 time */
    startedAt: string;
    /** ISO 8601 time */
    endedAt: string;
    totalTracks: number;
    totalPlayedSeconds: number;
    codec: string;
    bitrate: number;
    status: "ACTIVE" | "PLAYED" | "COMPLETED";
    /** ISO 8601 time */
    timestamp: string;
    tracks: {
      id: string;
      title: string;
      artist: string;
      coverUrl: string | null;
      playedDurationMs: number;
      completionRate: number;
      /** ISO 8601 time */
      timestamp: string;
      completed: boolean;
      skipped: boolean;
      /** ISO 8601 time */
      createdAt: string;
    }[];
  }[];
};

export type LogPage = {
  items: {
    id: string;
    /** ISO 8601 time */
    at: string;
    actorId: string | null;
    actorName: string;
    action: string;
    targetName: string | null;
    detail: string | null;
    outcome: string;
    ip: string | null;
  }[];
  total: number;
};

export type LyricsCandidateSchema = Record<string, unknown>;

export type LyricsDiff = {
  added: number;
  removed: number;
  changed: number;
  shiftMs: number;
  lines: {
    kind: "added" | "removed" | "changed";
    line: number;
    before: {
      text: string;
      startMs: number | null;
      endMs: number | null;
    } | null;
    after: {
      text: string;
      startMs: number | null;
      endMs: number | null;
    } | null;
    aspects: string[];
    words: {
      text: string;
      before: {
        startMs: number;
        endMs: number;
      };
      after: {
        startMs: number;
        endMs: number;
      };
    }[];
  }[];
};

export type LyricsDraft = {
  revision: string;
  timed: boolean;
  lines: {
    ref: number;
    startMs: number | null;
    endMs: number | null;
    text: string;
    words: {
      text: string;
      startMs: number;
      endMs: number;
      space: boolean;
      bg: boolean;
    }[];
  }[];
};

export type LyricsInstrumentalResult = {
  videoId: string;
};

export type LyricsReplaceResult = {
  videoId: string;
  sync: "none" | "plain" | "line" | "word" | "syllable";
};

export type LyricsReportDetail = {
  trackId: string;
  title: string;
  artist: string;
  durationMs: number | null;
  shareUrl: string;
  open: number;
  total: number;
  reports: number;
  reasons: {
    wrong_song: number;
    wrong_words: number;
    out_of_sync: number;
  };
  comments: number;
  firstReportedAt: string | null;
  lastReportedAt: string | null;
  edits: {
    id: string;
    editorName: string;
    source: string;
    label: string;
    offsetMs: number;
    syncLevel: string;
    /** ISO 8601 time */
    createdAt: string;
  }[];
};

export type LyricsReportedTrack = {
  trackId: string;
  title: string;
  artist: string;
  durationMs: number | null;
  shareUrl: string;
  reports: number;
  reasons: {
    wrong_song: number;
    wrong_words: number;
    out_of_sync: number;
  };
  topReason: LyricsReportReason;
  comments: number;
  /** ISO 8601 time */
  firstReportedAt: string;
  /** ISO 8601 time */
  lastReportedAt: string;
  lastEditedAt: string | null;
  lastEditedByName: string | null;
  resolvedAt: string | null;
  resolvedByName: string | null;
};

export type LyricsReportedTracksPage = {
  items: LyricsReportedTrack[];
  total: number;
  counts: {
    open: number;
    fixed: number;
    dismissed: number;
  };
  page: number;
  pageSize: number;
};

export type LyricsReportReason = "wrong_song" | "wrong_words" | "out_of_sync";

export type LyricsResolveResult = {
  resolved: number;
};

export type LyricsSources = {
  videoId: string | null;
  current: {
    provider: string | null;
    instrumental: boolean;
    sync: "none" | "plain" | "line" | "word" | "syllable";
    lines: {
      startMs: number;
      endMs: number;
      text: string;
    }[];
  } | null;
  candidates: {
    id: string;
    source: string;
    label: string;
    title: string | null;
    artist: string | null;
    durationMs: number | null;
    sync: "plain" | "line" | "word" | "syllable";
    lines: {
      startMs: number;
      endMs: number;
      text: string;
    }[];
  }[];
  sources: {
    source: string;
    label: string;
    status: "found" | "none" | "error";
  }[];
};

export type LyricsTrackAudio = {
  status: "ready";
  videoId: string;
  url: string;
  mimeType: string;
  size: number;
  /** ISO 8601 time */
  expiresAt: string;
} | {
  status: "missing";
  videoId: string;
} | {
  status: "unknown_video";
} | {
  status: "off";
};

export type LyricsTrackReport = {
  id: string;
  listener: string | null;
  reasons: LyricsReportReason[];
  note: string | null;
  state: "open" | "fixed" | "dismissed";
  /** ISO 8601 time */
  reportedAt: string;
  resolvedAt: string | null;
  resolvedByName: string | null;
};

export type LyricsTrackReportsPage = {
  items: LyricsTrackReport[];
  total: number;
  page: number;
  pageSize: number;
};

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

export type MemberAccessResponse = {
  moderatorId: string;
  name: string;
  role: string;
  roleName: string;
  status: "active" | "suspended" | "revoked";
  discord: {
    id: string;
    username: string | null;
    avatarUrl: string | null;
    lostAt: string | null;
  } | null;
  lastSeenAt: string | null;
  createdAt: string;
  rolePermissions: string[];
  overrides: {
    permission: string;
    effect: "allow" | "deny";
    grantedByName: string;
    createdAt: string;
  }[];
  effective: string[];
  discordManaged: boolean;
};

export type MemberProfile = {
  member: {
    id: string;
    name: string;
    role: string;
    roleLabel: string;
    status: "active" | "suspended" | "revoked";
    discord: {
      id: string;
      username: string | null;
      avatarUrl: string | null;
      lostAt: string | null;
    } | null;
    lastSeenAt: string | null;
    /** ISO 8601 time */
    createdAt: string;
  };
  stats: MemberStats;
  ranks: {
    week: {
      position: number;
      of: number;
    };
    total: {
      position: number;
      of: number;
    };
  } | null;
  milestones: number[];
};

export type MemberStats = {
  today: number;
  week: number;
  month: number;
  total: number;
  reportsClosed: number;
  streak: number;
  bestDay: {
    day: string;
    fixed: number;
  } | null;
  firstFixAt: string | null;
  lastFixAt: string | null;
  daily: {
    day: string;
    fixed: number;
  }[];
  recent: {
    /** ISO 8601 time */
    at: string;
    title: string;
    kind: "lyrics" | "instrumental";
  }[];
};

export type ModeratorMe = {
  id: string;
  name: string;
  role: string;
  roleLabel: string;
  permissions: string[];
};

export type ModeratorSession = {
  id: string;
  name: string;
  role: string;
  roleLabel: string;
  permissions: string[];
  sessionToken: string;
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

export type PeakDetails = {
  count: number;
  at: string | null;
  source: "rollups" | "live";
  storedCount: number;
  firstRecordedAt: string | null;
  hoursRecorded: number;
  error?: string;
};

export type PermissionCatalogList = {
  items: {
    code: string;
    label: string;
    description: string;
    group: string;
  }[];
};

export type PlaybackContext = {
  type: string;
  id?: string;
};

export type PlaybackMissReport = {
  /** ISO 8601 time */
  checkedAt: string;
  range: "1h" | "6h" | "24h" | "7d" | "30d";
  bucketSeconds: number;
  windowSeconds: number;
  totals: {
    plays: number;
    hits: number;
    misses: number;
    missShare: number;
    missedTracks: number;
    hitBytes: number;
    avgTrackBytes: number;
    estMissedBytes: number;
  };
  rates: {
    missesPerMinute: number;
    missedTracksPerHour: number;
    estMissedBytesPerSecond: number;
  };
  current: {
    windowMinutes: number;
    missesPerMinute: number;
    estMissedBytesPerSecond: number;
  };
  peak: {
    windowHours: number;
    at: string | null;
    missesPerMinute: number;
    estMissedBytesPerSecond: number;
  };
  series: {
    /** ISO 8601 time */
    at: string;
    hits: number;
    misses: number;
    missedTracks?: number;
  }[];
};

export type PlaybackPlan = LinerPlan | ClientPlan;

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

export type PresenceOnline = {
  count: number;
  users: {
    userId: string;
    username?: string;
    email?: string;
    displayName?: string;
    avatarUrl?: string;
    platform?: string;
    clientVersion?: string;
    ip?: string;
    /** epoch milliseconds */
    lastSeenAt: number;
  }[];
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
  phone: string[] | null;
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
      track: {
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
        unavailable?: boolean;
      };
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
      track: {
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
        unavailable?: boolean;
      };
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
      unavailable?: boolean;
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
  phone: string[];
};

export type Provider = "discord" | "google";

export type PublicPlaylistSearchItem = {
  playlist: Playlist;
  owner: PlaylistOwner;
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

export type RegionPresenceSnapshot = {
  generatedAt: string;
  onlineTotal: number;
  onlineUnknown: number;
  europe: {
    registered: number;
    online: number;
    offline: number;
  };
  russia: {
    registered: number;
    online: number;
    offline: number;
  };
  regions: {
    registered: number;
    online: number;
    offline: number;
    id: string;
    label: string;
    onlinePercent: number;
  }[];
};

export type Removal = {
  id: string;
  trackId: string;
  title: string | null;
  artist: string | null;
  scope: "audio" | "track";
  reason: string;
  status: "pending" | "approved" | "rejected" | "cancelled" | "restored";
  requestedById: string | null;
  requestedByName: string;
  createdAt: string;
  decidedByName: string | null;
  decidedAt: string | null;
  decisionNote: string | null;
};

export type RemovalsPage = {
  items: Removal[];
  total: number;
};

export type Role = {
  key: string;
  name: string;
  rank: number;
  isSystem: boolean;
  permissions: string[];
  members: number;
};

export type RoleDeleted = {
  success: true;
  key: string;
};

export type RoleList = {
  items: Role[];
  discordManaged: boolean;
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
  client: "desktop" | "mobile" | "browser" | null;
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

export type ShareNowPlaying = {
  visible: boolean;
  online: boolean;
  nowPlaying: null | {
    track: {
      id: string;
      title: string;
      artists: string;
      cover?: string;
      durationMs: number | null;
    };
    positionMs: number;
    playing: boolean;
  };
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

export type StaffChallenge = {
  mode: "off";
} | {
  mode: "optional" | "required";
  algorithm: "argon2id-v1";
  token: string;
  salt: string;
  difficulty: number;
  memoryKiB: number;
  iterations: number;
  parallelism: 1;
  hashLength: 32;
  expiresAt: string;
};

export type StoredTrack = {
  trackId: string;
  title: string | null;
  artist: string | null;
  hot: boolean;
  archive: boolean;
  size: number | null;
  contentType: string | null;
  lastUsedAt: string | null;
  removed: boolean;
  hidden: boolean;
  removal: Removal | null;
};

export type TableDone = {
  success: true;
};

export type TableLayout = {
  columnOrder: string[];
  columnVisibility: {
    [key: string]: boolean;
  };
  pageSize?: number;
};

export type TableQueryResult = {
  columns: {
    id: string;
    label: string;
    type: string;
    sortable?: boolean;
    defaultVisible?: boolean;
    width?: number;
    options?: string[];
    mobile?: "primary" | "meta" | "secondary" | "hidden";
    serverFilter?: boolean;
  }[];
  savedConfig: TableLayout;
  items: {
    [key: string]: unknown;
  }[];
  total: number;
  page: number;
  pageSize: number;
};

export type TeamList = {
  items: TeamMember[];
};

export type TeamMember = {
  id: string;
  name: string;
  role: string;
  roleLabel: string;
  status: "active" | "suspended" | "revoked";
  discord: {
    id: string;
    username: string | null;
    avatarUrl: string | null;
    lostAt: string | null;
  } | null;
  lastSeenAt: string | null;
  /** ISO 8601 time */
  createdAt: string;
  suspendedAt: string | null;
  suspendedByName: string | null;
  suspendedReason: string | null;
  isSelf: boolean;
  canSuspend: boolean;
  canUnsuspend: boolean;
  fixed: number;
};

export type TeamStats = {
  members: TeamStatsMember[];
};

export type TeamStatsMember = {
  id: string;
  name: string;
  role: string;
  roleLabel: string;
  status: "active" | "suspended" | "revoked";
  today: number;
  week: number;
  month: number;
  total: number;
  lastFixAt: string | null;
  discord: {
    id: string;
    username: string | null;
    avatarUrl: string | null;
    lostAt: string | null;
  } | null;
  lastSeenAt: string | null;
  /** ISO 8601 time */
  createdAt: string;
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

export type TrackListen = {
  url: string | null;
  mimeType: string | null;
};

export type TurnstileConfig = {
  mode: "off" | "optional" | "required";
  siteKey?: string;
};

export type UploadContentType = "image/png" | "image/jpeg" | "image/webp";

export type UserAccount = {
  email: string;
  password: {
    set: boolean;
    changedAt: string | null;
  };
  google: {
    email: string;
    name: string | null;
    /** ISO 8601 time */
    connectedAt: string;
  } | null;
  devices: {
    os: "windows" | "macos" | "linux" | "ios" | "android" | null;
    client: "desktop" | "mobile" | "browser" | null;
    appVersion: string | null;
    browser: string | null;
    signedInAt: string | null;
    /** ISO 8601 time */
    lastActiveAt: string;
  }[];
};

export type UserDiscord = {
  account: {
    id: string;
    username: string;
    displayName: string | null;
    avatarUrl: string | null;
    /** ISO 8601 time */
    connectedAt: string;
  } | null;
  server: {
    status: "member" | "not_member" | "unavailable" | "not_configured";
    nickname: string | null;
    roles: {
      id: string;
      name: string;
      color: string | null;
    }[];
  } | null;
  /** ISO 8601 time */
  checkedAt: string;
};

export type UsernameAvailability = {
  username: string;
  valid: boolean;
  available: boolean;
};

export type UserPresenceTimeline = {
  date: string;
  totalOnlineSeconds: number;
  sessionsCount: number;
  spans: {
    id: string;
    startedAt: string;
    endedAt: string | null;
    durationSeconds: number;
    platform: string;
    isCurrent: boolean;
    tracks: {
      id: string;
      title: string;
      artist: string;
      coverUrl?: string | null;
      playedDurationMs: number;
      completionRate: number;
      timestamp: string;
    }[];
  }[];
};

export type WaveApplied = {
  source: "taste" | "style" | "artists";
  discovery: WaveDiscovery;
  style: string | null;
  artists: {
    id: string;
    found: boolean;
    tracks: number;
  }[];
  language: {
    requested: string | null;
    used: string | null;
  };
  fallbacks: ("artists_unsupported" | "artists_unknown" | "picked_exhausted" | "language_unavailable" | "language_post_filtered" | "language_padded" | "short_batch")[];
};

export type WaveBatch = {
  batchId: string;
  items: Track[];
  applied?: WaveApplied;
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
 * under /link (platform/http/hosts.ts rewrites the path).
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
  "GET /v1/admin/overview": {
    params: never;
    query: {
      users?: boolean;
    };
    body: never;
    responses: {
      200: AdminOverview;
      400: ErrorResponse;
      401: ErrorResponse;
      403: ErrorResponse;
      429: ErrorResponse;
      500: ErrorResponse;
    };
  };
  "GET /v1/admin/presence/online": {
    params: never;
    query: never;
    body: never;
    responses: {
      200: PresenceOnline;
      401: ErrorResponse;
      403: ErrorResponse;
      429: ErrorResponse;
      500: ErrorResponse;
    };
  };
  "GET /v1/admin/presence/peak": {
    params: never;
    query: never;
    body: never;
    responses: {
      200: PeakDetails;
      401: ErrorResponse;
      403: ErrorResponse;
      429: ErrorResponse;
      500: ErrorResponse;
    };
  };
  "GET /v1/admin/presence/regions": {
    params: never;
    query: never;
    body: never;
    responses: {
      200: RegionPresenceSnapshot;
      401: ErrorResponse;
      403: ErrorResponse;
      429: ErrorResponse;
      500: ErrorResponse;
    };
  };
  "GET /v1/admin/presence/hourly-timeline": {
    params: never;
    query: {
      /** 12h, 24h, today, 48h, 7d or 30d */
      range?: string;
      groupBy?: "hour" | "day";
    };
    body: never;
    responses: {
      200: HourlyPresenceTimeline;
      400: ErrorResponse;
      401: ErrorResponse;
      403: ErrorResponse;
      429: ErrorResponse;
      500: ErrorResponse;
    };
  };
  "GET /v1/admin/users/:userId/presence-timeline": {
    params: {
      /** user id, username or email */
      userId: string;
    };
    query: {
      /** YYYY-MM-DD */
      date?: string;
      /** IANA time zone of the day */
      tz?: string;
    };
    body: never;
    responses: {
      200: UserPresenceTimeline;
      400: ErrorResponse;
      401: ErrorResponse;
      403: ErrorResponse;
      429: ErrorResponse;
      500: ErrorResponse;
    };
  };
  "GET /v1/admin/analytics/audience": {
    params: never;
    query: {
      range?: "today" | "24h" | "7d" | "30d" | "90d" | "all";
    };
    body: never;
    responses: {
      200: AudienceAnalytics;
      400: ErrorResponse;
      401: ErrorResponse;
      403: ErrorResponse;
      429: ErrorResponse;
      500: ErrorResponse;
    };
  };
  "GET /v1/admin/analytics/countries": {
    params: never;
    query: {
      limit?: number;
      refresh?: "1" | "true";
    };
    body: never;
    responses: {
      200: CountryDistribution;
      400: ErrorResponse;
      401: ErrorResponse;
      403: ErrorResponse;
      429: ErrorResponse;
      500: ErrorResponse;
    };
  };
  "GET /v1/admin/users/:userId/listening-sessions": {
    params: {
      /** an account id, a username or an email */
      userId: string;
    };
    query: {
      date?: string;
      tz?: string;
    };
    body: never;
    responses: {
      200: ListeningSessions;
      400: ErrorResponse;
      401: ErrorResponse;
      403: ErrorResponse;
      429: ErrorResponse;
      500: ErrorResponse;
    };
  };
  "GET /v1/admin/users/:userId/activity-days": {
    params: {
      /** an account id, a username or an email */
      userId: string;
    };
    query: {
      days?: number;
      tz?: string;
    };
    body: never;
    responses: {
      200: ActivityDays;
      400: ErrorResponse;
      401: ErrorResponse;
      403: ErrorResponse;
      429: ErrorResponse;
      500: ErrorResponse;
    };
  };
  "GET /v1/admin/users/:userId/account": {
    params: {
      /** an account id, a username or an email */
      userId: string;
    };
    query: never;
    body: never;
    responses: {
      200: UserAccount;
      400: ErrorResponse;
      401: ErrorResponse;
      403: ErrorResponse;
      404: ErrorResponse;
      429: ErrorResponse;
      500: ErrorResponse;
    };
  };
  "GET /v1/admin/users/:userId/discord": {
    params: {
      /** an account id, a username or an email */
      userId: string;
    };
    query: never;
    body: never;
    responses: {
      200: UserDiscord;
      400: ErrorResponse;
      401: ErrorResponse;
      403: ErrorResponse;
      404: ErrorResponse;
      429: ErrorResponse;
      500: ErrorResponse;
    };
  };
  "GET /v1/admin/playback/misses": {
    params: never;
    query: {
      range?: "1h" | "6h" | "24h" | "7d" | "30d";
    };
    body: never;
    responses: {
      200: PlaybackMissReport;
      400: ErrorResponse;
      401: ErrorResponse;
      403: ErrorResponse;
      429: ErrorResponse;
      500: ErrorResponse;
    };
  };
  "POST /v1/admin/tables/query": {
    params: never;
    query: never;
    body: {
      table: string;
      page?: number;
      pageSize?: number;
      search?: string;
      sorting?: {
        id: string;
        desc: boolean;
      }[];
      filters?: {
        [key: string]: unknown;
      };
    };
    responses: {
      200: TableQueryResult;
      400: ErrorResponse;
      401: ErrorResponse;
      403: ErrorResponse;
      404: ErrorResponse;
      429: ErrorResponse;
      500: ErrorResponse;
    };
  };
  "PATCH /v1/admin/tables/config/:tableId": {
    params: {
      tableId: string;
    };
    query: never;
    body: TableLayout;
    responses: {
      200: TableDone;
      400: ErrorResponse;
      401: ErrorResponse;
      403: ErrorResponse;
      429: ErrorResponse;
      500: ErrorResponse;
    };
  };
  "DELETE /v1/admin/tables/config/:tableId": {
    params: {
      tableId: string;
    };
    query: never;
    body: never;
    responses: {
      200: TableDone;
      400: ErrorResponse;
      401: ErrorResponse;
      403: ErrorResponse;
      429: ErrorResponse;
      500: ErrorResponse;
    };
  };
  "GET /v1/admin/staff/permissions": {
    params: never;
    query: never;
    body: never;
    responses: {
      200: PermissionCatalogList;
      401: ErrorResponse;
      403: ErrorResponse;
      429: ErrorResponse;
      500: ErrorResponse;
    };
  };
  "GET /v1/admin/staff/roles": {
    params: never;
    query: never;
    body: never;
    responses: {
      200: RoleList;
      401: ErrorResponse;
      403: ErrorResponse;
      429: ErrorResponse;
      500: ErrorResponse;
    };
  };
  "POST /v1/admin/staff/roles": {
    params: never;
    query: never;
    body: {
      key: string;
      name: string;
      rank: number;
      permissions?: string[];
    };
    responses: {
      201: {
        role: Role;
      };
      400: ErrorResponse;
      401: ErrorResponse;
      403: ErrorResponse;
      409: ErrorResponse;
      429: ErrorResponse;
      500: ErrorResponse;
    };
  };
  "PATCH /v1/admin/staff/roles/:key": {
    params: {
      key: string;
    };
    query: never;
    body: {
      name?: string;
      rank?: number;
      permissions?: string[];
    };
    responses: {
      200: {
        role: Role;
      };
      400: ErrorResponse;
      401: ErrorResponse;
      403: ErrorResponse;
      404: ErrorResponse;
      409: ErrorResponse;
      429: ErrorResponse;
      500: ErrorResponse;
    };
  };
  "DELETE /v1/admin/staff/roles/:key": {
    params: {
      key: string;
    };
    query: never;
    body: never;
    responses: {
      200: RoleDeleted;
      400: ErrorResponse;
      401: ErrorResponse;
      403: ErrorResponse;
      404: ErrorResponse;
      409: ErrorResponse;
      429: ErrorResponse;
      500: ErrorResponse;
    };
  };
  "GET /v1/admin/moderators/:moderatorId/access": {
    params: {
      moderatorId: string;
    };
    query: never;
    body: never;
    responses: {
      200: MemberAccessResponse;
      400: ErrorResponse;
      401: ErrorResponse;
      403: ErrorResponse;
      404: ErrorResponse;
      429: ErrorResponse;
      500: ErrorResponse;
    };
  };
  "PUT /v1/admin/moderators/:moderatorId/access": {
    params: {
      moderatorId: string;
    };
    query: never;
    body: {
      overrides: {
        permission: string;
        effect: string;
      }[];
    };
    responses: {
      200: MemberAccessResponse;
      400: ErrorResponse;
      401: ErrorResponse;
      403: ErrorResponse;
      404: ErrorResponse;
      429: ErrorResponse;
      500: ErrorResponse;
    };
  };
  "GET /v1/moderator/staff/permissions": {
    params: never;
    query: never;
    body: never;
    responses: {
      200: PermissionCatalogList;
      401: ErrorResponse;
      403: ErrorResponse;
      429: ErrorResponse;
      500: ErrorResponse;
    };
  };
  "GET /v1/moderator/staff/roles": {
    params: never;
    query: never;
    body: never;
    responses: {
      200: RoleList;
      401: ErrorResponse;
      403: ErrorResponse;
      429: ErrorResponse;
      500: ErrorResponse;
    };
  };
  "GET /v1/moderator/team/:moderatorId/access": {
    params: {
      moderatorId: string;
    };
    query: never;
    body: never;
    responses: {
      200: MemberAccessResponse;
      400: ErrorResponse;
      401: ErrorResponse;
      403: ErrorResponse;
      404: ErrorResponse;
      429: ErrorResponse;
      500: ErrorResponse;
    };
  };
  "PUT /v1/moderator/team/:moderatorId/access": {
    params: {
      moderatorId: string;
    };
    query: never;
    body: {
      overrides: {
        permission: string;
        effect: string;
      }[];
    };
    responses: {
      200: MemberAccessResponse;
      400: ErrorResponse;
      401: ErrorResponse;
      403: ErrorResponse;
      404: ErrorResponse;
      429: ErrorResponse;
      500: ErrorResponse;
    };
  };
  "POST /v1/moderator/accounts/email": {
    params: never;
    query: never;
    body: {
      query: string;
    };
    responses: {
      200: {
        id: string;
        username: string | null;
        displayName: string | null;
        email: string;
        createdAt: string;
      };
      400: ErrorResponse;
      401: ErrorResponse;
      403: ErrorResponse;
      404: ErrorResponse;
      429: ErrorResponse;
      500: ErrorResponse;
    };
  };
  "GET /v1/admin/tracks/:trackId/storage": {
    params: {
      trackId: string;
    };
    query: never;
    body: never;
    responses: {
      200: StoredTrack;
      400: ErrorResponse;
      401: ErrorResponse;
      403: ErrorResponse;
      404: ErrorResponse;
      429: ErrorResponse;
      500: ErrorResponse;
      502: ErrorResponse;
      503: ErrorResponse;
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
  "GET /v1/admin/removals": {
    params: never;
    query: {
      status?: "pending" | "approved" | "rejected" | "cancelled" | "restored";
      limit?: number;
      offset?: number;
    };
    body: never;
    responses: {
      200: RemovalsPage;
      400: ErrorResponse;
      401: ErrorResponse;
      403: ErrorResponse;
      429: ErrorResponse;
      500: ErrorResponse;
    };
  };
  "POST /v1/admin/removals": {
    params: never;
    query: never;
    body: {
      trackId: string;
      scope: "audio" | "track";
      reason: string;
    };
    responses: {
      201: {
        removal: Removal;
      };
      400: ErrorResponse;
      401: ErrorResponse;
      403: ErrorResponse;
      409: ErrorResponse;
      429: ErrorResponse;
      500: ErrorResponse;
    };
  };
  "GET /v1/moderator/tracks/:trackId/storage": {
    params: {
      trackId: string;
    };
    query: never;
    body: never;
    responses: {
      200: StoredTrack;
      400: ErrorResponse;
      401: ErrorResponse;
      403: ErrorResponse;
      404: ErrorResponse;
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
  "GET /v1/moderator/removals": {
    params: never;
    query: {
      status?: "pending" | "approved" | "rejected" | "cancelled" | "restored";
      limit?: number;
      offset?: number;
    };
    body: never;
    responses: {
      200: RemovalsPage;
      400: ErrorResponse;
      401: ErrorResponse;
      403: ErrorResponse;
      429: ErrorResponse;
      500: ErrorResponse;
    };
  };
  "POST /v1/moderator/removals": {
    params: never;
    query: never;
    body: {
      trackId: string;
      scope: "audio" | "track";
      reason: string;
    };
    responses: {
      201: {
        removal: Removal;
      };
      400: ErrorResponse;
      401: ErrorResponse;
      403: ErrorResponse;
      409: ErrorResponse;
      429: ErrorResponse;
      500: ErrorResponse;
    };
  };
  "DELETE /v1/moderator/removals/:removalId": {
    params: {
      removalId: string;
    };
    query: never;
    body: never;
    responses: {
      200: {
        removal: Removal;
      };
      400: ErrorResponse;
      401: ErrorResponse;
      403: ErrorResponse;
      404: ErrorResponse;
      409: ErrorResponse;
      429: ErrorResponse;
      500: ErrorResponse;
      502: ErrorResponse;
      503: ErrorResponse;
    };
  };
  "PUT /v1/admin/removals/:removalId/decision": {
    params: {
      removalId: string;
    };
    query: never;
    body: {
      status: "approved" | "rejected" | "restored";
      note?: string;
    };
    responses: {
      200: {
        removal: Removal;
      };
      400: ErrorResponse;
      401: ErrorResponse;
      403: ErrorResponse;
      404: ErrorResponse;
      409: ErrorResponse;
      429: ErrorResponse;
      500: ErrorResponse;
      502: ErrorResponse;
      503: ErrorResponse;
    };
  };
  "GET /v1/admin/moderators": {
    params: never;
    query: never;
    body: never;
    responses: {
      200: TeamList;
      401: ErrorResponse;
      403: ErrorResponse;
      429: ErrorResponse;
      500: ErrorResponse;
    };
  };
  "POST /v1/admin/moderators/:moderatorId/suspend": {
    params: {
      moderatorId: string;
    };
    query: never;
    body: {
      reason?: string;
    };
    responses: {
      200: {
        moderator: TeamMember;
      };
      400: ErrorResponse;
      401: ErrorResponse;
      403: ErrorResponse;
      404: ErrorResponse;
      409: ErrorResponse;
      429: ErrorResponse;
      500: ErrorResponse;
    };
  };
  "DELETE /v1/admin/moderators/:moderatorId/suspend": {
    params: {
      moderatorId: string;
    };
    query: never;
    body: never;
    responses: {
      200: {
        moderator: TeamMember;
      };
      400: ErrorResponse;
      401: ErrorResponse;
      403: ErrorResponse;
      404: ErrorResponse;
      409: ErrorResponse;
      429: ErrorResponse;
      500: ErrorResponse;
    };
  };
  "GET /v1/admin/staff/log": {
    params: never;
    query: {
      search?: string;
      action?: string;
      outcome?: string;
      moderatorId?: string;
      limit?: number;
      offset?: number;
    };
    body: never;
    responses: {
      200: LogPage;
      400: ErrorResponse;
      401: ErrorResponse;
      403: ErrorResponse;
      429: ErrorResponse;
      500: ErrorResponse;
    };
  };
  "GET /v1/admin/moderators/stats": {
    params: never;
    query: {
      tz?: string;
    };
    body: never;
    responses: {
      200: TeamStats;
      400: ErrorResponse;
      401: ErrorResponse;
      403: ErrorResponse;
      429: ErrorResponse;
      500: ErrorResponse;
    };
  };
  "GET /v1/admin/moderators/:moderatorId/stats": {
    params: {
      moderatorId: string;
    };
    query: {
      tz?: string;
    };
    body: never;
    responses: {
      200: MemberProfile;
      400: ErrorResponse;
      401: ErrorResponse;
      403: ErrorResponse;
      404: ErrorResponse;
      429: ErrorResponse;
      500: ErrorResponse;
    };
  };
  "GET /v1/moderator/me": {
    params: never;
    query: never;
    body: never;
    responses: {
      200: ModeratorMe;
      401: ErrorResponse;
      403: ErrorResponse;
      429: ErrorResponse;
      500: ErrorResponse;
    };
  };
  "GET /v1/moderator/team": {
    params: never;
    query: never;
    body: never;
    responses: {
      200: TeamList;
      401: ErrorResponse;
      403: ErrorResponse;
      429: ErrorResponse;
      500: ErrorResponse;
    };
  };
  "POST /v1/moderator/team/:moderatorId/suspend": {
    params: {
      moderatorId: string;
    };
    query: never;
    body: {
      reason: string;
    };
    responses: {
      200: {
        moderator: TeamMember;
      };
      400: ErrorResponse;
      401: ErrorResponse;
      403: ErrorResponse;
      404: ErrorResponse;
      409: ErrorResponse;
      429: ErrorResponse;
      500: ErrorResponse;
    };
  };
  "POST /v1/moderator/team/:moderatorId/unsuspend": {
    params: {
      moderatorId: string;
    };
    query: never;
    body: never;
    responses: {
      200: {
        moderator: TeamMember;
      };
      400: ErrorResponse;
      401: ErrorResponse;
      403: ErrorResponse;
      404: ErrorResponse;
      409: ErrorResponse;
      429: ErrorResponse;
      500: ErrorResponse;
    };
  };
  "GET /v1/moderator/team/log": {
    params: never;
    query: {
      search?: string;
      action?: string;
      outcome?: string;
      moderatorId?: string;
      limit?: number;
      offset?: number;
    };
    body: never;
    responses: {
      200: LogPage;
      400: ErrorResponse;
      401: ErrorResponse;
      403: ErrorResponse;
      429: ErrorResponse;
      500: ErrorResponse;
    };
  };
  "GET /v1/moderator/team/stats": {
    params: never;
    query: {
      tz?: string;
    };
    body: never;
    responses: {
      200: TeamStats;
      400: ErrorResponse;
      401: ErrorResponse;
      403: ErrorResponse;
      429: ErrorResponse;
      500: ErrorResponse;
    };
  };
  "GET /v1/moderator/team/:moderatorId/stats": {
    params: {
      moderatorId: string;
    };
    query: {
      tz?: string;
    };
    body: never;
    responses: {
      200: MemberProfile;
      400: ErrorResponse;
      401: ErrorResponse;
      403: ErrorResponse;
      404: ErrorResponse;
      429: ErrorResponse;
      500: ErrorResponse;
    };
  };
  "GET /v1/moderator/me/stats": {
    params: never;
    query: {
      tz?: string;
    };
    body: never;
    responses: {
      200: MemberProfile;
      400: ErrorResponse;
      401: ErrorResponse;
      403: ErrorResponse;
      404: ErrorResponse;
      429: ErrorResponse;
      500: ErrorResponse;
    };
  };
  "GET /v1/moderator/leaderboard": {
    params: never;
    query: {
      tz?: string;
    };
    body: never;
    responses: {
      200: Leaderboard;
      400: ErrorResponse;
      401: ErrorResponse;
      403: ErrorResponse;
      429: ErrorResponse;
      500: ErrorResponse;
    };
  };
  "GET /v1/staff/turnstile": {
    params: never;
    query: never;
    body: never;
    responses: {
      200: TurnstileConfig;
      500: ErrorResponse;
    };
  };
  "GET /v1/staff/verify": {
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
  "POST /v1/staff/challenge": {
    params: never;
    query: never;
    body: {
      purpose: "admin-login" | "moderator-login";
    };
    responses: {
      200: StaffChallenge;
      400: ErrorResponse;
      429: ErrorResponse;
      500: ErrorResponse;
    };
  };
  "POST /v1/admin/login": {
    params: never;
    query: never;
    body: {
      turnstile?: string;
      pow?: {
        token: string;
        nonce: string;
      };
    };
    responses: {
      200: AdminSession;
      400: ErrorResponse;
      401: ErrorResponse;
      403: ErrorResponse;
      429: ErrorResponse;
      500: ErrorResponse;
      503: ErrorResponse;
    };
  };
  "POST /v1/moderator/discord/start": {
    params: never;
    query: never;
    body: {
      turnstile?: string;
      pow?: {
        token: string;
        nonce: string;
      };
    };
    responses: {
      200: DiscordStart;
      400: ErrorResponse;
      403: ErrorResponse;
      429: ErrorResponse;
      500: ErrorResponse;
      503: ErrorResponse;
    };
  };
  "GET /v1/moderator/discord/callback": {
    params: never;
    query: {
      code?: string;
      state?: string;
      error?: string;
    };
    body: never;
    responses: {
      302: null;
      400: ErrorResponse;
      500: ErrorResponse;
      503: ErrorResponse;
    };
  };
  "POST /v1/moderator/discord/session": {
    params: never;
    query: never;
    body: {
      code: string;
      state: string;
    };
    responses: {
      200: ModeratorSession;
      400: ErrorResponse;
      401: ErrorResponse;
      403: ErrorResponse;
      429: ErrorResponse;
      500: ErrorResponse;
      503: ErrorResponse;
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
      title?: string;
      subtitle?: string;
      artworkUrl?: string;
    };
    responses: {
      204: null;
      400: ErrorResponse;
      401: ErrorResponse;
      403: ErrorResponse;
      404: ErrorResponse;
      409: ErrorResponse;
      500: ErrorResponse;
      503: ErrorResponse;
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
      ongoing?: boolean;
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
      401: ErrorResponse;
      500: ErrorResponse;
      503: ErrorResponse;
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
      401: ErrorResponse;
      500: ErrorResponse;
      503: ErrorResponse;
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
      401: ErrorResponse;
      500: ErrorResponse;
      503: ErrorResponse;
    };
  };
  "POST /v1/tracks/:trackId/playback": {
    params: {
      /** youtube video id or sc:<soundcloud id> */
      trackId: string;
    };
    query: {
      purpose?: "download";
    };
    body: never;
    responses: {
      200: PlaybackPlan;
      400: ErrorResponse;
      401: ErrorResponse;
      500: ErrorResponse;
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
    query: {
      range?: "week" | "month" | "all";
    };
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
      phone?: string[];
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
  "GET /v1/mobile/gate": {
    params: never;
    query: never;
    body: never;
    responses: {
      302: null;
      429: ErrorResponse;
      500: ErrorResponse;
      503: ErrorResponse;
    };
  };
  "POST /internal/mobile-gate/keys": {
    params: never;
    query: never;
    body: {
      key: string;
    };
    responses: {
      200: GateMember;
      400: ErrorResponse;
      401: ErrorResponse;
      404: ErrorResponse;
      500: ErrorResponse;
      503: ErrorResponse;
    };
  };
  "GET /internal/mobile-gate/members/:discordId": {
    params: {
      discordId: string;
    };
    query: never;
    body: never;
    responses: {
      200: GateMember;
      400: ErrorResponse;
      401: ErrorResponse;
      500: ErrorResponse;
      503: ErrorResponse;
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
      artists?: string;
      language?: string;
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
  "GET /v1/admin/lyrics/reports": {
    params: never;
    query: {
      status?: "open" | "fixed" | "dismissed";
      search?: string;
      sort?: string;
      desc?: boolean;
      rules?: string;
      mode?: "and" | "or";
      page?: number;
      pageSize?: number;
    };
    body: never;
    responses: {
      200: LyricsReportedTracksPage;
      400: ErrorResponse;
      401: ErrorResponse;
      403: ErrorResponse;
      404: ErrorResponse;
      429: ErrorResponse;
      500: ErrorResponse;
      502: ErrorResponse;
      503: ErrorResponse;
    };
  };
  "GET /v1/admin/lyrics/reports/:trackId": {
    params: {
      /** youtube video id or sc:<soundcloud id> */
      trackId: string;
    };
    query: never;
    body: never;
    responses: {
      200: LyricsReportDetail;
      400: ErrorResponse;
      401: ErrorResponse;
      403: ErrorResponse;
      404: ErrorResponse;
      429: ErrorResponse;
      500: ErrorResponse;
      502: ErrorResponse;
      503: ErrorResponse;
    };
  };
  "GET /v1/admin/lyrics/reports/:trackId/reports": {
    params: {
      /** youtube video id or sc:<soundcloud id> */
      trackId: string;
    };
    query: {
      search?: string;
      sort?: string;
      desc?: boolean;
      rules?: string;
      mode?: "and" | "or";
      page?: number;
      pageSize?: number;
    };
    body: never;
    responses: {
      200: LyricsTrackReportsPage;
      400: ErrorResponse;
      401: ErrorResponse;
      403: ErrorResponse;
      404: ErrorResponse;
      429: ErrorResponse;
      500: ErrorResponse;
      502: ErrorResponse;
      503: ErrorResponse;
    };
  };
  "GET /v1/admin/lyrics/reports/:trackId/sources": {
    params: {
      /** youtube video id or sc:<soundcloud id> */
      trackId: string;
    };
    query: {
      refresh?: boolean;
    };
    body: never;
    responses: {
      200: LyricsSources;
      400: ErrorResponse;
      401: ErrorResponse;
      403: ErrorResponse;
      404: ErrorResponse;
      429: ErrorResponse;
      500: ErrorResponse;
      502: ErrorResponse;
      503: ErrorResponse;
    };
  };
  "GET /v1/admin/lyrics/reports/:trackId/audio": {
    params: {
      /** youtube video id or sc:<soundcloud id> */
      trackId: string;
    };
    query: never;
    body: never;
    responses: {
      200: LyricsTrackAudio;
      400: ErrorResponse;
      401: ErrorResponse;
      403: ErrorResponse;
      404: ErrorResponse;
      429: ErrorResponse;
      500: ErrorResponse;
      502: ErrorResponse;
      503: ErrorResponse;
    };
  };
  "GET /v1/admin/lyrics/reports/:trackId/edits/:editId/changes": {
    params: {
      /** youtube video id or sc:<soundcloud id> */
      trackId: string;
      editId: string;
    };
    query: never;
    body: never;
    responses: {
      200: LyricsDiff;
      400: ErrorResponse;
      401: ErrorResponse;
      403: ErrorResponse;
      404: ErrorResponse;
      409: ErrorResponse;
      422: ErrorResponse;
      429: ErrorResponse;
      500: ErrorResponse;
      502: ErrorResponse;
      503: ErrorResponse;
    };
  };
  "GET /v1/admin/lyrics/reports/:trackId/draft": {
    params: {
      /** youtube video id or sc:<soundcloud id> */
      trackId: string;
    };
    query: {
      candidateId: string;
    };
    body: never;
    responses: {
      200: LyricsDraft;
      400: ErrorResponse;
      401: ErrorResponse;
      403: ErrorResponse;
      404: ErrorResponse;
      409: ErrorResponse;
      422: ErrorResponse;
      429: ErrorResponse;
      500: ErrorResponse;
      502: ErrorResponse;
      503: ErrorResponse;
    };
  };
  "PUT /v1/admin/lyrics/reports/:trackId/lyrics": {
    params: {
      /** youtube video id or sc:<soundcloud id> */
      trackId: string;
    };
    query: never;
    body: {
      candidateId: string;
      offsetMs: number;
      revision?: string;
      lines?: {
        ref: number | null;
        startMs: number | null;
        endMs?: number | null;
        text: string;
        words?: null | {
          text: string;
          startMs: number;
          endMs: number;
          space: boolean;
          bg: boolean;
        }[];
      }[];
    };
    responses: {
      200: LyricsReplaceResult;
      400: ErrorResponse;
      401: ErrorResponse;
      403: ErrorResponse;
      404: ErrorResponse;
      409: ErrorResponse;
      422: ErrorResponse;
      429: ErrorResponse;
      500: ErrorResponse;
      502: ErrorResponse;
      503: ErrorResponse;
    };
  };
  "PUT /v1/admin/lyrics/reports/:trackId/instrumental": {
    params: {
      /** youtube video id or sc:<soundcloud id> */
      trackId: string;
    };
    query: never;
    body: never;
    responses: {
      200: LyricsInstrumentalResult;
      400: ErrorResponse;
      401: ErrorResponse;
      403: ErrorResponse;
      404: ErrorResponse;
      409: ErrorResponse;
      422: ErrorResponse;
      429: ErrorResponse;
      500: ErrorResponse;
      502: ErrorResponse;
      503: ErrorResponse;
    };
  };
  "PUT /v1/admin/lyrics/reports/:trackId/status": {
    params: {
      /** youtube video id or sc:<soundcloud id> */
      trackId: string;
    };
    query: never;
    body: {
      status: "fixed" | "dismissed";
    };
    responses: {
      200: LyricsResolveResult;
      400: ErrorResponse;
      401: ErrorResponse;
      403: ErrorResponse;
      404: ErrorResponse;
      409: ErrorResponse;
      422: ErrorResponse;
      429: ErrorResponse;
      500: ErrorResponse;
      502: ErrorResponse;
      503: ErrorResponse;
    };
  };
  "GET /v1/moderator/lyrics/reports": {
    params: never;
    query: {
      status?: "open" | "fixed" | "dismissed";
      search?: string;
      sort?: string;
      desc?: boolean;
      rules?: string;
      mode?: "and" | "or";
      page?: number;
      pageSize?: number;
    };
    body: never;
    responses: {
      200: LyricsReportedTracksPage;
      400: ErrorResponse;
      401: ErrorResponse;
      403: ErrorResponse;
      404: ErrorResponse;
      429: ErrorResponse;
      500: ErrorResponse;
      502: ErrorResponse;
      503: ErrorResponse;
    };
  };
  "GET /v1/moderator/lyrics/reports/:trackId": {
    params: {
      /** youtube video id or sc:<soundcloud id> */
      trackId: string;
    };
    query: never;
    body: never;
    responses: {
      200: LyricsReportDetail;
      400: ErrorResponse;
      401: ErrorResponse;
      403: ErrorResponse;
      404: ErrorResponse;
      429: ErrorResponse;
      500: ErrorResponse;
      502: ErrorResponse;
      503: ErrorResponse;
    };
  };
  "GET /v1/moderator/lyrics/reports/:trackId/reports": {
    params: {
      /** youtube video id or sc:<soundcloud id> */
      trackId: string;
    };
    query: {
      search?: string;
      sort?: string;
      desc?: boolean;
      rules?: string;
      mode?: "and" | "or";
      page?: number;
      pageSize?: number;
    };
    body: never;
    responses: {
      200: LyricsTrackReportsPage;
      400: ErrorResponse;
      401: ErrorResponse;
      403: ErrorResponse;
      404: ErrorResponse;
      429: ErrorResponse;
      500: ErrorResponse;
      502: ErrorResponse;
      503: ErrorResponse;
    };
  };
  "GET /v1/moderator/lyrics/reports/:trackId/sources": {
    params: {
      /** youtube video id or sc:<soundcloud id> */
      trackId: string;
    };
    query: {
      refresh?: boolean;
    };
    body: never;
    responses: {
      200: LyricsSources;
      400: ErrorResponse;
      401: ErrorResponse;
      403: ErrorResponse;
      404: ErrorResponse;
      429: ErrorResponse;
      500: ErrorResponse;
      502: ErrorResponse;
      503: ErrorResponse;
    };
  };
  "GET /v1/moderator/lyrics/reports/:trackId/audio": {
    params: {
      /** youtube video id or sc:<soundcloud id> */
      trackId: string;
    };
    query: never;
    body: never;
    responses: {
      200: LyricsTrackAudio;
      400: ErrorResponse;
      401: ErrorResponse;
      403: ErrorResponse;
      404: ErrorResponse;
      429: ErrorResponse;
      500: ErrorResponse;
      502: ErrorResponse;
      503: ErrorResponse;
    };
  };
  "GET /v1/moderator/lyrics/reports/:trackId/edits/:editId/changes": {
    params: {
      /** youtube video id or sc:<soundcloud id> */
      trackId: string;
      editId: string;
    };
    query: never;
    body: never;
    responses: {
      200: LyricsDiff;
      400: ErrorResponse;
      401: ErrorResponse;
      403: ErrorResponse;
      404: ErrorResponse;
      409: ErrorResponse;
      422: ErrorResponse;
      429: ErrorResponse;
      500: ErrorResponse;
      502: ErrorResponse;
      503: ErrorResponse;
    };
  };
  "GET /v1/moderator/lyrics/reports/:trackId/draft": {
    params: {
      /** youtube video id or sc:<soundcloud id> */
      trackId: string;
    };
    query: {
      candidateId: string;
    };
    body: never;
    responses: {
      200: LyricsDraft;
      400: ErrorResponse;
      401: ErrorResponse;
      403: ErrorResponse;
      404: ErrorResponse;
      409: ErrorResponse;
      422: ErrorResponse;
      429: ErrorResponse;
      500: ErrorResponse;
      502: ErrorResponse;
      503: ErrorResponse;
    };
  };
  "PUT /v1/moderator/lyrics/reports/:trackId/lyrics": {
    params: {
      /** youtube video id or sc:<soundcloud id> */
      trackId: string;
    };
    query: never;
    body: {
      candidateId: string;
      offsetMs: number;
      revision?: string;
      lines?: {
        ref: number | null;
        startMs: number | null;
        endMs?: number | null;
        text: string;
        words?: null | {
          text: string;
          startMs: number;
          endMs: number;
          space: boolean;
          bg: boolean;
        }[];
      }[];
    };
    responses: {
      200: LyricsReplaceResult;
      400: ErrorResponse;
      401: ErrorResponse;
      403: ErrorResponse;
      404: ErrorResponse;
      409: ErrorResponse;
      422: ErrorResponse;
      429: ErrorResponse;
      500: ErrorResponse;
      502: ErrorResponse;
      503: ErrorResponse;
    };
  };
  "PUT /v1/moderator/lyrics/reports/:trackId/instrumental": {
    params: {
      /** youtube video id or sc:<soundcloud id> */
      trackId: string;
    };
    query: never;
    body: never;
    responses: {
      200: LyricsInstrumentalResult;
      400: ErrorResponse;
      401: ErrorResponse;
      403: ErrorResponse;
      404: ErrorResponse;
      409: ErrorResponse;
      422: ErrorResponse;
      429: ErrorResponse;
      500: ErrorResponse;
      502: ErrorResponse;
      503: ErrorResponse;
    };
  };
  "PUT /v1/moderator/lyrics/reports/:trackId/status": {
    params: {
      /** youtube video id or sc:<soundcloud id> */
      trackId: string;
    };
    query: never;
    body: {
      status: "fixed" | "dismissed";
    };
    responses: {
      200: LyricsResolveResult;
      400: ErrorResponse;
      401: ErrorResponse;
      403: ErrorResponse;
      404: ErrorResponse;
      409: ErrorResponse;
      422: ErrorResponse;
      429: ErrorResponse;
      500: ErrorResponse;
      502: ErrorResponse;
      503: ErrorResponse;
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
      200: {
        status: "ok";
      };
      414: string;
      500: string;
    };
  };
  "GET /link/.well-known/assetlinks.json": {
    params: never;
    query: never;
    body: never;
    responses: {
      200: {
        relation: string[];
        target: {
          namespace: string;
          package_name: string;
          sha256_cert_fingerprints: string[];
        };
      }[];
      404: string;
      414: string;
      500: string;
    };
  };
  "GET /link/.well-known/apple-app-site-association": {
    params: never;
    query: never;
    body: never;
    responses: {
      200: {
        applinks: {
          details: {
            appIDs: string[];
            components: {
              "/": string;
              "?"?: {
                id: string;
              };
            }[];
          }[];
        };
      };
      404: string;
      414: string;
      500: string;
    };
  };
  "GET /link/profile/now-playing": {
    params: never;
    query: {
      id: string;
    };
    body: never;
    responses: {
      200: ShareNowPlaying;
      400: string;
      414: string;
      429: string;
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
