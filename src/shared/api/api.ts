import { accountApi } from "./endpoints/account";
import { authApi } from "./endpoints/auth";
import { catalogApi } from "./endpoints/catalog";
import { historyApi } from "./endpoints/history";
import { request } from "./http/request";
import type { EdgeKeyAnswer } from "./edgeKey";
import { importsApi } from "./endpoints/imports";
import { libraryApi } from "./endpoints/library";
import { lyricsApi } from "./endpoints/lyrics";
import { playlistsApi } from "./endpoints/playlists";
import { profileApi } from "./endpoints/profile";
import type {
  ApiProfileModule,
  ApiProfileTrack,
  MyPlanResponse,
  MyProfileResponse,
  ProfileActivitySettings,
  ProfileIdentityInput,
  ProfileLayoutBody,
  ProfileMediaContentType,
  ProfileMediaImage,
  ProfileMediaKind,
  ProfileMediaUpload,
  ProfileModuleInfo,
  ProfileViewResponse,
  QuoteLinesResponse,
} from "../contracts";

export {
  ApiError,
  planLimitMessage,
  planLimitOf,
  resolveApiErrorMessage,
} from "./apiError";
export { mediaUrl, toMaxQualityAvatarUrl } from "./media";
export { call, type CallOptions } from "./call";
export type { UserPlaylistRead } from "./endpoints/playlists";
export type {
  AccountConnection,
  AccountSession,
  AccountSessionsAnswer,
  ConnectionProvider,
} from "./endpoints/account";
export type {
  MyProfileAnswer,
  ProfileIdentityBody,
  ProfileLayoutBody,
  ProfileModuleCatalogueAnswer,
  ProfilePreviewsAnswer,
  ProfileViewAnswer,
} from "./endpoints/profile";

export type {
  SearchType,
  Cover,
  ApiCover,
  ApiTrack,
  TrackDetails as ApiTrackDetails,
  SearchArtistItem as ApiArtist,
  SearchAlbumItem as ApiAlbum,
  SearchPlaylistItem as ApiPlaylist,
  SearchResult as ApiSearchItem,
  SearchResponse,
  ArtistAlbum as ApiArtistAlbum,
  ArtistRelease as ApiArtistRelease,
  ArtistDetails as ApiArtistDetails,
  AlbumDetails as ApiAlbumDetails,
  CatalogPlaylistDetails as ApiCatalogPlaylistDetails,
  RadioTrack as ApiRadioTrack,
  RadioResponse,
  UserPlaylist as ApiUserPlaylist,
  UserPlaylistItem as ApiUserPlaylistItem,
  UserPlaylistDetails as ApiUserPlaylistDetails,
  LikedTracksPage as ApiLikedTracksPage,
  LyricsSyncLevel,
  LyricsCandidate,
  LyricsStreamEvent,
  ImportReview,
  ImportReviewDecision,
  ImportJob,
  PublicUser,
  UserProfile,
  UserPrivacySettings,
  AuthTokens,
  PlaybackContextType,
  PlaybackContext,
  RecordPlaybackEventRequest,
  PlaybackHistoryItem,
  PlaybackHistoryResponse,
  PopularTimeWindow,
  PopularTrackItem,
  PopularTracksResponse,
  PopularAlbumsResponse,
  MostSavedResponse,
  MostSavedType,
} from "../contracts";

export const api = {
  fetchEdgeKey(): Promise<EdgeKeyAnswer> {
    return request({
      method: "GET",
      path: "/v1/edge/key",
    }) as Promise<EdgeKeyAnswer>;
  },
  getProfileModule(ref: string, moduleId: string): Promise<ApiProfileModule> {
    return request({
      method: "GET",
      path: `/v1/profiles/${encodeURIComponent(ref)}/modules/${encodeURIComponent(moduleId)}`,
    }) as Promise<ApiProfileModule>;
  },
  getProfileModules(): Promise<{ items: ProfileModuleInfo[] }> {
    return request({
      method: "GET",
      path: "/v1/profile-modules",
    }) as Promise<{ items: ProfileModuleInfo[] }>;
  },
  searchQuoteTracks(
    query: string,
    signal?: AbortSignal,
  ): Promise<{ items: ApiProfileTrack[] }> {
    const params = new URLSearchParams({ q: query });
    return request({
      method: "GET",
      path: `/v1/me/profile/quote/tracks?${params}`,
      signal,
    }) as Promise<{ items: ApiProfileTrack[] }>;
  },
  getQuoteLines(
    trackId: string,
    signal?: AbortSignal,
  ): Promise<QuoteLinesResponse> {
    return request({
      method: "GET",
      path: `/v1/me/profile/quote/tracks/${encodeURIComponent(trackId)}/lines`,
      signal,
    }) as Promise<QuoteLinesResponse>;
  },
  saveProfileActivity(
    settings: ProfileActivitySettings,
  ): Promise<MyProfileResponse> {
    return request({
      method: "PUT",
      path: "/v1/me/profile/activity",
      body: JSON.stringify(settings),
    }) as Promise<MyProfileResponse>;
  },
  getMyPlan(): Promise<MyPlanResponse> {
    return request({
      method: "GET",
      path: "/v1/me/plan",
    }) as Promise<MyPlanResponse>;
  },
  ...authApi,
  ...accountApi,
  ...catalogApi,
  ...libraryApi,
  ...playlistsApi,
  ...importsApi,
  ...lyricsApi,
  ...historyApi,
  ...profileApi,
  getMyProfile(): Promise<MyProfileResponse> {
    return request({
      method: "GET",
      path: "/v1/me/profile",
    }) as Promise<MyProfileResponse>;
  },
  getProfile(ref: string): Promise<ProfileViewResponse> {
    return request({
      method: "GET",
      path: `/v1/profiles/${encodeURIComponent(ref)}`,
    }) as Promise<ProfileViewResponse>;
  },
  saveProfileLayout(body: ProfileLayoutBody): Promise<MyProfileResponse> {
    return request({
      method: "PUT",
      path: "/v1/me/profile/layout",
      body: JSON.stringify(body),
    }) as Promise<MyProfileResponse>;
  },
  saveProfileIdentity(input: ProfileIdentityInput): Promise<MyProfileResponse> {
    return request({
      method: "PATCH",
      path: "/v1/me/profile",
      body: JSON.stringify(input),
    }) as Promise<MyProfileResponse>;
  },
  createMediaUpload(
    kind: ProfileMediaKind,
    contentType: ProfileMediaContentType,
    size: number,
  ): Promise<ProfileMediaUpload> {
    return request({
      method: "POST",
      path: `/v1/me/media/${encodeURIComponent(kind)}/uploads`,
      body: JSON.stringify({ contentType, size }),
    }) as Promise<ProfileMediaUpload>;
  },
  finishMediaUpload(
    kind: ProfileMediaKind,
    uploadId: string,
    image?: ProfileMediaImage,
  ): Promise<{ url: string }> {
    return request({
      method: "POST",
      path: `/v1/me/media/${encodeURIComponent(kind)}/finish`,
      body: JSON.stringify(image ? { uploadId, image } : { uploadId }),
    }) as Promise<{ url: string }>;
  },
  removeMedia(kind: ProfileMediaKind): Promise<void> {
    return request({
      method: "DELETE",
      path: `/v1/me/media/${encodeURIComponent(kind)}`,
    }) as Promise<void>;
  },
};
