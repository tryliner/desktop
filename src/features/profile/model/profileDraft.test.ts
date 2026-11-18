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
  bannerUrl: "banner.webp",
  bio: "hello",
  nameFont: "medeo-pixel",
  links: { telegram: "@bystraksk" },
};

describe("profile draft", () => {
  it("round-trips a profile with empty strings for missing fields", () => {
    const draft = draftFromProfile({
      displayName: "a",
      username: "abc",
      avatarUrl: null,
    });
    expect(draft).toMatchObject({
      bio: "",
      avatarUrl: null,
      bannerUrl: null,
      nameFont: "medeo",
      links: { telegram: "", discord: "" },
    });
  });

  it("previews trimmed values and drops empty links", () => {
    const draft = draftFromProfile(PROFILE);
    const preview = applyDraft(PROFILE, {
      ...draft,
      displayName: "  New  ",
      username: "New_Name",
      bio: "   ",
      links: { telegram: " ", discord: "" },
    });
    expect(preview.displayName).toBe("New");
    expect(preview.username).toBe("new_name");
    expect(preview.bio).toBeNull();
    expect(preview.links).toBeUndefined();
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

  it("treats theme colours case-insensitively and reports a cleared theme", () => {
    const initial = draftFromProfile({
      ...PROFILE,
      theme: { primary: "#AABBCC", accent: "#112233" },
    });
    const same = {
      ...initial,
      theme: { primary: "#aabbcc", accent: "#112233" },
    };
    expect(isDraftDirty(initial, same)).toBe(false);
    expect(draftChanges(initial, { ...initial, theme: null })).toEqual({
      theme: null,
    });
  });

  it("reports only the fields that changed", () => {
    const initial = draftFromProfile(PROFILE);
    expect(isDraftDirty(initial, { ...initial })).toBe(false);
    const changes = draftChanges(initial, {
      ...initial,
      bio: "hello ",
      bannerUrl: null,
      links: { ...initial.links, discord: "@me" },
    });
    expect(changes).toEqual({
      bannerUrl: null,
      links: { telegram: "@bystraksk", discord: "@me" },
    });
  });
});
