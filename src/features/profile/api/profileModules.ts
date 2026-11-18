import type {
  ApiProfileModule,
  ApiProfileTrack,
  ProfileLayoutBody,
  ProfileLayout,
  ProfileLayoutEntry,
  ProfileLayoutModule,
  ProfileModuleType,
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
  };
}

/** one api card as the desktop module it renders as; empty and unavailable become placeholders */
export function moduleFromApi(module: ApiProfileModule): ProfileModule {
  const id = module.id;
  if (module.state !== "ready") {
    return { id, kind: "placeholder", type: module.type, state: module.state };
  }
  switch (module.type) {
    case "top_tracks":
      return {
        id,
        kind: "top-tracks",
        tracks: module.data.items.map((item) => trackOf(item.track)),
        listenedMs: module.data.listenedMs,
      };
    case "top_artists":
      return {
        id,
        kind: "top-artists",
        artists: module.data.items.map((item) => ({
          name: item.artist.name,
          imageUrl: item.cover?.url ?? "",
        })),
      };
    case "recent_tracks":
      return {
        id,
        kind: "recent",
        tracks: module.data.items.map((item) => ({
          ...trackOf(item.track),
          playedAt: Date.parse(item.playedAt),
        })),
      };
    case "pinned_playlists":
      return {
        id,
        kind: "pinned-playlists",
        playlists: module.data.items.map((playlist) => ({
          title: playlist.title,
          coverUrl: playlist.coverUrls[0] ?? "",
          trackCount: playlist.trackCount,
          durationMs: playlist.durationMs,
        })),
      };
    case "shelf":
      return {
        id,
        kind: "shelf",
        total: module.data.total,
        albums: module.data.items.map(({ album }) => ({
          title: album.title,
          artist: album.author ?? "",
          coverUrl: album.cover?.url ?? "",
        })),
      };
  }
}

export const MIN_PINNED_PLAYLISTS = 2;

/**
 * Whether a module with these settings may be shown: pinned playlists need at least two playlists
 * (the api refuses showing them before, `MODULE_NOT_SET_UP`).
 */
export function isSetUp(
  type: ProfileModuleType,
  settings: Record<string, unknown>,
): boolean {
  if (type === "pinned_playlists") {
    return (
      Array.isArray(settings.playlistIds) &&
      settings.playlistIds.length >= MIN_PINNED_PLAYLISTS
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
