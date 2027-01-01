import type {
  AlbumDetails,
  CatalogPlaylistDetails,
  SearchResult,
  Track,
} from "../types";
import { InnertubeError, type InnertubeRequest } from "../client";
import {
  mapInnertubeAlbumDetails,
  mapInnertubePlaylistDetails,
} from "../mappers/collection";
import { searchCatalog } from "./search";

const ALBUM_PLAYLIST_PREFIX = "OLAK5uy_";
const ALBUM_BROWSE_ID = /MPREb_[\w-]+/;
const NEWER_LISTINGS = 3;

/**
 * A playlist only the signed-in account can read (its own, liked music); null when the account
 * has no such playlist and the public page should be read.
 */
export type AccountPlaylistReader = (
  playlistId: string,
  signal?: AbortSignal,
) => Promise<CatalogPlaylistDetails | null>;

function browse(
  request: InnertubeRequest,
  browseId: string,
  signal?: AbortSignal,
): Promise<unknown> {
  return request("browse", { browseId }, { signal });
}

function notFound(entity: string): InnertubeError {
  return new InnertubeError(`${entity} was not found.`, 404);
}

/** True for an album's `OLAK5uy_` playlist id. */
export function isAlbumPlaylistId(id: string): boolean {
  return id.startsWith(ALBUM_PLAYLIST_PREFIX);
}

async function resolveAlbumBrowseId(
  request: InnertubeRequest,
  albumId: string,
  signal?: AbortSignal,
): Promise<string> {
  if (!isAlbumPlaylistId(albumId)) return albumId;
  const body = await browse(request, `VL${albumId}`, signal);
  const browseId = JSON.stringify(body).match(ALBUM_BROWSE_ID)?.[0];
  if (!browseId) throw notFound("Album");
  return browseId;
}

const FEATURED = /\s*[([](?:feat\.?|ft\.?|with)\s[^)\]]*[)\]]/gi;

const named = (text: string) => text.replace(FEATURED, "").trim().toLowerCase();

const notOutYet = (tracks: Track[]) =>
  tracks.filter((track) => track.unavailable && !track.unavailableReason)
    .length;

export async function releasedListing(
  album: AlbumDetails,
  search: (query: string) => Promise<SearchResult[]>,
  load: (albumId: string) => Promise<AlbumDetails | null>,
): Promise<AlbumDetails> {
  const locked = notOutYet(album.tracks);
  const artist = album.artists[0];
  if (!locked || !artist) return album;
  const results = await search(`${artist.name} ${album.title}`).catch(() => []);
  const listings = results.filter(
    (result) =>
      result.type === "album" &&
      result.id !== album.id &&
      named(result.title) === named(album.title) &&
      result.artists.some((other) => named(other.name) === named(artist.name)),
  );
  for (const { id } of listings.slice(0, NEWER_LISTINGS)) {
    const other = await load(id).catch(() => null);
    if (!other || notOutYet(other.tracks) >= locked) continue;
    const titles = new Set(other.tracks.map((track) => named(track.title)));
    if (album.tracks.every((track) => titles.has(named(track.title))))
      return { ...other, id: album.id };
  }
  return album;
}

/**
 * An album by its `MPREb_…` browse id or its `OLAK5uy_…` playlist id.
 * @throws InnertubeError 404 when youtube music has no such album
 */
export async function getAlbum(
  request: InnertubeRequest,
  albumId: string,
  signal?: AbortSignal,
): Promise<AlbumDetails> {
  const browseId = await resolveAlbumBrowseId(request, albumId, signal);
  const load = async (id: string) =>
    mapInnertubeAlbumDetails(id, await browse(request, id, signal));
  const album = await load(browseId);
  if (!album) throw notFound("Album");
  return releasedListing(
    album,
    (query) => searchCatalog(request, query, "album", signal),
    load,
  );
}

/**
 * A playlist: the account's own through `accountPlaylist` when it has one, else the public page.
 * @throws InnertubeError 404 when youtube music has no such playlist
 */
export async function getPlaylist(
  request: InnertubeRequest,
  playlistId: string,
  signal?: AbortSignal,
  accountPlaylist?: AccountPlaylistReader,
): Promise<CatalogPlaylistDetails> {
  const own = await accountPlaylist?.(playlistId, signal);
  if (own) return own;
  const browseId = /^(VL|MPRE|UC|FE)/.test(playlistId)
    ? playlistId
    : `VL${playlistId}`;
  const playlist = mapInnertubePlaylistDetails(
    playlistId,
    await browse(request, browseId, signal),
  );
  if (!playlist) throw notFound("Playlist");
  return playlist;
}
