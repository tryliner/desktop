import {
  forgetStorageAnalytics,
  initBackgroundStorageAnalytics,
} from "@/features/storage/lib/cacheManager";
import { api, initEdgeKey, registerSignOutTask } from "@/shared/api";
import { initClientVisitorSession } from "@/shared/youtube";
import { initSavedTracks } from "@/features/library/saved";
import { initConnectivity } from "@/features/connectivity";
import { initLyricsChangeSync } from "@/features/player/engine/lyricsChangeSync";

export function initMainWindowServices() {
  initBackgroundStorageAnalytics();
  initClientVisitorSession();
  initConnectivity();
  initSavedTracks();
  initLyricsChangeSync();
  initEdgeKey(() => api.fetchEdgeKey());
  registerSignOutTask(forgetStorageAnalytics);
}
