export {
  api,
  mediaUrl,
  toMaxQualityAvatarUrl,
  ApiError,
  resolveApiErrorMessage,
} from "./api";
export type {
  PublicPlaylistSearchItem,
  PublicProfileSearchItem,
  HiddenItem,
  HiddenKind,
  WaveBatch,
  WaveDiscovery,
  WaveOptions,
  WaveStyle,
} from "./api";
export { DEFAULT_PRIMARY_API, getApiBaseUrl } from "./baseUrl";
export { initEdgeKey } from "./edgeKey";
export {
  HumanCheckCancelledError,
  humanCheckOrigin,
  humanCheckPageUrl,
  setHumanCheckPrompt,
  type HumanCheckAction,
  type HumanCheckMode,
  type HumanCheckRequest,
} from "./humanCheck";
export type {
  SearchType,
  ApiCover,
  ApiTrack,
  ApiArtist,
  ApiAlbum,
  ApiPlaylist,
  ApiSearchItem,
  SearchResponse,
  ApiTrackDetails,
  ApiRadioTrack,
  RadioResponse,
  ApiAlbumDetails,
  ApiArtistAlbum,
  ApiArtistRelease,
  ApiArtistDetails,
  ArtistDiscographyReleaseType,
  ArtistDiscographyItem,
  ApiArtistDiscographyDetails,
  ArtistDiscographyOptions,
  ApiCatalogPlaylistDetails,
  ApiUserPlaylist,
  ApiUserPlaylistItem,
  ApiUserPlaylistDetails,
  ApiLikedTracksPage,
  LyricsSyncLevel,
  LyricsCandidate,
  LyricsStreamEvent,
  ImportJob,
  ImportReview,
  ImportReviewDecision,
  PlaybackContextType,
  PlaybackContext,
  RecordPlaybackEventRequest,
  PlaybackHistoryItem,
  PlaybackHistoryResponse,
  PopularTimeWindow,
  PopularTrackItem,
  PopularTracksResponse,
} from "./api";

export type {
  PublicUser,
  UserProfile,
  UserPrivacySettings,
  MyProfileResponse,
  ProfileDiscord,
  ProfileIdentityFields,
  ProfileIdentityInput,
  ProfileMediaContentType,
  ProfileMediaKind,
  ApiProfileModule,
  ApiProfileTrack,
  ApiProfileCover,
  ProfileLayout,
  ProfileModuleInfo,
  ProfileModuleType,
  ProfileLayoutModule,
  ProfileLayoutEntry,
  ProfileLayoutBody,
  ProfileModuleVisibility,
  ProfileViewResponse,
} from "@/shared/contracts";

export type {
  MyProfileAnswer,
  ProfileIdentityBody,
  ProfileLayoutBody as ProfileLayoutRequestBody,
  ProfileModuleCatalogueAnswer,
  ProfileViewAnswer,
} from "./api";

export type {
  AccountConnection,
  AccountSession,
  AccountSessionsAnswer,
  ConnectionProvider,
} from "./api";

export {
  getAuthSession,
  setAuthSession,
  getSessionExpiryMs,
  refreshAuthSession,
  clearAuthSession,
  type AuthUser,
  type AuthTokens,
} from "./auth-session";

export { toClientTrack, toContractTrack } from "./track";

export {
  registerLocalImportHandler,
  LOCAL_IMPORT_PREFIX,
  type LocalImportHandler,
} from "./localImports";
export { registerSignOutTask, runSignOutTasks } from "./signOutTasks";
