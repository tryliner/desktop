import type {
  AlbumDetails,
  ArtistDetails,
  CatalogPlaylistDetails,
  RadioResponse,
  SearchResult,
  SearchType,
  Track,
  TrackDetails,
} from "../types";
import { InnertubeError, type InnertubeRequest } from "../client";
import {
  getArtistDiscographyBrowses,
  getArtistTopSongsBrowse,
  mapDiscographyAlbums,
  mapDiscographySingles,
  mapInnertubeArtistDetails,
} from "../mappers/artist";
import { mapInnertubeBrowseTracks } from "../mappers/collection";
import {
  getQueueDataItems,
  getQueueItems,
  getTrackItem,
  mapInnertubeRadioTrack,
  mapInnertubeTrackDetails,
} from "../mappers/queue";
import { channelIdOfArtist, fetchChannelUploads } from "./channelUploads";
import {
  getAlbum,
  getPlaylist,
  type AccountPlaylistReader,
} from "./collections";
import { searchCatalog } from "./search";

/** How a radio is read. */
export interface RadioOptions {
  /** tracks at most, default 25 */
  k?: number;
  signal?: AbortSignal;
}

/** What {@link createYouTubeMusic} talks through. */
export interface YouTubeMusicOptions {
  /** the InnerTube transport (`createInnertubeRequest`) */
  request: InnertubeRequest;
  /** the signed-in account's own playlists; without it every playlist is read as public */
  accountPlaylist?: AccountPlaylistReader;
}

/** The YouTube Music catalog: search, tracks, artists, albums, playlists and radio. */
export interface YouTubeMusic {
  search(
    query: string,
    type?: SearchType,
    signal?: AbortSignal,
  ): Promise<SearchResult[]>;
  /** @throws InnertubeError 404 when youtube music has no such artist */
  getArtist(artistId: string, signal?: AbortSignal): Promise<ArtistDetails>;
  /** the artist's picture alone (one request) */
  getArtistImage(
    artistId: string,
    signal?: AbortSignal,
  ): Promise<string | undefined>;
  /** @throws InnertubeError 404 when youtube music has no such album */
  getAlbum(albumId: string, signal?: AbortSignal): Promise<AlbumDetails>;
  /** @throws InnertubeError 404 when youtube music has no such playlist */
  getPlaylist(
    playlistId: string,
    signal?: AbortSignal,
  ): Promise<CatalogPlaylistDetails>;
  /** @throws InnertubeError 404 when neither the queue nor a search knows the track */
  getTrack(trackId: string, signal?: AbortSignal): Promise<TrackDetails>;
  /** many tracks by video id, 50 per request; the ones youtube music does not answer for are left out */
  getTracks(trackIds: string[], signal?: AbortSignal): Promise<Track[]>;
  getRadio(trackId: string, options?: RadioOptions): Promise<RadioResponse>;
}

const DEFAULT_RADIO_SIZE = 25;
// `music/get_queue` takes more, 50 keeps one answer small
const TRACKS_BATCH = 50;

function notFound(entity: string): InnertubeError {
  return new InnertubeError(`${entity} was not found.`, 404);
}

/**
 * The YouTube Music catalog on top of an InnerTube transport. Artist pages read the full songs
 * list and both discography pages next to the page itself; an artist without a songs shelf gets
 * the uploads of their channel. A part that fails leaves what the page itself showed.
 */
export function createYouTubeMusic(options: YouTubeMusicOptions): YouTubeMusic {
  const { request, accountPlaylist } = options;
  const browse = (browseId: string, params?: string, signal?: AbortSignal) =>
    request("browse", { browseId, ...(params ? { params } : {}) }, { signal });
  const next = (body: Record<string, unknown>, signal?: AbortSignal) =>
    request("next", body, { signal });

  async function getTrack(
    trackId: string,
    signal?: AbortSignal,
  ): Promise<TrackDetails> {
    const fromNext = await next({ videoId: trackId }, signal)
      .then((body) => mapInnertubeTrackDetails(getTrackItem(body, trackId)))
      .catch(() => null);
    if (fromNext) return fromNext;
    const searched = await searchCatalog(
      request,
      trackId,
      "track",
      signal,
    ).catch(() => []);
    const match = searched.find((item) => item.id === trackId);
    if (match?.type === "track") {
      const { type: _type, ...track } = match;
      return track;
    }
    throw notFound("Track");
  }

  // the queue rows the web player adds with "play next": a whole batch in one request; a batch
  // that fails leaves its tracks out
  async function getTracks(
    trackIds: string[],
    signal?: AbortSignal,
  ): Promise<Track[]> {
    const ids = [...new Set(trackIds)];
    const batches: string[][] = [];
    for (let start = 0; start < ids.length; start += TRACKS_BATCH) {
      batches.push(ids.slice(start, start + TRACKS_BATCH));
    }
    const answers = await Promise.all(
      batches.map((videoIds) =>
        request("music/get_queue", { videoIds }, { signal })
          .then(getQueueDataItems)
          .catch(() => []),
      ),
    );
    return answers.flat().flatMap((raw) => mapInnertubeRadioTrack(raw) ?? []);
  }

  async function getRadio(
    trackId: string,
    radio: RadioOptions = {},
  ): Promise<RadioResponse> {
    let queue = getQueueItems(
      await next(
        { videoId: trackId, playlistId: `RDAMVM${trackId}` },
        radio.signal,
      ),
    );
    if (queue.length === 0) {
      queue = getQueueItems(await next({ videoId: trackId }, radio.signal));
    }
    const limit = radio.k ?? DEFAULT_RADIO_SIZE;
    const items: Track[] = [];
    for (const raw of queue) {
      const track = mapInnertubeRadioTrack(raw);
      if (track) items.push(track);
      if (items.length >= limit) break;
    }
    return { items };
  }

  // the album and single carousels show only the first releases, so every release comes from
  // the discography pages; a page that fails leaves the carousel's releases
  async function loadDiscography(
    body: unknown,
    signal?: AbortSignal,
  ): Promise<Partial<Pick<ArtistDetails, "albums" | "singles">>> {
    const pages = getArtistDiscographyBrowses(body);
    const [albums, singles] = await Promise.all([
      pages.albums
        ? browse(pages.albums.browseId, pages.albums.params, signal)
            .then(mapDiscographyAlbums)
            .catch(() => [])
        : [],
      pages.singles
        ? browse(pages.singles.browseId, pages.singles.params, signal)
            .then(mapDiscographySingles)
            .catch(() => [])
        : [],
    ]);
    return {
      ...(albums.length > 0 ? { albums } : {}),
      ...(singles.length > 0 ? { singles } : {}),
    };
  }

  async function getArtist(
    artistId: string,
    signal?: AbortSignal,
  ): Promise<ArtistDetails> {
    const body = await browse(artistId, undefined, signal);
    const page = mapInnertubeArtistDetails(artistId, body);
    if (!page) throw notFound("Artist");
    const artistRef = { id: page.id, name: page.name };
    const topSongs = getArtistTopSongsBrowse(body);
    const [allTracks, discography] = await Promise.all([
      topSongs
        ? browse(topSongs.browseId, topSongs.params, signal)
            .then((tracksBody) =>
              mapInnertubeBrowseTracks(tracksBody, [artistRef]),
            )
            .catch(() => [])
        : [],
      loadDiscography(body, signal),
    ]);
    const artist = { ...page, ...discography };
    if (allTracks.length > 0) return { ...artist, tracks: allTracks };
    if (artist.tracks.length > 0) return artist;
    const channelId = channelIdOfArtist(artistId, body);
    if (!channelId) return artist;
    const uploads = await fetchChannelUploads(
      request,
      channelId,
      artistRef,
      signal,
    ).catch(() => []);
    return uploads.length > 0 ? { ...artist, tracks: uploads } : artist;
  }

  return {
    search: (query, type = "all", signal) =>
      searchCatalog(request, query, type, signal),
    getArtist,
    getArtistImage: async (artistId, signal) =>
      mapInnertubeArtistDetails(
        artistId,
        await browse(artistId, undefined, signal),
      )?.cover?.url,
    getAlbum: (albumId, signal) => getAlbum(request, albumId, signal),
    getPlaylist: (playlistId, signal) =>
      getPlaylist(request, playlistId, signal, accountPlaylist),
    getTrack,
    getTracks,
    getRadio,
  };
}
