import type {
  ArtistAlbum,
  ArtistDetails,
  ArtistDiscographyItem,
  ArtistDiscographyReleaseType,
  ArtistRelease,
} from "../types";
import { asArray, asRecord, findFirst, walkRecords } from "../json";
import { extractInnertubeContinuationToken } from "../catalog/continuation";
import { getPageType, getRuns, getText, yearFromRuns } from "./text";
import { coverFromThumbnail } from "./thumbnail";
import { hasExplicitBadge } from "./track";
import { mapInnertubeBrowseTracks, microformatCover } from "./collection";
import {
  isVerifiedArtist,
  parseMonthlyListenersCount,
} from "./monthlyListeners";

const LISTENERS_PATTERN =
  /[\d.,]+[KMBkmb]?\s*(?:monthly (?:audience|listeners)|слушателей за месяц|слухачів за місяць)/i;

function artistHeader(body: unknown) {
  return (
    findFirst(body, "musicImmersiveHeaderRenderer") ??
    findFirst(body, "musicVisualHeaderRenderer") ??
    findFirst(body, "musicHeaderRenderer") ??
    findFirst(body, "musicResponsiveHeaderRenderer")
  );
}

function parseMonthlyListeners(
  header: Record<string, unknown> | undefined,
): string | undefined {
  if (!header) return undefined;
  const direct = getText(header.monthlyListenerCount);
  if (direct) return direct;
  const label = asRecord(
    asRecord(asRecord(header.monthlyListenerCount)?.accessibility)
      ?.accessibilityData,
  )?.label;
  if (typeof label === "string" && label.trim()) return label.trim();
  return (
    getText(header.subtitle)?.match(LISTENERS_PATTERN)?.[0] ??
    getText(header.secondSubtitle)?.match(LISTENERS_PATTERN)?.[0]
  );
}

function parseSubscribers(
  header: Record<string, unknown> | undefined,
): number | undefined {
  const button = asRecord(
    asRecord(header?.subscriptionButton)?.subscribeButtonRenderer,
  );
  return parseMonthlyListenersCount(getText(button?.subscriberCountText));
}

function mapReleaseItem(raw: unknown): ArtistAlbum | null {
  const item = asRecord(asRecord(raw)?.musicTwoRowItemRenderer);
  const titleRun = getRuns(item?.title)[0];
  const endpoint =
    asRecord(asRecord(titleRun?.navigationEndpoint)?.browseEndpoint) ??
    asRecord(asRecord(item?.navigationEndpoint)?.browseEndpoint);
  const title = getText(item?.title);
  if (
    getPageType(endpoint) !== "MUSIC_PAGE_TYPE_ALBUM" ||
    typeof endpoint?.browseId !== "string" ||
    !title
  ) {
    return null;
  }
  const year = yearFromRuns(item?.subtitle);
  const cover = coverFromThumbnail(item?.thumbnailRenderer);
  return {
    id: endpoint.browseId,
    title,
    ...(year ? { year } : {}),
    ...(cover ? { cover } : {}),
    explicit: hasExplicitBadge(item),
  };
}

function releaseTypeOf(raw: unknown): ArtistRelease["releaseType"] {
  const item = asRecord(asRecord(raw)?.musicTwoRowItemRenderer);
  const first = getRuns(item?.subtitle)[0]?.text;
  return typeof first === "string" && first.trim().toLowerCase() === "ep"
    ? "ep"
    : "single";
}

type ReleaseShelf = "albums" | "singles";

interface ReleaseCarousel {
  kind: ReleaseShelf;
  carousel: Record<string, unknown>;
}

// the artist page's album and single carousels; other carousels are left out
function releaseCarousels(body: unknown): ReleaseCarousel[] {
  const found: ReleaseCarousel[] = [];
  walkRecords(body, (record) => {
    const carousel = asRecord(record.musicCarouselShelfRenderer);
    if (!carousel) return false;
    const header = asRecord(
      asRecord(carousel.header)?.musicCarouselShelfBasicHeaderRenderer,
    );
    const shelfTitle = getText(header?.title)?.toLowerCase();
    if (shelfTitle === "albums") found.push({ kind: "albums", carousel });
    else if (shelfTitle === "singles & eps")
      found.push({ kind: "singles", carousel });
    return true;
  });
  return found;
}

function mapArtistReleases(body: unknown): {
  albums: ArtistAlbum[];
  singles: ArtistRelease[];
} {
  const albums: ArtistAlbum[] = [];
  const singles: ArtistRelease[] = [];
  const seen = new Set<string>();
  for (const { kind, carousel } of releaseCarousels(body)) {
    for (const raw of asArray(carousel.contents)) {
      const release = mapReleaseItem(raw);
      if (!release || seen.has(release.id)) continue;
      seen.add(release.id);
      if (kind === "albums") albums.push(release);
      else singles.push({ ...release, releaseType: releaseTypeOf(raw) });
    }
  }
  return { albums, singles };
}

export function mapInnertubeArtistDetails(
  id: string,
  body: unknown,
): ArtistDetails | null {
  const header = artistHeader(body);
  const name = getText(header?.title);
  if (!name) return null;
  const monthlyListeners = parseMonthlyListeners(header);
  const followers = parseSubscribers(header);
  const bio = getText(header?.description)?.trim();
  const cover =
    microformatCover(body, true) ??
    coverFromThumbnail(header?.thumbnail, { isArtist: true });
  const releases = mapArtistReleases(body);
  return {
    type: "artist",
    id,
    name,
    verified: isVerifiedArtist(monthlyListeners),
    ...(cover ? { cover } : {}),
    ...(monthlyListeners ? { monthlyListeners } : {}),
    ...(followers !== undefined ? { followers } : {}),
    ...(bio ? { bio } : {}),
    tracks: mapInnertubeBrowseTracks(body, [{ id, name }]),
    albums: releases.albums,
    singles: releases.singles,
  };
}

export function getArtistTopSongsBrowse(
  body: unknown,
): { browseId: string; params?: string } | undefined {
  let found: { browseId: string; params?: string } | undefined;
  walkRecords(body, (record) => {
    if (found) return true;
    const shelf = asRecord(record.musicShelfRenderer);
    if (!shelf) return false;
    const titleRun = getRuns(shelf.title)[0];
    const endpoint =
      asRecord(asRecord(titleRun?.navigationEndpoint)?.browseEndpoint) ??
      asRecord(asRecord(shelf.bottomEndpoint)?.browseEndpoint);
    if (typeof endpoint?.browseId !== "string") return false;
    found = {
      browseId: endpoint.browseId,
      ...(typeof endpoint.params === "string"
        ? { params: endpoint.params }
        : {}),
    };
    return true;
  });
  return found;
}

export interface ArtistBrowse {
  browseId: string;
  params?: string;
}

/**
 * The discography pages behind the album and single carousels' "more" links:
 * the carousels only show the first releases, the page behind the link holds
 * all of them.
 */
export function getArtistDiscographyBrowses(
  body: unknown,
): Partial<Record<ReleaseShelf, ArtistBrowse>> {
  const found: Partial<Record<ReleaseShelf, ArtistBrowse>> = {};
  for (const { kind, carousel } of releaseCarousels(body)) {
    const header = asRecord(
      asRecord(carousel.header)?.musicCarouselShelfBasicHeaderRenderer,
    );
    const moreButton = asRecord(
      asRecord(header?.moreContentButton)?.buttonRenderer,
    );
    const endpoint =
      asRecord(
        asRecord(getRuns(header?.title)[0]?.navigationEndpoint)?.browseEndpoint,
      ) ?? asRecord(asRecord(moreButton?.navigationEndpoint)?.browseEndpoint);
    if (
      getPageType(endpoint) !== "MUSIC_PAGE_TYPE_ARTIST_DISCOGRAPHY" ||
      typeof endpoint?.browseId !== "string"
    ) {
      continue;
    }
    found[kind] ??= {
      browseId: endpoint.browseId,
      ...(typeof endpoint.params === "string"
        ? { params: endpoint.params }
        : {}),
    };
  }
  return found;
}

function discographyItems(body: unknown): unknown[] {
  const items: unknown[] = [];
  walkRecords(body, (record) => {
    const grid = asRecord(record.gridRenderer);
    if (grid) {
      items.push(...asArray(grid.items));
      return true;
    }
    const gridCont = asRecord(record.gridContinuation);
    if (gridCont) {
      items.push(...asArray(gridCont.items));
      return true;
    }
    const shelf = asRecord(record.musicShelfRenderer);
    if (shelf) {
      items.push(...asArray(shelf.contents));
      return true;
    }
    const shelfCont = asRecord(record.musicShelfContinuation);
    if (shelfCont) {
      items.push(...asArray(shelfCont.contents));
      return true;
    }
    const appendAction = asRecord(record.appendContinuationItemsAction);
    if (appendAction) {
      items.push(...asArray(appendAction.continuationItems));
      return true;
    }
    return false;
  });
  return items;
}

function discographyReleaseTypeOf(
  raw: unknown,
  shelfKind: ReleaseShelf,
): ArtistDiscographyReleaseType {
  const item = asRecord(asRecord(raw)?.musicTwoRowItemRenderer);
  const firstText = getRuns(item?.subtitle)[0]?.text;
  const first =
    typeof firstText === "string" ? firstText.trim().toLowerCase() : "";
  if (first === "ep") return "ep";
  if (first === "single") return "single";
  if (first === "album") return "album";
  return shelfKind === "albums" ? "album" : "single";
}

function mapResponsiveReleaseRow(
  raw: unknown,
  shelfKind: ReleaseShelf,
): ArtistDiscographyItem | null {
  const row = asRecord(asRecord(raw)?.musicResponsiveListItemRenderer);
  if (!row) return null;
  const endpoint = asRecord(asRecord(row.navigationEndpoint)?.browseEndpoint);
  if (
    getPageType(endpoint) !== "MUSIC_PAGE_TYPE_ALBUM" ||
    typeof endpoint?.browseId !== "string"
  ) {
    return null;
  }
  const cols = asArray(row.flexColumns);
  const firstCol = asRecord(
    asRecord(cols[0])?.musicResponsiveListItemFlexColumnRenderer,
  );
  const secondCol = asRecord(
    asRecord(cols[1])?.musicResponsiveListItemFlexColumnRenderer,
  );
  const title = getText(firstCol?.text);
  if (!title) return null;
  const year = yearFromRuns(secondCol?.text);
  const firstRunText = getRuns(secondCol?.text)[0]?.text;
  const firstRun =
    typeof firstRunText === "string" ? firstRunText.trim().toLowerCase() : "";
  const releaseType: ArtistDiscographyReleaseType =
    firstRun === "ep"
      ? "ep"
      : firstRun === "single"
        ? "single"
        : firstRun === "album"
          ? "album"
          : shelfKind === "albums"
            ? "album"
            : "single";
  const cover = coverFromThumbnail(row.thumbnail);
  return {
    id: endpoint.browseId,
    title,
    releaseType,
    ...(year ? { year, releaseDate: String(year) } : {}),
    ...(cover ? { cover } : {}),
    explicit: hasExplicitBadge(row),
  };
}

export interface DiscographyPageResult {
  items: ArtistDiscographyItem[];
  continuation?: string;
}

export function mapDiscographyPage(
  body: unknown,
  shelfKind: ReleaseShelf,
): DiscographyPageResult {
  const seen = new Set<string>();
  const items: ArtistDiscographyItem[] = [];
  for (const raw of discographyItems(body)) {
    const twoRow = mapReleaseItem(raw);
    if (twoRow) {
      if (seen.has(twoRow.id)) continue;
      seen.add(twoRow.id);
      items.push({
        ...twoRow,
        releaseType: discographyReleaseTypeOf(raw, shelfKind),
        ...(twoRow.year ? { releaseDate: String(twoRow.year) } : {}),
      });
      continue;
    }
    const row = mapResponsiveReleaseRow(raw, shelfKind);
    if (row && !seen.has(row.id)) {
      seen.add(row.id);
      items.push(row);
    }
  }
  return {
    items,
    continuation: extractInnertubeContinuationToken(body),
  };
}

/** Every album on an albums discography page, in the page's order. */
export function mapDiscographyAlbums(body: unknown): ArtistAlbum[] {
  const seen = new Set<string>();
  return discographyItems(body).flatMap((raw) => {
    const release = mapReleaseItem(raw);
    if (!release || seen.has(release.id)) return [];
    seen.add(release.id);
    return [release];
  });
}

/** Every single and EP on a singles discography page, in the page's order. */
export function mapDiscographySingles(body: unknown): ArtistRelease[] {
  const seen = new Set<string>();
  return discographyItems(body).flatMap((raw) => {
    const release = mapReleaseItem(raw);
    if (!release || seen.has(release.id)) return [];
    seen.add(release.id);
    return [{ ...release, releaseType: releaseTypeOf(raw) }];
  });
}
