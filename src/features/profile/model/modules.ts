import type {
  Cover,
  LayoutModule as ApiLayoutModule,
  MyProfile,
  ProfileModule as ApiProfileModule,
  ProfileModuleInfo as ApiModuleInfo,
  ProfileView as ApiProfileView,
  Track,
} from "@/shared/contracts";

type Visibility = ApiLayoutModule["visibility"];

interface Placement {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  visibility?: Visibility;
}

export interface GenreStat {
  name: string;
  plays: number;
}

export interface MonthlyRecap {
  month: string;
  minutes: number;
  genre: string;
  track: { track: Track; plays: number };
  artist: { name: string; cover: Cover | null; plays: number };
}

export interface ShelfAlbum {
  id: string;
  title: string;
  artist: string;
  coverUrl: string;
}

export interface WallSticker {
  id: string;
  author: { name: string; avatarUrl: string | null };
  text: string;
  emoji: string | null;
}

type LocalModuleData =
  | {
      type: "top_genres";
      state: "ready";
      data: { range: "week" | "month" | "all"; items: GenreStat[] };
    }
  | { type: "monthly_recap"; state: "ready"; data: MonthlyRecap }
  | {
      type: "lyric_quote";
      state: "ready";
      data: { track: Track; line: string };
    }
  | {
      type: "shelf";
      state: "ready";
      data: { items: ShelfAlbum[]; total: number };
    }
  | {
      type: "friends_wall";
      state: "ready";
      data: { ownerName: string; total: number; stickers: WallSticker[] };
    };

export type LocalModuleType = LocalModuleData["type"];

export type ProfileModule =
  | ApiProfileModule
  | (Placement & LocalModuleData)
  | (Placement & {
      type: LocalModuleType;
      state: "empty" | "unavailable";
    });

export type ReadyModule = Extract<ProfileModule, { state: "ready" }>;

export type ModuleType = ProfileModule["type"];

export type LayoutModule =
  | ApiLayoutModule
  | (Required<Placement> & {
      type: LocalModuleType;
      settings: Record<string, unknown>;
    });

export type ModuleSettingInfo =
  | ApiModuleInfo["settings"][number]
  | { name: string; kind: "toggle"; default: boolean }
  | { name: string; kind: "choice"; values: string[]; default: string }
  | { name: string; kind: "albums"; max: number; default: string[] }
  | {
      name: string;
      kind: "quote";
      default: { trackIndex: number; line: string } | null;
    }
  | { name: string; kind: "month"; default: null };

export type ProfileModuleInfo = Omit<ApiModuleInfo, "type" | "settings"> & {
  type: ModuleType;
  settings: ModuleSettingInfo[];
};

export interface QuotableTrack {
  id: string;
  title: string;
  artist: string;
  coverUrl: string;
  lines: string[];
}

export type ProfileView = Omit<ApiProfileView, "modules"> & {
  modules: ProfileModule[];
};

export type MyProfileData = Omit<MyProfile, "modules"> & {
  modules: LayoutModule[];
};

export interface LayoutEntry {
  id?: string;
  type: ModuleType;
  x: number;
  y: number;
  w?: number;
  h?: number;
  visibility?: Visibility;
  settings?: Record<string, unknown>;
}

export interface LayoutBody {
  revision: number;
  modules: LayoutEntry[];
}
