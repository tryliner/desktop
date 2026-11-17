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

export interface ProfileLinks {
  telegram?: string;
  discord?: string;
}

export type ProfileNameFont =
  | "medeo"
  | "medeo-pixel"
  | "pixelify"
  | "playfair"
  | "barcode"
  | "broken-fax"
  | "comic";

/** discord-style profile colours: the card and its border fade from accent (bottom) to primary (top) */
export interface ProfileTheme {
  primary: string;
  accent: string;
}

export interface ProfileCard extends ProfilePerson {
  bannerUrl?: string | null;
  theme?: ProfileTheme | null;
  online?: boolean;
  nameFont?: ProfileNameFont;
  bio?: string | null;
  badge?: ReactNode;
  friends?: ProfileFriends;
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
  title: string;
  coverUrl: string;
  trackCount: number;
  durationMs: number;
}

export interface ProfileAlbum {
  title: string;
  artist: string;
  coverUrl: string;
}

export interface ProfileSticker {
  author: ProfilePerson;
  text: string;
  emoji?: string;
}

/** an api module the owner sees without data: nothing to show yet, or not readable this time */
export type ProfilePlaceholderType =
  | "top_tracks"
  | "top_artists"
  | "on_repeat"
  | "recent_tracks"
  | "pinned_playlists"
  | "taste_match"
  | "monthly_recap"
  | "shelf"
  | "lyric_quote";

/** a module card; `id` is the api module id (fixtures have none, their key is the kind) */
export type ProfileModule = { id?: string } & ProfileModuleBody;

type ProfileModuleBody =
  | {
      kind: "placeholder";
      type: ProfilePlaceholderType;
      state: "empty" | "unavailable";
    }
  | { kind: "top-tracks"; tracks: ProfileTrack[]; listenedMs: number }
  | { kind: "top-artists"; artists: ProfileArtist[] }
  | { kind: "pinned-playlists"; playlists: ProfilePlaylist[] }
  | { kind: "recent"; tracks: ProfileRecentTrack[] }
  | {
      kind: "on-repeat";
      track: ProfileTrack;
      playCount: number;
      /** plays per weekday, monday first */
      dailyPlays: number[];
    }
  | {
      kind: "taste-match";
      percent: number;
      sharedArtists: string[];
      avatarUrls: string[];
    }
  | {
      kind: "monthly-recap";
      month: string;
      minutes: number;
      track: ProfileTrack;
      trackPlays: number;
      /** absent when the month's plays name no artist with an id */
      artist?: ProfileArtist;
      artistPlays?: number;
    }
  | { kind: "lyric-quote"; track: ProfileTrack; line: string }
  | { kind: "shelf"; albums: ProfileAlbum[]; total: number }
  | {
      kind: "friends-wall";
      ownerName: string;
      total: number;
      stickers: ProfileSticker[];
    };
