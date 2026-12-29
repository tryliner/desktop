import { getText } from "@liner/ytmusic";
import { asArray, asRecord, walkRecords } from "@/shared/utils/json";
import { isYoutubeSignedIn } from "../auth/youtubeAuthSession";
import { postInnertube } from "../innertube/innertubeClient";
import { TV_ACCOUNT_PROFILE } from "../innertube/playbackProfiles";
import { mapResponsiveListItem, mapTwoRowItem } from "./accountHomeFeedItems";
import { mapTvHomeTile } from "./accountHomeFeedTvTile";
import {
  homeFeedItemKey,
  type YoutubeHomeFeedItem,
  type YoutubeHomeFeedShelf,
} from "./accountHomeFeedTypes";

export type { YoutubeHomeFeedItem, YoutubeHomeFeedShelf };

const HOME_BROWSE_ID = "FEmusic_home";
const DEFAULT_FEED_LIMIT = 24;

function mapItem(raw: unknown): YoutubeHomeFeedItem | null {
  return mapTwoRowItem(raw) ?? mapResponsiveListItem(raw) ?? mapTvHomeTile(raw);
}

function mapUniqueItems(rawItems: unknown[]): YoutubeHomeFeedItem[] {
  const seen = new Set<string>();
  const items: YoutubeHomeFeedItem[] = [];
  for (const raw of rawItems) {
    const mapped = mapItem(raw);
    if (!mapped) continue;
    const key = homeFeedItemKey(mapped);
    if (seen.has(key)) continue;
    seen.add(key);
    items.push(mapped);
  }
  return items;
}

function tvShelfTitle(shelf: Record<string, unknown>): string {
  const header = asRecord(shelf.headerRenderer);
  return (
    getText(shelf.title) ??
    getText(asRecord(header?.shelfHeaderRenderer)?.title) ??
    getText(asRecord(header?.tvSurfaceHeaderRenderer)?.title) ??
    ""
  );
}

function tvShelfItems(shelf: Record<string, unknown>): unknown[] {
  const content = asRecord(shelf.content);
  const horizontal = asArray(asRecord(content?.horizontalListRenderer)?.items);
  if (horizontal.length > 0) return horizontal;
  return asArray(asRecord(content?.gridRenderer)?.items);
}

export function parseYoutubeHomeFeed(body: unknown): YoutubeHomeFeedShelf[] {
  const shelves: YoutubeHomeFeedShelf[] = [];
  walkRecords(body, (record) => {
    const carousel = asRecord(record.musicCarouselShelfRenderer);
    if (carousel) {
      const header = asRecord(
        asRecord(carousel.header)?.musicCarouselShelfBasicHeaderRenderer,
      );
      const items = mapUniqueItems(asArray(carousel.contents));
      if (items.length > 0) {
        shelves.push({ title: getText(header?.title) ?? "", items });
      }
      return true;
    }

    const musicShelf = asRecord(record.musicShelfRenderer);
    if (musicShelf) {
      const items = mapUniqueItems(asArray(musicShelf.contents));
      if (items.length > 0) {
        shelves.push({ title: getText(musicShelf.title) ?? "", items });
      }
      return true;
    }

    const tvShelf = asRecord(record.shelfRenderer);
    if (tvShelf) {
      const rawItems = tvShelfItems(tvShelf);
      if (rawItems.length === 0) return false;
      const items = mapUniqueItems(rawItems);
      if (items.length > 0) {
        shelves.push({ title: tvShelfTitle(tvShelf), items });
      }
      return true;
    }

    return false;
  });
  return shelves;
}

export function flattenYoutubeHomeFeed(
  shelves: readonly YoutubeHomeFeedShelf[],
  limit = DEFAULT_FEED_LIMIT,
): YoutubeHomeFeedItem[] {
  const seen = new Set<string>();
  const items: YoutubeHomeFeedItem[] = [];
  for (const shelf of shelves) {
    for (const item of shelf.items) {
      const key = homeFeedItemKey(item);
      if (seen.has(key)) continue;
      seen.add(key);
      items.push(item);
      if (items.length >= limit) return items;
    }
  }
  return items;
}

export async function fetchYoutubeAccountHomeFeed(
  signal?: AbortSignal,
): Promise<YoutubeHomeFeedShelf[]> {
  if (!isYoutubeSignedIn()) return [];
  try {
    const body = await postInnertube(
      "browse",
      { browseId: HOME_BROWSE_ID },
      { profile: TV_ACCOUNT_PROFILE, signal },
    );
    return parseYoutubeHomeFeed(body);
  } catch {
    return [];
  }
}
