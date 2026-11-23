import { describe, expect, it } from "vitest";
import {
  applyDraft,
  draftChanges,
  draftFromProfile,
  isDraftDirty,
  validateDraft,
} from "./profileDraft";
import type { ProfileCard } from "./types";

const PROFILE: ProfileCard = {
  displayName: "bystrak",
  username: "bystraksk",
  avatarUrl: "avatar.webp",
  bio: "hello",
};

describe("profile draft", () => {
  it("round-trips a profile with empty strings for missing fields", () => {
    const draft = draftFromProfile({
      displayName: "a",
      username: "abc",
      avatarUrl: null,
    });
    expect(draft).toMatchObject({ bio: "", avatarUrl: null });
  });

  it("previews trimmed values", () => {
    const draft = draftFromProfile(PROFILE);
    const preview = applyDraft(PROFILE, {
      ...draft,
      displayName: "  New  ",
      username: "New_Name",
      bio: "   ",
    });
    expect(preview.displayName).toBe("New");
    expect(preview.username).toBe("new_name");
    expect(preview.bio).toBeNull();
  });

  it("flags invalid input", () => {
    const draft = draftFromProfile(PROFILE);
    expect(validateDraft(draft)).toEqual([]);
    expect(
      validateDraft({
        ...draft,
        displayName: " ",
        username: "a!",
        bio: "x".repeat(301),
      }),
    ).toEqual(["display_name_empty", "username_invalid", "bio_long"]);
  });

  it("reports only the fields that changed", () => {
    const initial = draftFromProfile(PROFILE);
    expect(isDraftDirty(initial, { ...initial })).toBe(false);
    // a trailing space alone is not a change; a new bio and a cleared avatar are
    expect(draftChanges(initial, { ...initial, bio: "hello " })).toEqual({});
    expect(
      draftChanges(initial, { ...initial, bio: "hi", avatarUrl: null }),
    ).toEqual({ bio: "hi", avatarUrl: null });
  });
});
