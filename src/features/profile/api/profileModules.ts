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

/** the people whose avatars a taste match card shows */
export interface ModuleContext {
  ownerAvatarUrl?: string | null;
  viewerAvatarUrl?: string | null;
}

function trackOf(track: ApiProfileTrack): ProfileTrack {
  return {
    title: track.title,
    artist: track.artists.map((artist) => artist.name).join(", "),
    coverUrl: track.cover?.url ?? "",
  };
}

/** plays per weekday, monday first, from the api's last seven utc days */
export function weekdayPlays(
  days: { date: string; plays: number }[],
): number[] {
  const plays = Array.from({ length: 7 }, () => 0);
  for (const day of days) {
    const time = Date.parse(`${day.date}T00:00:00Z`);
    if (Number.isNaN(time)) continue;
    // getUTCDay counts from sunday; the card starts on monday
    const weekday = (new Date(time).getUTCDay() + 6) % 7;
    plays[weekday] += day.plays;
  }
  return plays;
}

/** one api card as the desktop module it renders as; empty and unavailable become placeholders */
export function moduleFromApi(
  module: ApiProfileModule,
  context: ModuleContext = {},
): ProfileModule {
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
    case "on_repeat":
      return {
        id,
        kind: "on-repeat",
        track: trackOf(module.data.track),
        playCount: module.data.plays,
        dailyPlays: weekdayPlays(module.data.days),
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
    case "taste_match":
      return {
        id,
        kind: "taste-match",
        percent: module.data.percent,
        sharedArtists: module.data.sharedArtists.map((artist) => artist.name),
        avatarUrls: [context.viewerAvatarUrl, context.ownerAvatarUrl].filter(
          (url): url is string => Boolean(url),
        ),
      };
    case "monthly_recap": {
      const { artist } = module.data;
      return {
        id,
        kind: "monthly-recap",
        month: module.data.month,
        minutes: Math.round(module.data.listenedMs / 60_000),
        track: trackOf(module.data.track.track),
        trackPlays: module.data.track.plays,
        ...(artist
          ? {
              artist: {
                name: artist.artist.name,
                imageUrl: artist.cover?.url ?? "",
              },
              artistPlays: artist.plays,
            }
          : {}),
      };
    }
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
    case "lyric_quote":
      return {
        id,
        kind: "lyric-quote",
        track: trackOf(module.data.track),
        line: module.data.line,
      };
  }
}

/** what a layout save changes besides the order: module settings, and modules to remove */
export interface LayoutChanges {
  settings?: Map<string, Record<string, unknown>>;
  removed?: Set<string>;
}

const NEW_MODULE_PREFIX = "new:";

/**
 * The layout key of a module added on the desktop and not saved yet: the api gives it an id on
 * save, until then the key carries its type.
 */
export function newModuleKey(type: ProfileModuleType, n: number): string {
  return `${NEW_MODULE_PREFIX}${type}:${n}`;
}

/** whether a layout key is a module not saved yet (see {@link newModuleKey}) */
export function isNewModuleKey(key: string): boolean {
  return key.startsWith(NEW_MODULE_PREFIX);
}

function typeOfNewKey(key: string): ProfileModuleType | null {
  if (!isNewModuleKey(key)) return null;
  const type = key.slice(NEW_MODULE_PREFIX.length).split(":")[0];
  return (type as ProfileModuleType) || null;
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
 * hidden section, sent as they are (the server keeps each module's visibility and settings); a
 * module added on the desktop goes without an id and gets one from the save. A
 * stored module the columns do not hold stays at the bottom of the column it was in, so nothing is
 * removed by accident; only the ids in `removed` are left out. `settings` are sent for the modules
 * they name (the server merges them over the current ones and checks them).
 */
export function layoutBody(
  layout: ModuleLayout,
  stored: ProfileLayout<ProfileLayoutModule>,
  revision: number,
  changes: LayoutChanges = {},
): ProfileLayoutBody {
  const { settings = new Map(), removed = new Set<string>() } = changes;
  const byId = new Map<string, ProfileLayoutModule>();
  for (const module of [...stored.columns.flat(), ...stored.hidden.flat()]) {
    byId.set(module.id, module);
  }
  const placed = new Set<string>();
  const entries = (ids: string[] | undefined): ProfileLayoutEntry[] =>
    (ids ?? []).flatMap((id): ProfileLayoutEntry[] => {
      // a module added here and not saved yet: sent without an id, the api makes one
      const added = typeOfNewKey(id);
      if (added && !placed.has(id)) {
        placed.add(id);
        return [{ type: added }];
      }
      const module = byId.get(id);
      if (!module || placed.has(id) || removed.has(id)) return [];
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
        if (placed.has(module.id) || removed.has(module.id)) continue;
        placed.add(module.id);
        into[index]?.push({ id: module.id, type: module.type });
      }
    });
  keep(stored.columns, columns);
  keep(stored.hidden, hidden);
  return { revision, columns, hidden };
}
