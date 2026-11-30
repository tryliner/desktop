import { call } from "../call";
import { request } from "../http/request";
import type { ApiBody, ApiResponse, ApiRoute } from "@/shared/contracts";

type Answer<R extends ApiRoute> = ApiResponse<R>;

export interface PublicProfileSearchItem {
  id: string;
  username: string | null;
  displayName: string | null;
  avatarUrl: string | null;
  bio: string | null;
}

export type ProfileViewAnswer = Answer<"GET /v1/profiles/:ref">;
export type MyProfileAnswer = Answer<"GET /v1/me/profile">;
export type ProfileModuleCatalogueAnswer = Answer<"GET /v1/profile-modules">;
export type ProfileLayoutBody = ApiBody<"PUT /v1/me/profile/layout">;
export type ProfileActivityBody = ApiBody<"PUT /v1/me/profile/activity">;
export type ProfileIdentityBody = ApiBody<"PATCH /v1/me/profile">;
export type MediaUploadBody = ApiBody<"POST /v1/me/media/:kind/uploads">;
type MediaKind = "avatar";

export const profileApi = {
  searchProfiles(
    q: string,
    limit = 20,
  ): Promise<{ items: PublicProfileSearchItem[] }> {
    const params = new URLSearchParams({ q, limit: String(limit) });
    return request({
      method: "GET",
      path: `/v1/profiles?${params.toString()}`,
      allowRefresh: false,
    }) as Promise<{ items: PublicProfileSearchItem[] }>;
  },
  getProfile(ref: string): Promise<ProfileViewAnswer> {
    return call("GET /v1/profiles/:ref", { params: { ref } });
  },
  getProfileModuleCatalogue(): Promise<ProfileModuleCatalogueAnswer> {
    return call("GET /v1/profile-modules", undefined, { credentials: "omit" });
  },
  getMyProfile(): Promise<MyProfileAnswer> {
    return call("GET /v1/me/profile");
  },
  saveProfileLayout(body: ProfileLayoutBody): Promise<MyProfileAnswer> {
    return call("PUT /v1/me/profile/layout", { body });
  },
  saveProfileActivity(body: ProfileActivityBody): Promise<MyProfileAnswer> {
    return call("PUT /v1/me/profile/activity", { body });
  },
  saveProfileIdentity(body: ProfileIdentityBody): Promise<MyProfileAnswer> {
    return call("PATCH /v1/me/profile", { body });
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
};
