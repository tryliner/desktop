import type { LayoutModule } from "./modules";

export type { ModuleType } from "./modules";
import type { ModuleType } from "./modules";
export type ModuleVisibility = LayoutModule["visibility"];
export type { ModuleSettingInfo } from "./modules";

export interface ModuleSize {
  w: 1 | 2;
  h: 1 | 2;
}

export interface GridBox {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface DraftCard extends GridBox {
  key: string;
  id?: string;
  type: ModuleType;
  visibility: ModuleVisibility;
  settings: Record<string, unknown>;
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
  isPublic: boolean;
}
