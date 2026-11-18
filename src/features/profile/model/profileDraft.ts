import type { ProfileCard, ProfileLinks, ProfileNameFont } from "./types";

// the api's limits (`PATCH /v1/me/profile`): name 64, bio 300 after trimming
export const DISPLAY_NAME_MAX = 64;
export const BIO_MAX = 300;
export const LINK_MAX = 64;
const USERNAME_RE = /^[a-z0-9_]{3,30}$/;

/** everything the edit panel can change, kept flat so inputs bind straight to it */
export interface ProfileDraft {
  displayName: string;
  username: string;
  bio: string;
  avatarUrl: string | null;
  nameFont: ProfileNameFont;
  links: Required<ProfileLinks>;
}

export type ProfileDraftError =
  | "display_name_empty"
  | "display_name_long"
  | "username_invalid"
  | "bio_long"
  | "link_long";

export function draftFromProfile(profile: ProfileCard): ProfileDraft {
  return {
    displayName: profile.displayName ?? "",
    username: profile.username ?? "",
    bio: profile.bio ?? "",
    avatarUrl: profile.avatarUrl ?? null,
    nameFont: profile.nameFont ?? "medeo",
    links: {
      telegram: profile.links?.telegram ?? "",
      discord: profile.links?.discord ?? "",
    },
  };
}

/** the profile as it will look once the draft is saved, for the live preview */
export function applyDraft(
  profile: ProfileCard,
  draft: ProfileDraft,
): ProfileCard {
  const links = cleanLinks(draft.links);
  return {
    ...profile,
    displayName: draft.displayName.trim() || profile.displayName,
    username: draft.username.trim().toLowerCase() || profile.username,
    bio: draft.bio.trim() || null,
    avatarUrl: draft.avatarUrl,
    nameFont: draft.nameFont,
    links: links.telegram || links.discord ? links : undefined,
  };
}

function cleanLinks(links: ProfileDraft["links"]): ProfileLinks {
  const telegram = links.telegram.trim();
  const discord = links.discord.trim();
  return {
    ...(telegram ? { telegram } : {}),
    ...(discord ? { discord } : {}),
  };
}

export function validateDraft(draft: ProfileDraft): ProfileDraftError[] {
  const errors: ProfileDraftError[] = [];
  const displayName = draft.displayName.trim();
  if (!displayName) errors.push("display_name_empty");
  else if (displayName.length > DISPLAY_NAME_MAX)
    errors.push("display_name_long");
  if (!USERNAME_RE.test(draft.username.trim().toLowerCase()))
    errors.push("username_invalid");
  if (draft.bio.trim().length > BIO_MAX) errors.push("bio_long");
  if (
    draft.links.telegram.trim().length > LINK_MAX ||
    draft.links.discord.trim().length > LINK_MAX
  )
    errors.push("link_long");
  return errors;
}

export function isDraftDirty(a: ProfileDraft, b: ProfileDraft): boolean {
  return (
    a.displayName !== b.displayName ||
    a.username !== b.username ||
    a.bio !== b.bio ||
    a.avatarUrl !== b.avatarUrl ||
    a.nameFont !== b.nameFont ||
    a.links.telegram !== b.links.telegram ||
    a.links.discord !== b.links.discord
  );
}

/** the fields that changed between the saved profile and the draft, trimmed */
export function draftChanges(
  initial: ProfileDraft,
  draft: ProfileDraft,
): Partial<ProfileDraft> {
  const changes: Partial<ProfileDraft> = {};
  const displayName = draft.displayName.trim();
  if (displayName !== initial.displayName) changes.displayName = displayName;
  const username = draft.username.trim().toLowerCase();
  if (username !== initial.username) changes.username = username;
  const bio = draft.bio.trim();
  if (bio !== initial.bio) changes.bio = bio;
  if (draft.avatarUrl !== initial.avatarUrl)
    changes.avatarUrl = draft.avatarUrl;
  if (draft.nameFont !== initial.nameFont) changes.nameFont = draft.nameFont;
  const links = {
    telegram: draft.links.telegram.trim(),
    discord: draft.links.discord.trim(),
  };
  if (
    links.telegram !== initial.links.telegram ||
    links.discord !== initial.links.discord
  )
    changes.links = links;
  return changes;
}
