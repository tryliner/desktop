import { api } from "@/shared/api";
import type { LayoutBody, ProfileView } from "../model/modules";
import type { ProfileLayoutBody } from "@/shared/api";
import type { ProfileSource } from "./profileSourceTypes";

const LOCAL =
  import.meta.env.DEV && import.meta.env.VITE_PROFILE_SOURCE !== "api";

const remoteProfileApi: ProfileSource = {
  local: false,
  getProfile: (ref) => api.getProfile(ref) as Promise<ProfileView>,
  getProfileModuleCatalogue: () => api.getProfileModuleCatalogue(),
  getMyProfile: () => api.getMyProfile(),
  getProfilePreviews: () => api.getProfilePreviews(),
  saveProfileLayout: (body: LayoutBody) =>
    api.saveProfileLayout(body as ProfileLayoutBody),
  listPlaylists: () => api.listPlaylists(),
  setPlaylistVisibility: (id, isPublic) =>
    api.setPlaylistVisibility(id, isPublic),
  async uploadBanner(file) {
    const grant = await api.createMediaUpload("banner", {
      contentType: file.type as "image/png",
      size: file.size,
    });
    const stored = await fetch(grant.url, {
      method: grant.method,
      headers: { "content-type": grant.headers["content-type"] },
      body: file,
    });
    if (!stored.ok) throw new Error(`storage answered ${stored.status}`);
    await api.finishMediaUpload("banner", grant.uploadId);
  },
  removeBanner: () => api.removeMedia("banner"),
  tasteMock: () => Promise.resolve(null),
  previewModule: () => Promise.resolve(null),
  listAlbums: () => Promise.resolve([]),
  listQuotableTracks: () => Promise.resolve([]),
};

const localSource: Promise<ProfileSource> | null = LOCAL
  ? import("../dev/localProfileApi").then((module) => module.localProfileApi)
  : null;

function chosen(): Promise<ProfileSource> {
  return localSource ?? Promise.resolve(remoteProfileApi);
}

export const profileSource: ProfileSource = {
  local: LOCAL,
  getProfile: (ref) => chosen().then((source) => source.getProfile(ref)),
  getProfileModuleCatalogue: () =>
    chosen().then((source) => source.getProfileModuleCatalogue()),
  getMyProfile: () => chosen().then((source) => source.getMyProfile()),
  getProfilePreviews: () =>
    chosen().then((source) => source.getProfilePreviews()),
  saveProfileLayout: (body) =>
    chosen().then((source) => source.saveProfileLayout(body)),
  listPlaylists: () => chosen().then((source) => source.listPlaylists()),
  setPlaylistVisibility: (id, isPublic) =>
    chosen().then((source) => source.setPlaylistVisibility(id, isPublic)),
  uploadBanner: (file) => chosen().then((source) => source.uploadBanner(file)),
  removeBanner: () => chosen().then((source) => source.removeBanner()),
  tasteMock: () => chosen().then((source) => source.tasteMock()),
  previewModule: (module) =>
    chosen().then((source) => source.previewModule(module)),
  listAlbums: () => chosen().then((source) => source.listAlbums()),
  listQuotableTracks: () =>
    chosen().then((source) => source.listQuotableTracks()),
};

export const PROFILE_CACHE_PREFIX = LOCAL ? "profile-local" : "profile";
