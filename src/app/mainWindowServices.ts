import {
  forgetStorageAnalytics,
  initBackgroundStorageAnalytics,
} from "@/shared/utils/cacheManager";
import { api, initEdgeKey, registerSignOutTask } from "@/shared/api";
import { initClientVisitorSession } from "@/shared/youtube";
import { initConnectivity } from "@/features/connectivity";
import { initLyricsChangeSync } from "@/features/player/engine/lyricsChangeSync";

export function initMainWindowServices() {
  initBackgroundStorageAnalytics();
  initClientVisitorSession();
  initConnectivity();
  initLyricsChangeSync();
  initEdgeKey(() => api.fetchEdgeKey());
  registerSignOutTask(forgetStorageAnalytics);
}
