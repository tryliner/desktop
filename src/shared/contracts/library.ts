import type { ArtistSnapshot, CollectionSnapshot } from "./api.generated";

export type {
  ArtistSnapshot,
  CollectionSnapshot,
  SavedArtist,
  SavedArtists,
  SavedCollection,
  SavedCollections,
} from "./api.generated";

type CoverInput = {
  url: string;
  width?: number | null;
  height?: number | null;
};

/** Local UI snapshot shape for a saved album or catalog playlist before server sync. */
export type CollectionSnapshotInput = Omit<CollectionSnapshot, "cover"> & {
  cover?: CoverInput;
};

/** Local UI snapshot shape for a saved artist before server sync. */
export type ArtistSnapshotInput = Omit<ArtistSnapshot, "cover"> & {
  cover?: CoverInput;
};
