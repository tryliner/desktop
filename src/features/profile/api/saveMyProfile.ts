import {
  api,
  ApiError,
  type MyProfileResponse,
  type ProfileIdentityFields,
  type ProfileIdentityInput,
  type ProfileMediaContentType,
  type ProfileMediaKind,
} from "@/shared/api";
import type { ProfileDraft } from "../model/profileDraft";
import type { ProfileCard } from "../model/types";

/** the picked image files behind the draft's blob urls */
export interface ProfileImageFiles {
  avatarUrl?: File;
  bannerUrl?: File;
}

/** a save that failed for a reason the user can act on; `messageKey` is under `profile.edit.errors` */
export class ProfileSaveError extends Error {
  constructor(
    readonly messageKey: ProfileSaveErrorKey,
    options?: { cause?: unknown },
  ) {
    super(messageKey, options);
    this.name = "ProfileSaveError";
  }
}

export type ProfileSaveErrorKey =
  | "username_taken"
  | "username_invalid"
  | "telegram_not_found"
  | "telegram_unavailable"
  | "bio_too_long"
  | "plus_required"
  | "upload_limit"
  | "image_too_big"
  | "image_type"
  | "media_unavailable"
  | "upload_failed"
  | "save_failed";

const ERROR_KEYS: Record<string, ProfileSaveErrorKey> = {
  USERNAME_TAKEN: "username_taken",
  INVALID_USERNAME: "username_invalid",
  INVALID_TELEGRAM_HANDLE: "telegram_not_found",
  TELEGRAM_HANDLE_NOT_FOUND: "telegram_not_found",
  TELEGRAM_UNAVAILABLE: "telegram_unavailable",
  BIO_TOO_LONG: "bio_too_long",
  PLUS_REQUIRED: "plus_required",
  PLAN_LIMIT_REACHED: "upload_limit",
  IMAGE_TOO_LARGE: "image_too_big",
  UNSUPPORTED_IMAGE: "image_type",
  UPLOAD_MISMATCH: "upload_failed",
  UPLOAD_MISSING: "upload_failed",
  UPLOAD_NOT_FOUND: "upload_failed",
  MEDIA_UNAVAILABLE: "media_unavailable",
};

const CONTENT_TYPES: ProfileMediaContentType[] = [
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/gif",
];

export function profileSaveErrorKey(error: unknown): ProfileSaveErrorKey {
  if (error instanceof ProfileSaveError) return error.messageKey;
  if (error instanceof ApiError && error.code && ERROR_KEYS[error.code]) {
    return ERROR_KEYS[error.code];
  }
  return "save_failed";
}

/** the telegram field as the api stores it: no `@`, empty clears it */
export function telegramHandleOf(value: string): string | null {
  const handle = value.trim().replace(/^@+/, "");
  return handle || null;
}

/** what `PATCH /v1/me/profile` should get for these draft changes; null when nothing changed there */
export function identityInputOf(
  changes: Partial<ProfileDraft>,
): ProfileIdentityInput | null {
  const input: ProfileIdentityInput = {};
  if (changes.displayName !== undefined)
    input.displayName = changes.displayName;
  if (changes.bio !== undefined) input.bio = changes.bio || null;
  if (changes.nameFont !== undefined)
    input.nameFont = changes.nameFont === "medeo" ? null : changes.nameFont;
  if (changes.links !== undefined) {
    input.telegramHandle = telegramHandleOf(changes.links.telegram);
  }
  if (changes.theme !== undefined) input.theme = changes.theme;
  return Object.keys(input).length ? input : null;
}

/** the identity card fields of the profile as the api answered them */
export function cardFromIdentity(
  identity: ProfileIdentityFields,
): Partial<ProfileCard> {
  const telegram = identity.telegramHandle
    ? `@${identity.telegramHandle}`
    : undefined;
  const discord = identity.discord
    ? `@${identity.discord.username}`
    : undefined;
  return {
    ...(identity.displayName ? { displayName: identity.displayName } : {}),
    bio: identity.bio,
    nameFont: identity.nameFont ?? "medeo",
    theme: identity.theme,
    links:
      telegram || discord
        ? {
            ...(telegram ? { telegram } : {}),
            ...(discord ? { discord } : {}),
          }
        : undefined,
  };
}

/** presigned upload into the media bucket, then publish it as the avatar or banner */
async function uploadImage(
  kind: ProfileMediaKind,
  file: File,
): Promise<string> {
  const contentType = CONTENT_TYPES.find((type) => type === file.type);
  if (!contentType) throw new ProfileSaveError("image_type");
  const upload = await api.createMediaUpload(kind, contentType, file.size);
  // the browser sets content-length itself and refuses it as a header
  const response = await fetch(upload.url, {
    method: upload.method,
    headers: { "content-type": upload.headers["content-type"] },
    body: file,
  }).catch((cause: unknown) => {
    throw new ProfileSaveError("upload_failed", { cause });
  });
  if (!response.ok) throw new ProfileSaveError("upload_failed");
  const image = await api.finishMediaUpload(kind, upload.uploadId);
  return image.url;
}

const MEDIA: { key: "avatarUrl" | "bannerUrl"; kind: ProfileMediaKind }[] = [
  { key: "avatarUrl", kind: "avatar" },
  { key: "bannerUrl", kind: "banner" },
];

/**
 * Sends the editor's changes to the api, each part to its endpoint: the identity card with the
 * colour theme (`PATCH /v1/me/profile`), the username (`PUT /v1/me/username`) and the images
 * (`/v1/me/media/:kind`). Answers the card fields as the server now has them. A failure throws
 * with the api error kept; parts sent before it stay saved, and saving again resends them as is.
 */
export async function saveMyProfile(
  changes: Partial<ProfileDraft>,
  files: ProfileImageFiles,
): Promise<Partial<ProfileCard>> {
  const saved: Partial<ProfileCard> = {};

  const identity = identityInputOf(changes);
  if (identity) {
    const answer: MyProfileResponse = await api.saveProfileIdentity(identity);
    Object.assign(saved, cardFromIdentity(answer.identity));
  }

  if (changes.username !== undefined) {
    const user = await api.changeUsername(changes.username);
    saved.username = user.username ?? changes.username;
  }

  for (const { key, kind } of MEDIA) {
    const value = changes[key];
    if (value === undefined) continue;
    if (value === null) {
      await api.removeMedia(kind);
      saved[key] = null;
      continue;
    }
    const file = files[key];
    if (file) saved[key] = await uploadImage(kind, file);
  }

  return saved;
}
