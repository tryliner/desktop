import type { PublicUser } from "./auth";

export interface UserPrivacySettings {
  showHistory: boolean;
  showLikedTracks: boolean;
  participateLeaderboards: boolean;
}

export interface UserProfile extends PublicUser {
  followersCount: number;
  followingCount: number;
  isFollowing?: boolean;
  createdAt: string;
  privacy?: UserPrivacySettings;
}
