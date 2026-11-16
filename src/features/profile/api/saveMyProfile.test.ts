import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const api = vi.hoisted(() => ({
  saveProfileIdentity: vi.fn(),
  changeUsername: vi.fn(),
  createMediaUpload: vi.fn(),
  finishMediaUpload: vi.fn(),
  removeMedia: vi.fn(),
}));

vi.mock("@/shared/api", () => {
  class ApiError extends Error {
    constructor(
      public readonly status: number,
      message: string,
      public readonly code?: string,
    ) {
      super(message);
    }
  }
  return { api, ApiError };
});

import { ApiError } from "@/shared/api";
import {
  identityInputOf,
  profileSaveErrorKey,
  ProfileSaveError,
  saveMyProfile,
  telegramHandleOf,
} from "./saveMyProfile";

const IDENTITY = {
  displayName: "vlad",
  bio: "hi",
  nameFont: null,
  telegramHandle: "vlad",
  discord: { username: "vlad_d", displayName: null, avatarUrl: null },
  theme: null,
};

describe("saveMyProfile", () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    Object.values(api).forEach((fn) => fn.mockReset());
    fetchMock.mockReset();
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => vi.unstubAllGlobals());

  it("maps the draft to the identity body", () => {
    expect(telegramHandleOf(" @@vlad ")).toBe("vlad");
    expect(telegramHandleOf("  ")).toBeNull();
    expect(
      identityInputOf({
        bio: "",
        nameFont: "medeo",
        links: { telegram: "@vlad", discord: "ignored" },
      }),
    ).toEqual({ bio: null, nameFont: null, telegramHandle: "vlad" });
    expect(identityInputOf({ avatarUrl: null })).toBeNull();
  });

  it("sends each change to its endpoint and answers the saved card", async () => {
    api.saveProfileIdentity.mockResolvedValue({
      revision: 1,
      identity: IDENTITY,
    });
    api.changeUsername.mockResolvedValue({ id: "u", username: "vlad" });
    api.createMediaUpload.mockResolvedValue({
      uploadId: "up-1",
      url: "https://r2.example/put",
      method: "PUT",
      headers: { "content-type": "image/png", "content-length": "3" },
    });
    fetchMock.mockResolvedValue({ ok: true });
    api.finishMediaUpload.mockResolvedValue({
      url: "https://media/avatar.png",
    });
    api.removeMedia.mockResolvedValue(undefined);

    const file = new File(["abc"], "a.png", { type: "image/png" });
    const saved = await saveMyProfile(
      {
        displayName: "vlad",
        username: "vlad",
        avatarUrl: "blob:1",
        bannerUrl: null,
      },
      { avatarUrl: file },
    );

    expect(api.saveProfileIdentity).toHaveBeenCalledWith({
      displayName: "vlad",
    });
    expect(api.changeUsername).toHaveBeenCalledWith("vlad");
    expect(api.createMediaUpload).toHaveBeenCalledWith(
      "avatar",
      "image/png",
      3,
    );
    expect(fetchMock).toHaveBeenCalledWith("https://r2.example/put", {
      method: "PUT",
      headers: { "content-type": "image/png" },
      body: file,
    });
    expect(api.finishMediaUpload).toHaveBeenCalledWith("avatar", "up-1");
    expect(api.removeMedia).toHaveBeenCalledWith("banner");
    expect(saved).toMatchObject({
      displayName: "vlad",
      username: "vlad",
      avatarUrl: "https://media/avatar.png",
      bannerUrl: null,
      links: { telegram: "@vlad", discord: "@vlad_d" },
    });
  });

  it("sends the colour theme with the identity card", async () => {
    api.saveProfileIdentity.mockResolvedValue({
      revision: 1,
      identity: {
        ...IDENTITY,
        theme: { primary: "#7b2ff7", accent: "#ff7a59" },
      },
    });
    const saved = await saveMyProfile(
      { theme: { primary: "#7B2FF7", accent: "#ff7a59" } },
      {},
    );
    expect(api.saveProfileIdentity).toHaveBeenCalledWith({
      theme: { primary: "#7B2FF7", accent: "#ff7a59" },
    });
    expect(saved.theme).toEqual({ primary: "#7b2ff7", accent: "#ff7a59" });
  });

  it("fails an upload the storage refused", async () => {
    api.createMediaUpload.mockResolvedValue({
      uploadId: "up-2",
      url: "https://r2.example/put",
      method: "PUT",
      headers: { "content-type": "image/png", "content-length": "3" },
    });
    fetchMock.mockResolvedValue({ ok: false });
    const file = new File(["abc"], "a.png", { type: "image/png" });
    await expect(
      saveMyProfile({ avatarUrl: "blob:2" }, { avatarUrl: file }),
    ).rejects.toMatchObject({ messageKey: "upload_failed" });
    expect(api.finishMediaUpload).not.toHaveBeenCalled();
  });

  it("names the api errors the user can act on", () => {
    expect(profileSaveErrorKey(new ApiError(409, "x", "USERNAME_TAKEN"))).toBe(
      "username_taken",
    );
    expect(
      profileSaveErrorKey(new ApiError(404, "x", "TELEGRAM_HANDLE_NOT_FOUND")),
    ).toBe("telegram_not_found");
    expect(profileSaveErrorKey(new ProfileSaveError("image_type"))).toBe(
      "image_type",
    );
    expect(profileSaveErrorKey(new Error("boom"))).toBe("save_failed");
  });
});
