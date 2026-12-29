import type { Cover } from "./cover";
import type {
  DailyMix as WireDailyMix,
  DailyMixes as WireDailyMixes,
} from "./api.generated";
import type { Track } from "./track";

export type DailyMixItem = Omit<WireDailyMix, "tracks"> & {
  tracks: Track[];
  description?: string;
  cover?: Cover;
  trackCount?: number;
};

export type DailyMixesResponse = Omit<WireDailyMixes, "items"> & {
  items: DailyMixItem[];
  generatedAt?: string;
};
