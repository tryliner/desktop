import { innertubeCatalog } from "@/shared/youtube";
import {
  isSoundCloudCatalogId,
  isSoundCloudUrl,
  resolveSoundCloudUrl,
  soundcloudCatalog,
} from "@/shared/media/soundcloud";
import { withSoundCloudTracks } from "./catalogSearch";
import {
  isSameRecording,
  recordingProfile,
} from "@/shared/media/matching/sameRecording";
import type {
  SearchResult,
  AlbumDetails,
  ArtistDetails,
  ArtistDiscographyDetails,
  ArtistDiscographyOptions,
  CatalogPlaylistDetails,
  RadioResponse,
  SearchResponse,
  SearchType,
  Track,
  TrackDetails,
} from "@/shared/contracts";

type TrackResult = Extract<SearchResult, { type: "track" }>;

export function withoutRepeatedRecordings(
  items: SearchResult[],
): SearchResult[] {
  const kept: TrackResult[] = [];
  return items.filter((item) => {
    if (item.type !== "track") return true;
    const profile = recordingProfile(item);
    if (kept.some((track) => isSameRecording(profile, track))) return false;
    kept.push(item);
    return true;
  });
}

// the catalog lives only on the client: youtube music (@liner/ytmusic) and soundcloud
// (@liner/soundcloud) from the user's own connection; the api reads nothing but liked, added
// and played tracks by id. Soundcloud ids (`sc:`, `sc_user_`, `sc_playlist_`) go to soundcloud,
// everything else goes to youtube music.
export const clientCatalog = {
  async search(query: string, type: SearchType): Promise<SearchResponse> {
    if (isSoundCloudUrl(query))
      return { items: await resolveSoundCloudUrl(query, type).catch(() => []) };
    return withSoundCloudTracks(
      query,
      type,
      innertubeCatalog
        .search(query, type)
        .then((items) => ({ items: withoutRepeatedRecordings(items) })),
    );
  },

  getTrack(id: string): Promise<TrackDetails> {
    return isSoundCloudCatalogId(id)
      ? soundcloudCatalog.getTrack(id)
      : innertubeCatalog.getTrack(id);
  },

  /**
   * Many tracks by id, read in batches from where each lives (soundcloud `/tracks?ids=`, youtube
   * music `music/get_queue`, 50 per request). Keyed by id; a track neither answers for is missing.
   */
  async getTracks(ids: string[]): Promise<Map<string, Track>> {
    const soundcloudIds = ids.filter(isSoundCloudCatalogId);
    const youtubeIds = ids.filter((id) => !isSoundCloudCatalogId(id));
    const [fromSoundCloud, fromYouTube] = await Promise.all([
      soundcloudIds.length > 0
        ? soundcloudCatalog.getTracks(soundcloudIds).catch(() => [])
        : [],
      youtubeIds.length > 0
        ? innertubeCatalog.getTracks(youtubeIds).catch(() => [])
        : [],
    ]);
    return new Map(
      [...fromSoundCloud, ...fromYouTube].map((track) => [track.id, track]),
    );
  },

  getRadio(id: string, k: number | undefined): Promise<RadioResponse> {
    return isSoundCloudCatalogId(id)
      ? soundcloudCatalog.getRadio(id, k)
      : innertubeCatalog.getRadio(id, { k });
  },

  getAlbum(id: string): Promise<AlbumDetails> {
    return isSoundCloudCatalogId(id)
      ? soundcloudCatalog.getAlbum(id)
      : innertubeCatalog.getAlbum(id);
  },

  async getArtistImage(id: string): Promise<string | undefined> {
    const image = isSoundCloudCatalogId(id)
      ? soundcloudCatalog.getArtistImage(id)
      : innertubeCatalog.getArtistImage(id);
    return image.catch(() => undefined);
  },

  getArtist(id: string): Promise<ArtistDetails> {
    return isSoundCloudCatalogId(id)
      ? soundcloudCatalog.getArtist(id)
      : innertubeCatalog.getArtist(id);
  },

  async getArtistDiscography(
    id: string,
    options?: ArtistDiscographyOptions,
  ): Promise<ArtistDiscographyDetails> {
    if (!isSoundCloudCatalogId(id)) {
      return innertubeCatalog.getArtistDiscography(id, options);
    }
    const artist = await soundcloudCatalog.getArtist(id);
    const snapshot: ArtistDiscographyDetails = {
      artistId: artist.id,
      artistName: artist.name,
      ...(artist.cover ? { artistCover: artist.cover } : {}),
      verified: artist.verified,
      items: [
        ...artist.albums.map((album) => ({
          ...album,
          releaseType: "album" as const,
          ...(album.year ? { releaseDate: String(album.year) } : {}),
        })),
        ...artist.singles.map((single) => ({
          ...single,
          releaseType: single.releaseType,
          ...(single.year ? { releaseDate: String(single.year) } : {}),
        })),
      ],
      complete: true,
      pagesLoaded: 1,
    };
    options?.onProgress?.(snapshot);
    return snapshot;
  },

  getPlaylist(id: string): Promise<CatalogPlaylistDetails> {
    return isSoundCloudCatalogId(id)
      ? soundcloudCatalog.getPlaylist(id)
      : innertubeCatalog.getPlaylist(id);
  },
};
