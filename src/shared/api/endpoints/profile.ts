import { call } from "../call";
import type { ApiBody, ApiResponse, ApiRoute } from "@/shared/contracts";

type Answer<R extends ApiRoute> = ApiResponse<R>;

export type ProfileViewAnswer = Answer<"GET /v1/profiles/:ref">;
export type MyProfileAnswer = Answer<"GET /v1/me/profile">;
export type ProfileModuleCatalogueAnswer = Answer<"GET /v1/profile-modules">;
export type ProfilePreviewsAnswer = Answer<"GET /v1/me/profile/previews">;
export type ProfileLayoutBody = ApiBody<"PUT /v1/me/profile/layout">;
export type ProfileIdentityBody = ApiBody<"PATCH /v1/me/profile">;
export type MediaUploadBody = ApiBody<"POST /v1/me/media/:kind/uploads">;
type MediaKind = "avatar" | "banner";

export const profileApi = {
  getProfile(ref: string): Promise<ProfileViewAnswer> {
    return call("GET /v1/profiles/:ref", { params: { ref } });
  },
  getProfileModuleCatalogue(): Promise<ProfileModuleCatalogueAnswer> {
    return call("GET /v1/profile-modules", undefined, { credentials: "omit" });
  },
  getMyProfile(): Promise<MyProfileAnswer> {
    return call("GET /v1/me/profile");
  },
  getProfilePreviews(): Promise<ProfilePreviewsAnswer> {
    return call("GET /v1/me/profile/previews");
  },
  saveProfileLayout(body: ProfileLayoutBody): Promise<MyProfileAnswer> {
    return call("PUT /v1/me/profile/layout", { body });
  },
  saveProfileIdentity(body: ProfileIdentityBody): Promise<MyProfileAnswer> {
    return call("PATCH /v1/me/profile", { body });
  },
  connectDiscord(): Promise<Answer<"POST /v1/me/connections/discord">> {
    return call("POST /v1/me/connections/discord");
  },
  createMediaUpload(
    kind: MediaKind,
    body: MediaUploadBody,
  ): Promise<ApiResponse<"POST /v1/me/media/:kind/uploads", 201>> {
    return call("POST /v1/me/media/:kind/uploads", { params: { kind }, body });
  },
  finishMediaUpload(
    kind: MediaKind,
    uploadId: string,
  ): Promise<Answer<"PUT /v1/me/media/:kind">> {
    return call("PUT /v1/me/media/:kind", {
      params: { kind },
      body: { uploadId },
    });
  },
  removeMedia(kind: MediaKind): Promise<void> {
    return call("DELETE /v1/me/media/:kind", { params: { kind } }).then(
      () => undefined,
    );
  },
  disconnectDiscord(): Promise<void> {
    return call("DELETE /v1/me/connections/discord").then(() => undefined);
  },
};
