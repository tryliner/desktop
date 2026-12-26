import { beforeEach, describe, expect, it } from "vitest";
import {
  YOUTUBE_HOME_FEED_STORAGE_KEY,
  useYoutubeHomeFeedStore,
} from "./youtubeHomeFeedStore";

describe("youtubeHomeFeedStore", () => {
  beforeEach(() => {
    localStorage.clear();
    useYoutubeHomeFeedStore.setState({ showYoutubeHomeFeed: false });
  });

  it("defaults showYoutubeHomeFeed to false", () => {
    expect(useYoutubeHomeFeedStore.getState().showYoutubeHomeFeed).toBe(false);
  });

  it("persists toggle changes to localStorage", () => {
    useYoutubeHomeFeedStore.getState().setShowYoutubeHomeFeed(true);
    expect(useYoutubeHomeFeedStore.getState().showYoutubeHomeFeed).toBe(true);

    const saved = localStorage.getItem(YOUTUBE_HOME_FEED_STORAGE_KEY);
    expect(saved).not.toBeNull();
    expect(JSON.parse(saved as string).state.showYoutubeHomeFeed).toBe(true);

    useYoutubeHomeFeedStore.getState().setShowYoutubeHomeFeed(false);
    expect(useYoutubeHomeFeedStore.getState().showYoutubeHomeFeed).toBe(false);
  });

  it("rehydrates persisted opt-in state from localStorage", async () => {
    localStorage.setItem(
      YOUTUBE_HOME_FEED_STORAGE_KEY,
      JSON.stringify({ state: { showYoutubeHomeFeed: true }, version: 0 }),
    );
    await useYoutubeHomeFeedStore.persist.rehydrate();
    expect(useYoutubeHomeFeedStore.getState().showYoutubeHomeFeed).toBe(true);
  });
});
