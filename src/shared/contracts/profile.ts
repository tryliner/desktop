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
}

/** `GET /v1/me/profile`, only the parts the desktop reads so far */
export interface MyProfileResponse {
  revision: number;
  identity: ProfileIdentityFields;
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
