import { useEffect } from "react";
import {
  api,
  getAuthSession,
  mediaUrl,
  toMaxQualityAvatarUrl,
} from "@/shared/api";
import type {
  ArtistSnapshotInput,
  CollectionSnapshotInput,
} from "@/shared/contracts";
import { onLibraryChanged } from "@/shared/cache/libraryCache";
import { readScreenCache, writeScreenCache } from "@/shared/cache/screenCache";
import {
  freshFor,
  revalidateResource,
  useCachedResource,
} from "@/shared/cache/useCachedResource";
import { useSessionOwner } from "@/features/home/hooks/sessionAwareLoad";
import type { LibraryItemViewModel } from "../types";

export type EntityType = "album" | "artist" | "playlist";

const EMPTY_ITEMS: LibraryItemViewModel[] = [];
const SAVED_ITEMS_POLICY = { isFresh: freshFor(5 * 60_000) };

function hrefOf(type: EntityType, id: string): string {
  const encoded = encodeURIComponent(id);
  return type === "artist"
    ? `/artist?id=${encoded}`
    : `/collection?type=${type}&id=${encoded}`;
}

function savedArtist(
  id: string,
  snapshot: ArtistSnapshotInput | null | undefined,
  savedAt: string,
): LibraryItemViewModel {
  const cover = snapshot?.cover;
  return {
    id,
    title: snapshot?.name ?? id,
    subtitle: "Artist",
    imageUrl: cover ? toMaxQualityAvatarUrl(mediaUrl(cover.url)) : "",
    kind: "artist",
    href: hrefOf("artist", id),
    addedAt: savedAt,
    isOwned: false,
  };
}

function savedCollection(
  type: "album" | "playlist",
  id: string,
  snapshot: CollectionSnapshotInput | null | undefined,
  savedAt: string,
): LibraryItemViewModel {
  const tracks = snapshot?.trackCount
    ? `${snapshot.trackCount} tracks`
    : undefined;
  return {
    id,
    title: snapshot?.title ?? id,
    subtitle:
      type === "playlist"
        ? snapshot?.author || tracks || "Playlist"
        : [snapshot?.author, tracks].filter(Boolean).join(" • "),
    imageUrl: snapshot?.cover ? mediaUrl(snapshot.cover.url) : "",
    kind: type,
    href: hrefOf(type, id),
    addedAt: savedAt,
    trackCount: snapshot?.trackCount,
    isOwned: false,
  };
}

async function loadSavedItems(
  type: EntityType,
): Promise<LibraryItemViewModel[]> {
  if (type === "artist") {
    const response = await api.listSavedCollections("artists");
    return response.items.map((entry) =>
      savedArtist(entry.id, entry.snapshot, entry.savedAt),
    );
  }
  const response = await api.listSavedCollections(
    type === "album" ? "albums" : "playlists",
  );
  return response.items.map((entry) =>
    savedCollection(type, entry.id, entry.snapshot, entry.savedAt),
  );
}

function savedItemsKey(type: EntityType, owner: string): string {
  return `library:saved:${type}:${owner}`;
}

function currentSavedItems(type: EntityType) {
  const owner = getAuthSession()?.user?.id;
  if (!owner) return null;
  const key = savedItemsKey(type, owner);
  return { key, items: readScreenCache<LibraryItemViewModel[]>(key)?.data };
}

export type SavedItemInput =
  | { type: "artist"; id: string; snapshot: ArtistSnapshotInput }
  | {
      type: "album" | "playlist";
      id: string;
      snapshot: CollectionSnapshotInput;
    };

export function rememberSavedItem(input: SavedItemInput) {
  const current = currentSavedItems(input.type);
  if (!current) return;
  const savedAt = new Date().toISOString();
  const item =
    input.type === "artist"
      ? savedArtist(input.id, input.snapshot, savedAt)
      : savedCollection(input.type, input.id, input.snapshot, savedAt);
  const rest = (current.items ?? []).filter((entry) => entry.id !== input.id);
  writeScreenCache(current.key, [item, ...rest]);
}

export function forgetSavedItem(type: EntityType, id: string) {
  const current = currentSavedItems(type);
  if (!current?.items?.some((entry) => entry.id === id)) return;
  writeScreenCache(
    current.key,
    current.items.filter((entry) => entry.id !== id),
  );
}

export async function reloadSavedItems(type: EntityType): Promise<boolean> {
  const current = currentSavedItems(type);
  if (!current) return true;
  let loaded = true;
  const load = () =>
    loadSavedItems(type).catch((error: unknown) => {
      loaded = false;
      throw error;
    });
  await revalidateResource(current.key, load, { force: true });
  return loaded;
}

export function useExternalItems(type: EntityType) {
  const owner = useSessionOwner();
  const key = savedItemsKey(type, owner);
  const { data, isLoading } = useCachedResource(
    key,
    () => loadSavedItems(type),
    SAVED_ITEMS_POLICY,
  );

  useEffect(
    () =>
      onLibraryChanged(
        () =>
          void revalidateResource(key, () => loadSavedItems(type), {
            force: true,
          }),
      ),
    [key, type],
  );

  return { data: data ?? EMPTY_ITEMS, isLoading };
}
