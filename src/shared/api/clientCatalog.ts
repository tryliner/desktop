import { innertubeCatalog } from "@/shared/youtube";
import {
  isSoundCloudCatalogId,
  isSoundCloudUrl,
  resolveSoundCloudUrl,
  soundcloudCatalog,
} from "@/shared/media/soundcloud";
import { withSoundCloudTracks } from "./catalogSearch";
import type {
  AlbumDetails,
  ArtistDetails,
  CatalogPlaylistDetails,
  RadioResponse,
  SearchResponse,
  SearchType,
  TrackDetails,
} from "@/shared/contracts";

// the catalog lives only on the client: youtube music (@liner/ytmusic) and soundcloud
// (@liner/soundcloud) from the user's own connection; the api reads nothing but liked, added
// and played tracks by id. Soundcloud ids (`sc:`, `sc_user_`, `sc_playlist_`) go to soundcloud,
// everything else to youtube music.
export const clientCatalog = {
  async search(query: string, type: SearchType): Promise<SearchResponse> {
    if (isSoundCloudUrl(query))
      return { items: await resolveSoundCloudUrl(query, type).catch(() => []) };
    return withSoundCloudTracks(
      query,
      type,
      innertubeCatalog.search(query, type).then((items) => ({ items })),
    );
  },

  getTrack(id: string): Promise<TrackDetails> {
    return isSoundCloudCatalogId(id)
      ? soundcloudCatalog.getTrack(id)
      : innertubeCatalog.getTrack(id);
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

  getPlaylist(id: string): Promise<CatalogPlaylistDetails> {
    return isSoundCloudCatalogId(id)
      ? soundcloudCatalog.getPlaylist(id)
      : innertubeCatalog.getPlaylist(id);
  },
};
