import type { ReactNode } from "react";
import type { PublicUser } from "@/entities/user";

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
  coverUrl: string;
}

export interface ProfileRecentTrack extends ProfileTrack {
  playedAt: number;
}

export interface ProfileArtist {
  name: string;
  imageUrl: string;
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

export type ProfileModule =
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
      artist: ProfileArtist;
      artistPlays: number;
    }
  | { kind: "lyric-quote"; track: ProfileTrack; line: string }
  | { kind: "shelf"; albums: ProfileAlbum[]; total: number }
  | {
      kind: "friends-wall";
      ownerName: string;
      total: number;
      stickers: ProfileSticker[];
    };
