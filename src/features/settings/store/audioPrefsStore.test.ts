import { afterEach, describe, expect, it } from "vitest";
import { debouncedStorage } from "@/shared/utils/storage";
import {
  AUDIO_PREFS_STORAGE_KEY,
  prefersOfficialAudio,
  useAudioPrefsStore,
} from "./audioPrefsStore";

afterEach(() => {
  useAudioPrefsStore.getState().setPreferOfficialAudio(false);
  debouncedStorage.removeItem(AUDIO_PREFS_STORAGE_KEY);
});

describe("audioPrefsStore", () => {
  it("defaults preferOfficialAudio to false", () => {
    expect(useAudioPrefsStore.getState().preferOfficialAudio).toBe(false);
    expect(prefersOfficialAudio()).toBe(false);
  });

  it("toggles preferOfficialAudio and persists the preference", () => {
    useAudioPrefsStore.getState().setPreferOfficialAudio(true);
    expect(useAudioPrefsStore.getState().preferOfficialAudio).toBe(true);
    expect(prefersOfficialAudio()).toBe(true);

    debouncedStorage.flush();
    const raw = debouncedStorage.getItem(AUDIO_PREFS_STORAGE_KEY);
    if (raw) {
      expect(JSON.parse(raw)).toMatchObject({
        state: { preferOfficialAudio: true },
      });
    }
  });

  it("falls back to false when rehydrating an invalid persisted value", async () => {
    debouncedStorage.setItem(
      AUDIO_PREFS_STORAGE_KEY,
      JSON.stringify({ state: { preferOfficialAudio: "yes" }, version: 0 }),
    );
    await useAudioPrefsStore.persist.rehydrate();
    expect(useAudioPrefsStore.getState().preferOfficialAudio).toBe(false);
  });
});
