import type { UserPlaylist } from "@/shared/contracts";
import type {
  LayoutBody,
  MyProfileData,
  ProfileModule,
  ProfileModuleInfo,
  ProfileView,
  QuotableTrack,
  ShelfAlbum,
  LayoutModule,
} from "../model/modules";

export interface ProfileSource {
  local: boolean;
  getProfile(ref: string): Promise<ProfileView>;
  getProfileModuleCatalogue(): Promise<{ items: ProfileModuleInfo[] }>;
  getMyProfile(): Promise<MyProfileData>;
  getProfilePreviews(): Promise<{ items: ProfileModule[] }>;
  saveProfileLayout(body: LayoutBody): Promise<MyProfileData>;
  listPlaylists(): Promise<{ items: UserPlaylist[] }>;
  setPlaylistVisibility(id: string, isPublic: boolean): Promise<UserPlaylist>;
  uploadBanner(file: File): Promise<void>;
  removeBanner(): Promise<void>;
  tasteMock(): Promise<{ avatars: string[]; partner: string } | null>;
  previewModule(module: LayoutModule): Promise<ProfileModule | null>;
  listAlbums(): Promise<ShelfAlbum[]>;
  listQuotableTracks(): Promise<QuotableTrack[]>;
  reset?: () => void;
}
