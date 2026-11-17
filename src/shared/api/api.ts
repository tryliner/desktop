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
  ProfileModuleInfo,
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
  LeaderboardResponse,
  LeaderboardEntry,
  LeaderboardPeriod,
  LeaderboardType,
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
};
