// the profile editor endpoints of the api (`/v1/me/profile`, `/v1/me/media`, `/v1/me/plan`)

export type ProfileNameFontId =
  | "medeo"
  | "medeo-pixel"
  | "pixelify"
  | "playfair"
  | "barcode"
  | "broken-fax"
  | "comic";

/** a Discord account connected to the profile through OAuth */
import type { ProfileBadge } from "./api.generated";

export interface ProfileDiscord {
  username: string;
  displayName: string | null;
  avatarUrl: string | null;
}

/** the profile colour theme (Plus): the card fades from `accent` (bottom) to `primary` (top), `#rrggbb` */
export interface ProfileThemeColors {
  primary: string;
  accent: string;
}

/** the editable identity card, `identity` of `GET /v1/me/profile` */
export interface ProfileIdentityFields {
  displayName: string | null;
  bio: string | null;
  nameFont: ProfileNameFontId | null;
  /** without the `@` */
  telegramHandle: string | null;
  discord: ProfileDiscord | null;
  /** as stored, also while others don't see it because Plus ended */
  theme: ProfileThemeColors | null;
  badges?: ProfileBadge[];
}

/** who sees a shown profile module; the hidden section is "only me" */
export type ProfileModuleVisibility = "everyone" | "friends";

export type ProfileModuleType =
  | "top_tracks"
  | "top_artists"
  | "on_repeat"
  | "recent_tracks"
  | "pinned_playlists"
  | "taste_match"
  | "monthly_recap"
  | "shelf"
  | "lyric_quote";

/**
 * A profile layout: `columns` are the two columns of the profile, `hidden` the two columns of
 * the hidden section only the owner sees, each top to bottom.
 */
export interface ProfileLayout<T> {
  columns: T[][];
  hidden: T[][];
}

/** one module of the stored layout as the owner's editor reads it */
export interface ProfileLayoutModule {
  id: string;
  type: ProfileModuleType;
  visibility: ProfileModuleVisibility;
  settings: Record<string, unknown>;
}

/**
 * The owner's activity settings: `listeningHistory` off hides the modules built from the history
 * from everyone else; `nowPlaying` off stops sharing what they play. Also the body of
 * `PUT /v1/me/profile/activity`.
 */
export interface ProfileActivitySettings {
  listeningHistory: boolean;
  nowPlaying: boolean;
}

/** `GET /v1/me/profile`: the owner's editor */
export interface MyProfileResponse {
  /** grows on every layout save; the next save names it */
  revision: number;
  layout: ProfileLayout<ProfileLayoutModule>;
  activity: ProfileActivitySettings;
  identity: ProfileIdentityFields;
}

/** one module of `GET /v1/profile-modules`, the parts the desktop reads */
export interface ProfileModuleInfo {
  type: ProfileModuleType;
  /** `plus`: a Plus module (every tier is open while the plans are redrawn) */
  tier: "free" | "plus";
  /** it shows nothing until set up (a lyric line, pinned playlists) and stays hidden until then */
  needsSetup: boolean;
}

/**
 * One card of `PUT /v1/me/profile/layout`, placed where it is listed: the profile's module of
 * `type` (a profile holds each type once); `visibility` and `settings` left out keep their values.
 */
export interface ProfileLayoutEntry {
  id?: string;
  type: ProfileModuleType;
  visibility?: ProfileModuleVisibility;
  /** keys given replace the module's current ones; the api checks them (a quoted line, a pin) */
  settings?: Record<string, unknown>;
}

/** body of `PUT /v1/me/profile/layout`: where every module goes; one left out goes to the hidden section */
export interface ProfileLayoutBody extends ProfileLayout<ProfileLayoutEntry> {
  revision: number;
}
/** artwork as the api sends it */
export interface ApiProfileCover {
  url: string;
  width: number | null;
  height: number | null;
}

/** a track as the profile modules send it */
export interface ApiProfileTrack {
  id: string;
  title: string;
  artists: { id: string | null; name: string }[];
  durationMs: number | null;
  cover?: ApiProfileCover;
}

/** what each module type carries when its card is `ready` */
export interface ProfileModuleDataByType {
  top_tracks: {
    range: "week" | "month" | "all";
    listenedMs: number;
    items: { track: ApiProfileTrack; plays: number }[];
  };
  top_artists: {
    range: "week" | "month" | "all";
    items: {
      artist: { id: string; name: string };
      plays: number;
      cover: ApiProfileCover | null;
    }[];
  };
  on_repeat: {
    track: ApiProfileTrack;
    plays: number;
    /** the last 7 utc days, oldest first, every day present */
    days: { date: string; plays: number }[];
  };
  recent_tracks: { items: { track: ApiProfileTrack; playedAt: string }[] };
  pinned_playlists: {
    items: {
      id: string;
      title: string;
      trackCount: number;
      durationMs: number;
      coverUrls: string[];
      isPublic: boolean;
    }[];
  };
  taste_match: {
    percent: number;
    sharedArtists: { id: string; name: string }[];
  };
  monthly_recap: {
    /** utc month, `YYYY-MM` */
    month: string;
    listenedMs: number;
    track: { track: ApiProfileTrack; plays: number };
    artist: {
      artist: { id: string; name: string };
      plays: number;
      cover: ApiProfileCover | null;
    } | null;
  };
  shelf: {
    total: number;
    items: {
      id: string;
      album: { title: string; author?: string; cover?: ApiProfileCover };
    }[];
  };
  lyric_quote: { track: ApiProfileTrack; line: string };
}

/**
 * One card of a profile as a viewer sees it. `ready` carries the data; `empty` (owner only):
 * nothing to show yet; `unavailable`: its data could not be read this time.
 */
export type ApiProfileModule = {
  id: string;
  /** only in the owner's own view */
  visibility?: ProfileModuleVisibility;
} & (
  | {
      [T in ProfileModuleType]: {
        type: T;
        state: "ready";
        data: ProfileModuleDataByType[T];
      };
    }[ProfileModuleType]
  | { type: ProfileModuleType; state: "empty" | "unavailable" }
);

/**
 * `GET /v1/profiles/:ref`: the identity card and the modules this viewer may see in the two
 * columns; the owner also gets the hidden section
 */
export interface ProfileViewResponse {
  user: {
    id: string;
    username: string | null;
    displayName: string | null;
    avatarUrl: string | null;
    bannerUrl: string | null;
    plus: boolean;
    bio: string | null;
    nameFont: ProfileNameFontId | null;
    telegramHandle: string | null;
    discord: ProfileDiscord | null;
    theme: ProfileThemeColors | null;
    badges?: ProfileBadge[];
  };
  isOwner: boolean;
  columns: ApiProfileModule[][];
  hidden?: ApiProfileModule[][];
}

/**
 * Body of `PATCH /v1/me/profile`: a field left out keeps its value, null clears it (not the
 * name). `telegramHandle` must name an existing telegram account.
 */
export interface ProfileIdentityInput {
  displayName?: string;
  bio?: string | null;
  nameFont?: ProfileNameFontId | null;
  telegramHandle?: string | null;
  /** 403 PLUS_REQUIRED (`profile_theme`) to set without Plus; null clears it on any plan */
  theme?: ProfileThemeColors | null;
}

export type ProfileMediaKind = "avatar" | "banner";

export type ProfileMediaContentType =
  "image/png" | "image/jpeg" | "image/webp" | "image/gif";

/** `POST /v1/me/media/:kind/uploads`: a presigned `PUT` to send the file to */
export interface ProfileMediaUpload {
  uploadId: string;
  url: string;
  method: "PUT";
  headers: { "content-type": string; "content-length": string };
  maxBytes: number;
  expiresAt: string;
}

/** `PUT /v1/me/media/:kind`: the published image */
export interface ProfileMediaImage {
  kind: ProfileMediaKind;
  url: string;
  width: number;
  height: number;
  animated: boolean;
}

/** a Plus feature as the api names it */
export type PlanFeature =
  | "animated_avatar"
  | "profile_banner"
  | "avatar_frames"
  | "profile_theme"
  | "profile_editor"
  | "plus_profile_modules";

/** `GET /v1/me/plan`, the parts the desktop reads */
export interface MyPlanResponse {
  plan: "free" | "plus";
  plusUntil: string | null;
  /** what the caller may use now, open profile features included */
  features: PlanFeature[];
}

/** `GET /v1/me/profile/quote/tracks/:trackId/lines`: a track and the lines a lyric quote may pick */
export interface QuoteLinesResponse {
  track: ApiProfileTrack;
  lines: string[];
}
