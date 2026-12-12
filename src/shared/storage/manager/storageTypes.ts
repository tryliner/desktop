export type StorageCategoryId =
  "covers" | "audio" | "lyrics" | "metadata" | "local" | "liked" | "shared";

export type StorageCategoryGroup = "music" | "cache";

export const LIBRARY_CATEGORY_IDS: ReadonlySet<StorageCategoryId> = new Set([
  "local",
  "liked",
  "shared",
]);

export interface StorageCategoryItem {
  id: StorageCategoryId;
  labelKey: string;
  bytes: number;
  count?: number;
  color: string;
  group: StorageCategoryGroup;
}

export interface StorageAnalytics {
  categories: StorageCategoryItem[];
  totalBytes: number;
  musicBytes: number;
  freeBytes?: number;
  audioCacheLimitBytes?: number;
  deviceQuotaBytes?: number;
  deviceUsageBytes?: number;
  deviceUsagePercent?: number;
  cachePath?: string;
}
