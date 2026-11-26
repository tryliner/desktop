import type { ReactNode } from "react";
import type { PublicUser } from "@/entities/user";
import type { Track } from "@/shared/types";

export type ProfilePerson = Pick<
  PublicUser,
  "displayName" | "username" | "avatarUrl"
>;

export interface ProfileFriends {
  count: number;
  online: number;
  preview: ProfilePerson[];
}

export type ProfileRange = "week" | "month" | "all";

export type ProfileFriendship =
  | { status: "none"; onAdd: () => void }
  | { status: "sent"; onCancel: () => void }
  | { status: "received"; onAccept: () => void; onDecline: () => void }
  | { status: "friends"; since?: string; onRemove: () => void };

export interface ProfileLinks {
  discord?: string;
}

export interface ProfileCard extends ProfilePerson {
  /** whose profile it is, for what they listen to now (a visitor's view only) */
  userId?: string;
  /** the signed-in user's own profile: online and now playing come from this desktop, not the socket */
  live?: "own";
  bio?: string | null;
  badge?: ReactNode;
  links?: ProfileLinks;
  modules?: ProfileModule[];
  moduleLayout?: string[][];
}

export interface ProfileTrack {
  title: string;
  artist: string;
  coverUrl?: string;
  playable?: Track;
}

export interface ProfileRecentTrack extends ProfileTrack {
  playedAt: number;
}

export interface ProfileArtist {
  id?: string;
  name: string;
  imageUrl?: string;
}

export interface ProfilePlaylist {
  id?: string;
  title: string;
  coverUrl: string;
  trackCount: number;
  durationMs: number;
}

export interface ProfileAlbum {
  id?: string;
  title: string;
  artist: string;
  coverUrl: string;
}

/** an api module the owner sees without data: nothing to show yet, or not readable this time */
export type ProfilePlaceholderType =
  | "top_tracks"
  | "top_artists"
  | "recent_tracks"
  | "pinned_playlists"
  | "saved"
  | "saved_albums"
  | "shelf"
  | "now_playing";

/** a module card; `id` is the api module id (fixtures have none, their key is the kind) */
export type ProfileModule = { id?: string } & ProfileModuleBody;

type ProfileModuleBody =
  | {
      kind: "placeholder";
      type: ProfilePlaceholderType;
      state: "empty" | "unavailable";
    }
  | {
      kind: "top-tracks";
      tracks: ProfileTrack[];
      listenedMs: number;
      range?: ProfileRange;
    }
  | { kind: "top-artists"; artists: ProfileArtist[]; range?: ProfileRange }
  | { kind: "pinned-playlists"; playlists: ProfilePlaylist[] }
  | { kind: "recent"; tracks: ProfileRecentTrack[] }
  | { kind: "saved-albums"; albums: ProfileAlbum[]; total: number }
  /** filled live over the socket, see NowPlayingModule */
  | { kind: "now-playing" };
