import type { TrackAudioVariant } from "../contracts";

export interface TrackArtist {
  id?: string;
  name: string;
}

export interface Track {
  id: string;
  playlistItemId?: string;
  title: string;
  artists: string;
  artistId?: string;
  artistList?: TrackArtist[];
  coverUrl: string;
  durationMs: number;
  playCount: number;
  /** how often it was played on youtube music or soundcloud, where the catalog shows it */
  plays?: number;
  explicit?: boolean;
  audioVariant?: TrackAudioVariant;
  /** listed on its album but not playable yet (an upcoming album): shown greyed out, skipped */
  unavailable?: boolean;
  releaseDate?: string;
  addedAt?: string;
  album?: {
    id: string;
    title: string;
  };
}
