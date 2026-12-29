import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

export const YOUTUBE_HOME_FEED_STORAGE_KEY = "liner_youtube_home_feed_v1";

interface YoutubeHomeFeedState {
  showYoutubeHomeFeed: boolean;
  setShowYoutubeHomeFeed: (showYoutubeHomeFeed: boolean) => void;
}

export const useYoutubeHomeFeedStore = create<YoutubeHomeFeedState>()(
  persist(
    (set) => ({
      showYoutubeHomeFeed: false,
      setShowYoutubeHomeFeed: (showYoutubeHomeFeed) =>
        set({ showYoutubeHomeFeed }),
    }),
    {
      name: YOUTUBE_HOME_FEED_STORAGE_KEY,
      storage: createJSONStorage(() => localStorage),
    },
  ),
);
