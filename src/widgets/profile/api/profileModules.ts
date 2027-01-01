import {
  toClientTrack,
  type ApiProfileCover,
  type ApiProfileModule,
  type ApiProfileTrack,
  type ProfileLayoutBody,
  type ProfileLayout,
  type ProfileLayoutEntry,
  type ProfileLayoutModule,
  type ProfileModuleType,
} from "@/shared/api";
import { MODULE_COLUMNS, type ModuleLayout } from "../lib/moduleLayout";
import type { ProfileModule, ProfileTrack } from "../model/types";

// the api lays the profile out the way the desktop draws it: two columns of whole-width cards and
// a hidden section of two more columns only the owner sees, each listed top to bottom

function trackOf(track: ApiProfileTrack): ProfileTrack {
  return {
    title: track.title,
    artist: track.artists.map((artist) => artist.name).join(", "),
    coverUrl: track.cover?.url ?? "",
    playable: toClientTrack(track),
  };
}

/** one api card as the desktop module it renders as; empty and unavailable become placeholders */
export function moduleFromApi(module: ApiProfileModule): ProfileModule {
  if (!module) {
    return {
      id: "unknown",
      kind: "placeholder",
      type: "saved",
      state: "empty",
    };
  }
  const id = module.id ?? module.type;
  const isSavedAlias =
    (module.type as string) === "shelf" ||
    (module.type as string) === "saved_albums";
  const normalizedType = isSavedAlias ? "saved" : module.type;

  if (module.state !== "ready") {
    return {
      id,
      kind: "placeholder",
      type: normalizedType,
      state: module.state,
    };
  }
  switch (module.type) {
    case "top_tracks":
      return {
        id,
        kind: "top-tracks",
        tracks: (module.data.items ?? []).map((item) => trackOf(item.track)),
        listenedMs: module.data.listenedMs,
        range: module.data.range,
      };
    case "top_artists":
      return {
        id,
        kind: "top-artists",
        range: module.data.range,
        artists: (module.data.items ?? []).map((item) => ({
          ...(item.artist.id ? { id: item.artist.id } : {}),
          name: item.artist.name,
          imageUrl: item.cover?.url ?? "",
        })),
      };
    case "recent_tracks":
      return {
        id,
        kind: "recent",
        tracks: (module.data.items ?? []).map((item) => ({
          ...trackOf(item.track),
          playedAt: Date.parse(item.playedAt),
        })),
      };
    case "pinned_playlists":
      return {
        id,
        kind: "pinned-playlists",
        playlists: (module.data.items ?? []).map((playlist) => ({
          id: playlist.id,
          title: playlist.title,
          coverUrl: playlist.coverUrls[0] ?? "",
          trackCount: playlist.trackCount,
          durationMs: playlist.durationMs,
        })),
      };
    case "saved":
    case "saved_albums":
    case "shelf": {
      const data = module.data as {
        total: number;
        items: {
          id: string;
          album: { title: string; author?: string; cover?: ApiProfileCover };
        }[];
      };
      return {
        id,
        kind: "saved-albums",
        total: data.total,
        albums: (data.items ?? []).map(({ id: albumId, album }) => ({
          id: albumId,
          title: album?.title ?? "",
          artist: album?.author ?? "",
          coverUrl: album?.cover?.url ?? "",
        })),
      };
    }
    case "now_playing":
      return { id, kind: "now-playing" };
    default:
      return {
        id,
        kind: "placeholder",
        type: normalizedType,
        state: "empty",
      };
  }
}

export const MIN_PINNED_PLAYLISTS = 2;
export const MAX_PINNED_PLAYLISTS = 4;
export const MIN_SAVED_ALBUMS = 1;
export const MAX_SAVED_ALBUMS = 4;
export const MIN_SHELF_ALBUMS = MIN_SAVED_ALBUMS;
export const MAX_SHELF_ALBUMS = MAX_SAVED_ALBUMS;

/**
 * Whether a module is empty / without data. An empty module cannot be shown on the profile.
 */
export function isModuleEmpty(module?: ProfileModule | null): boolean {
  if (!module) return true;
  if (module.kind === "placeholder") return true;
  switch (module.kind) {
    case "top-tracks":
      return module.tracks.length === 0;
    case "top-artists":
      return module.artists.length === 0;
    case "pinned-playlists":
      return module.playlists.length === 0;
    case "recent":
      return module.tracks.length === 0;
    case "saved-albums":
      return module.albums.length === 0;
    default:
      return false;
  }
}

/**
 * Whether a module with these settings may be shown: pinned playlists need at least one playlist
 * (unpinning a private one may leave 1 or 3), saved albums need at least one album (the api refuses showing them before, `MODULE_NOT_SET_UP`).
 */
export function isSetUp(
  type: ProfileModuleType,
  settings: Record<string, unknown>,
): boolean {
  if (type === "pinned_playlists") {
    const len = Array.isArray(settings.playlistIds)
      ? settings.playlistIds.length
      : 0;
    return len > 0;
  }
  if (
    type === "saved" ||
    type === "saved_albums" ||
    (type as string) === "shelf"
  ) {
    return (
      Array.isArray(settings.albumIds) &&
      settings.albumIds.length >= MIN_SAVED_ALBUMS
    );
  }
  return true;
}
/**
 * The desktop's columns of module ids for a profile view: the two columns of the profile, then the
 * two of the hidden section (empty for a visitor, who never gets one).
 */
export function layoutFromView(view: {
  columns: { id: string }[][];
  hidden?: { id: string }[][];
}): ModuleLayout {
  const ids = (columns: { id: string }[][] | undefined) =>
    Array.from(
      { length: MODULE_COLUMNS },
      (_, index) => columns?.[index]?.map((module) => module.id) ?? [],
    );
  return [...ids(view.columns), ...ids(view.hidden)];
}

/**
 * The layout save for desktop columns: the first two are the profile's columns, the rest its
 * hidden section, sent as they are (the server keeps each module's visibility and settings). A
 * stored module the columns do not hold stays at the bottom of the column it was in. `settings`
 * are sent for the modules they name (the server merges them over the current ones and checks
 * them).
 */
export function layoutBody(
  layout: ModuleLayout,
  stored: ProfileLayout<ProfileLayoutModule>,
  revision: number,
  settings: Map<string, Record<string, unknown>> = new Map(),
): ProfileLayoutBody {
  const byId = new Map<string, ProfileLayoutModule>();
  for (const module of [...stored.columns.flat(), ...stored.hidden.flat()]) {
    byId.set(module.id, module);
  }
  const placed = new Set<string>();
  const entries = (ids: string[] | undefined): ProfileLayoutEntry[] =>
    (ids ?? []).flatMap((id): ProfileLayoutEntry[] => {
      const module = byId.get(id);
      if (!module || placed.has(id)) return [];
      placed.add(id);
      const given = settings.get(id);
      return [{ id, type: module.type, ...(given ? { settings: given } : {}) }];
    });
  const columns = Array.from({ length: MODULE_COLUMNS }, (_, index) =>
    entries(layout[index]),
  );
  const hidden = Array.from({ length: MODULE_COLUMNS }, (_, index) =>
    entries(layout[MODULE_COLUMNS + index]),
  );
  const keep = (from: ProfileLayoutModule[][], into: typeof columns) =>
    from.forEach((column, index) => {
      for (const module of column) {
        if (placed.has(module.id)) continue;
        placed.add(module.id);
        into[index]?.push({ id: module.id, type: module.type });
      }
    });
  keep(stored.columns, columns);
  keep(stored.hidden, hidden);
  return { revision, columns, hidden };
}
