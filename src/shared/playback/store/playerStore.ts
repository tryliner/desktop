import { create } from "zustand";
import { persist } from "zustand/middleware";
import {
  createIncrementalJSONStorage,
  debouncedStorage,
} from "@/shared/utils/storage";
import {
  FLAT_EQ,
  normalizeEqCustomPresets,
  normalizeEqGains,
  type EqCustomPreset,
} from "../engine/equalizer";
import {
  DEFAULT_EQ,
  DEFAULT_SPEED_PITCH,
  normalizeEqOverride,
  normalizeSpeedPitchOverride,
  normalizeTrackAudioOverrides,
  removeTrackEqOverride,
  removeTrackSpeedPitchOverride,
  upsertTrackEqOverride,
  upsertTrackSpeedPitchOverride,
  type TrackEqOverride,
  type TrackSpeedPitchOverride,
} from "../engine/trackAudioOverrides";

export { debouncedStorage };

export type * from "./playerStoreTypes";
import type {
  AccentVariant,
  DefaultPlaybackContext,
  MiniPlayerStyle,
  PlayerState,
  PlayerStore,
  TrackDoubleClickBehavior,
} from "./playerStoreTypes";
import { readResumePosition, installResumePersistence } from "./playerResume";

const PLAYER_SESSION_STORAGE_KEY = "liner_player_session_v2";

export function personalSpeedPitch(state: PlayerStore) {
  const id = state.currentTrack?.id;
  return (
    (id && state.trackAudioOverrides[id]?.speedPitch) || state.globalSpeedPitch
  );
}

export function personalSound(state: PlayerStore) {
  const id = state.currentTrack?.id;
  return {
    ...personalSpeedPitch(state),
    ...((id && state.trackAudioOverrides[id]?.eq) || state.globalEq),
  };
}

function persistedSound(state: PlayerStore) {
  const {
    playbackRate,
    pitchSemitones,
    isPitchLinked,
    isReverbEnabled,
    reverbLevel,
    isEqEnabled,
    eqGains,
  } = state.roomSpeedLocked === null ? state : personalSound(state);
  return {
    playbackRate,
    pitchSemitones,
    isPitchLinked,
    isReverbEnabled,
    reverbLevel,
    isEqEnabled,
    eqGains,
  };
}

export const usePlayerStore = create<PlayerStore>()(
  persist(
    (set, get) => ({
      // TransportSlice
      transportLocked: false,
      status: "idle",
      playbackMode: null,
      error: null,

      // TimelineSlice
      positionMs: 0,
      durationMs: 0,

      // QueueSlice
      queue: [],
      currentIndex: -1,
      currentTrack: null,
      playbackContext: null,
      playbackContextCover: null,

      // SessionSlice
      volume: 1,
      repeat: "off",
      shuffle: false,
      queueLocked: false,
      audioQuality: "high",
      miniPlayerStyle: "default",
      accentVariant: "default",
      audioOutputDeviceId: "default",
      pauseOnDeviceChange: true,
      autoplaySimilar: true,
      trackDoubleClickBehavior: "play",
      defaultPlaybackContext: "resume",
      fullscreen: false,
      roomSpeedLocked: null,
      room: null,
      playbackRate: 1,
      pitchSemitones: 0,
      isPitchLinked: true,
      keepSpeedAcrossTracks: true,
      isReverbEnabled: false,
      reverbLevel: 0.35,
      isEqEnabled: false,
      eqGains: FLAT_EQ,
      eqCustomPresets: [],
      globalSpeedPitch: { ...DEFAULT_SPEED_PITCH },
      globalEq: { ...DEFAULT_EQ, eqGains: [...FLAT_EQ] },
      trackAudioOverrides: {},

      dispatch: () => {
        // Implementation injected by PlayerEngine
      },

      setStatus: (status, error = null) => set({ status, error }),
      setPosition: (positionMs) => set({ positionMs }),
      setDuration: (durationMs) => set({ durationMs }),
      setPlaybackMode: (playbackMode) => set({ playbackMode }),
      setRepeat: (repeat) => set({ repeat }),
      setShuffle: (shuffle) => set({ shuffle }),
      setVolume: (volume) => set({ volume }),
      setCurrentTrack: (currentTrack, currentIndex) => {
        const prev = get().currentTrack;
        const isDifferent = prev?.id !== currentTrack?.id;
        set({
          currentTrack,
          currentIndex,
          ...(isDifferent ? { positionMs: 0 } : {}),
        });
      },
      setQueue: (queue) => set({ queue }),
      setQueueLocked: (queueLocked) => set({ queueLocked }),
      setPlaybackContext: (playbackContext) => set({ playbackContext }),
      setPlaybackContextCover: (playbackContextCover) =>
        set({ playbackContextCover }),
      setAudioQuality: (audioQuality) => set({ audioQuality }),
      setMiniPlayerStyle: (miniPlayerStyle: MiniPlayerStyle) =>
        set({ miniPlayerStyle }),
      setAccentVariant: (accentVariant: AccentVariant) =>
        set({ accentVariant }),
      setAudioOutputDeviceId: (audioOutputDeviceId: string) =>
        set({ audioOutputDeviceId: audioOutputDeviceId || "default" }),
      setPauseOnDeviceChange: (pauseOnDeviceChange: boolean) =>
        set({ pauseOnDeviceChange }),
      setAutoplaySimilar: (autoplaySimilar: boolean) =>
        set({ autoplaySimilar }),
      setTrackDoubleClickBehavior: (
        trackDoubleClickBehavior: TrackDoubleClickBehavior,
      ) => set({ trackDoubleClickBehavior }),
      setDefaultPlaybackContext: (
        defaultPlaybackContext: DefaultPlaybackContext,
      ) => set({ defaultPlaybackContext }),
      setFullscreen: (fullscreen: boolean) => {
        if (get().fullscreen === fullscreen) return;
        set({ fullscreen });
      },
      setPlaybackRate: (playbackRate: number) =>
        set((state) => {
          if (state.roomSpeedLocked !== null)
            return state.roomSpeedLocked ? state : { playbackRate };
          const trackId = state.currentTrack?.id;
          const next: TrackSpeedPitchOverride = {
            playbackRate,
            pitchSemitones: state.pitchSemitones,
            isPitchLinked: state.isPitchLinked,
            isReverbEnabled: state.isReverbEnabled,
            reverbLevel: state.reverbLevel,
          };
          return trackId && state.trackAudioOverrides[trackId]?.speedPitch
            ? {
                playbackRate,
                trackAudioOverrides: upsertTrackSpeedPitchOverride(
                  state.trackAudioOverrides,
                  trackId,
                  next,
                ),
              }
            : { playbackRate, globalSpeedPitch: next };
        }),
      setPitchSemitones: (pitchSemitones: number) =>
        set((state) => {
          if (state.roomSpeedLocked !== null)
            return state.roomSpeedLocked ? state : { pitchSemitones };
          const trackId = state.currentTrack?.id;
          const next: TrackSpeedPitchOverride = {
            playbackRate: state.playbackRate,
            pitchSemitones,
            isPitchLinked: state.isPitchLinked,
            isReverbEnabled: state.isReverbEnabled,
            reverbLevel: state.reverbLevel,
          };
          return trackId && state.trackAudioOverrides[trackId]?.speedPitch
            ? {
                pitchSemitones,
                trackAudioOverrides: upsertTrackSpeedPitchOverride(
                  state.trackAudioOverrides,
                  trackId,
                  next,
                ),
              }
            : { pitchSemitones, globalSpeedPitch: next };
        }),
      setIsPitchLinked: (isPitchLinked: boolean) =>
        set((state) => {
          if (state.roomSpeedLocked !== null)
            return state.roomSpeedLocked ? state : { isPitchLinked };
          const trackId = state.currentTrack?.id;
          const next: TrackSpeedPitchOverride = {
            playbackRate: state.playbackRate,
            pitchSemitones: state.pitchSemitones,
            isPitchLinked,
            isReverbEnabled: state.isReverbEnabled,
            reverbLevel: state.reverbLevel,
          };
          return trackId && state.trackAudioOverrides[trackId]?.speedPitch
            ? {
                isPitchLinked,
                trackAudioOverrides: upsertTrackSpeedPitchOverride(
                  state.trackAudioOverrides,
                  trackId,
                  next,
                ),
              }
            : { isPitchLinked, globalSpeedPitch: next };
        }),
      setKeepSpeedAcrossTracks: (keepSpeedAcrossTracks: boolean) =>
        set((state) =>
          state.roomSpeedLocked === null ? { keepSpeedAcrossTracks } : state,
        ),
      setIsReverbEnabled: (isReverbEnabled: boolean) =>
        set((state) => {
          if (state.roomSpeedLocked !== null)
            return state.roomSpeedLocked ? state : { isReverbEnabled };
          const trackId = state.currentTrack?.id;
          const next: TrackSpeedPitchOverride = {
            playbackRate: state.playbackRate,
            pitchSemitones: state.pitchSemitones,
            isPitchLinked: state.isPitchLinked,
            isReverbEnabled,
            reverbLevel: state.reverbLevel,
          };
          return trackId && state.trackAudioOverrides[trackId]?.speedPitch
            ? {
                isReverbEnabled,
                trackAudioOverrides: upsertTrackSpeedPitchOverride(
                  state.trackAudioOverrides,
                  trackId,
                  next,
                ),
              }
            : { isReverbEnabled, globalSpeedPitch: next };
        }),
      setReverbLevel: (rawLevel: number) =>
        set((state) => {
          const reverbLevel = Math.max(0, Math.min(1, rawLevel));
          if (state.roomSpeedLocked !== null)
            return state.roomSpeedLocked ? state : { reverbLevel };
          const trackId = state.currentTrack?.id;
          const next: TrackSpeedPitchOverride = {
            playbackRate: state.playbackRate,
            pitchSemitones: state.pitchSemitones,
            isPitchLinked: state.isPitchLinked,
            isReverbEnabled: state.isReverbEnabled,
            reverbLevel,
          };
          return trackId && state.trackAudioOverrides[trackId]?.speedPitch
            ? {
                reverbLevel,
                trackAudioOverrides: upsertTrackSpeedPitchOverride(
                  state.trackAudioOverrides,
                  trackId,
                  next,
                ),
              }
            : { reverbLevel, globalSpeedPitch: next };
        }),
      setIsEqEnabled: (isEqEnabled: boolean) =>
        set((state) => {
          if (state.roomSpeedLocked !== null)
            return state.roomSpeedLocked ? state : { isEqEnabled };
          const trackId = state.currentTrack?.id;
          const next: TrackEqOverride = {
            isEqEnabled,
            eqGains: state.eqGains,
          };
          return trackId && state.trackAudioOverrides[trackId]?.eq
            ? {
                isEqEnabled,
                trackAudioOverrides: upsertTrackEqOverride(
                  state.trackAudioOverrides,
                  trackId,
                  next,
                ),
              }
            : { isEqEnabled, globalEq: next };
        }),
      setEqGains: (rawGains: number[]) =>
        set((state) => {
          const eqGains = normalizeEqGains(rawGains);
          if (state.roomSpeedLocked !== null)
            return state.roomSpeedLocked ? state : { eqGains };
          const trackId = state.currentTrack?.id;
          const next: TrackEqOverride = {
            isEqEnabled: state.isEqEnabled,
            eqGains,
          };
          return trackId && state.trackAudioOverrides[trackId]?.eq
            ? {
                eqGains,
                trackAudioOverrides: upsertTrackEqOverride(
                  state.trackAudioOverrides,
                  trackId,
                  next,
                ),
              }
            : { eqGains, globalEq: next };
        }),
      setEqCustomPresets: (eqCustomPresets: EqCustomPreset[]) =>
        set({ eqCustomPresets: normalizeEqCustomPresets(eqCustomPresets) }),
      setTrackSpeedPitchSaved: (saved: boolean) =>
        set((state) => {
          if (state.roomSpeedLocked !== null) return state;
          const trackId = state.currentTrack?.id;
          if (!trackId) return {};
          const current: TrackSpeedPitchOverride = {
            playbackRate: state.playbackRate,
            pitchSemitones: state.pitchSemitones,
            isPitchLinked: state.isPitchLinked,
            isReverbEnabled: state.isReverbEnabled,
            reverbLevel: state.reverbLevel,
          };
          if (saved) {
            return {
              trackAudioOverrides: upsertTrackSpeedPitchOverride(
                state.trackAudioOverrides,
                trackId,
                current,
              ),
            };
          }
          return {
            globalSpeedPitch: current,
            trackAudioOverrides: removeTrackSpeedPitchOverride(
              state.trackAudioOverrides,
              trackId,
            ),
          };
        }),
      setTrackEqSaved: (saved: boolean) =>
        set((state) => {
          if (state.roomSpeedLocked !== null) return state;
          const trackId = state.currentTrack?.id;
          if (!trackId) return {};
          const current: TrackEqOverride = {
            isEqEnabled: state.isEqEnabled,
            eqGains: state.eqGains,
          };
          if (saved) {
            return {
              trackAudioOverrides: upsertTrackEqOverride(
                state.trackAudioOverrides,
                trackId,
                current,
              ),
            };
          }
          return {
            globalEq: current,
            trackAudioOverrides: removeTrackEqOverride(
              state.trackAudioOverrides,
              trackId,
            ),
          };
        }),
      applyTrackAudioSettings: (trackId: string, isNewTrack: boolean) =>
        set((state) => {
          if (state.roomSpeedLocked !== null) return state;
          const override = state.trackAudioOverrides[trackId];
          const patch: Partial<PlayerState> = {};

          if (override?.speedPitch) {
            Object.assign(patch, override.speedPitch);
          } else if (isNewTrack) {
            if (state.keepSpeedAcrossTracks) {
              Object.assign(patch, state.globalSpeedPitch);
            } else {
              const resetGlobal: TrackSpeedPitchOverride = {
                ...state.globalSpeedPitch,
                playbackRate: 1,
                pitchSemitones: 0,
              };
              Object.assign(patch, resetGlobal);
              patch.globalSpeedPitch = resetGlobal;
            }
          }

          const resolvedEq = override?.eq ?? state.globalEq;
          patch.isEqEnabled = resolvedEq.isEqEnabled;
          patch.eqGains = resolvedEq.eqGains;

          return patch;
        }),
      resetSpeedAndPitch: () =>
        set((state) => {
          if (state.roomSpeedLocked !== null)
            return state.roomSpeedLocked
              ? state
              : { playbackRate: 1, pitchSemitones: 0 };
          const trackId = state.currentTrack?.id;
          const next: TrackSpeedPitchOverride = {
            playbackRate: 1,
            pitchSemitones: 0,
            isPitchLinked: state.isPitchLinked,
            isReverbEnabled: state.isReverbEnabled,
            reverbLevel: state.reverbLevel,
          };
          return trackId && state.trackAudioOverrides[trackId]?.speedPitch
            ? {
                playbackRate: 1,
                pitchSemitones: 0,
                trackAudioOverrides: upsertTrackSpeedPitchOverride(
                  state.trackAudioOverrides,
                  trackId,
                  next,
                ),
              }
            : {
                playbackRate: 1,
                pitchSemitones: 0,
                globalSpeedPitch: next,
              };
        }),
      resetPlayback: () =>
        set({
          status: "idle",
          playbackMode: null,
          error: null,
          positionMs: 0,
          durationMs: 0,
          queue: [],
          currentIndex: -1,
          currentTrack: null,
          playbackContext: null,
          playbackContextCover: null,
          queueLocked: false,
          fullscreen: false,
        }),
      clearQueue: () => {
        const state = get();
        if (state.currentTrack) {
          set({
            queue: [state.currentTrack],
            currentIndex: 0,
            playbackContext: null,
            playbackContextCover: null,
          });
        } else {
          set({
            queue: [],
            currentIndex: -1,
            currentTrack: null,
            playbackContext: null,
            playbackContextCover: null,
            fullscreen: false,
          });
        }
      },
    }),
    {
      name: PLAYER_SESSION_STORAGE_KEY,
      storage: createIncrementalJSONStorage(debouncedStorage),
      merge: (persisted, current) => {
        const merged = {
          ...current,
          ...((persisted ?? {}) as Partial<PlayerStore>),
        };
        const resume = readResumePosition();
        if (resume && merged.currentTrack?.id === resume.trackId) {
          merged.positionMs = resume.positionMs;
        }
        return merged;
      },
      onRehydrateStorage: () => (state) => {
        // After hydration, if a track was saved, restore as paused so the UI
        // shows the track and position without auto-playing.
        if (state?.currentTrack) {
          state.status = "paused";
        }
        // Guard against a persisted accent variant that no longer exists.
        const validVariants: AccentVariant[] = [
          "default",
          "spotify",
          "discord",
          "telegram",
          "aurora",
          "sunset",
          "ocean",
          "forest",
          "berry",
          "carbon",
          "pixel",
          "scanlines",
          "vhs",
        ];
        if (state && !validVariants.includes(state.accentVariant)) {
          state.accentVariant = "default";
        }
        if (state) {
          if (
            typeof state.playbackRate !== "number" ||
            isNaN(state.playbackRate)
          ) {
            state.playbackRate = 1;
          }
          if (
            typeof state.pitchSemitones !== "number" ||
            isNaN(state.pitchSemitones)
          ) {
            state.pitchSemitones = 0;
          }
          if (typeof state.isPitchLinked !== "boolean") {
            state.isPitchLinked = true;
          }
          if (typeof state.keepSpeedAcrossTracks !== "boolean") {
            state.keepSpeedAcrossTracks = true;
          }
          if (typeof state.isReverbEnabled !== "boolean") {
            state.isReverbEnabled = false;
          }
          if (
            typeof state.reverbLevel !== "number" ||
            isNaN(state.reverbLevel)
          ) {
            state.reverbLevel = 0.35;
          }
          if (typeof state.isEqEnabled !== "boolean") {
            state.isEqEnabled = false;
          }
          state.eqGains = normalizeEqGains(state.eqGains);
          state.eqCustomPresets = normalizeEqCustomPresets(
            state.eqCustomPresets,
          );
          state.globalSpeedPitch = normalizeSpeedPitchOverride(
            state.globalSpeedPitch,
          ) ?? {
            playbackRate: state.playbackRate,
            pitchSemitones: state.pitchSemitones,
            isPitchLinked: state.isPitchLinked,
            isReverbEnabled: state.isReverbEnabled,
            reverbLevel: state.reverbLevel,
          };
          state.globalEq = normalizeEqOverride(state.globalEq) ?? {
            isEqEnabled: state.isEqEnabled,
            eqGains: state.eqGains,
          };
          state.trackAudioOverrides = normalizeTrackAudioOverrides(
            state.trackAudioOverrides,
          );
        }
      },
      partialize: (state) => ({
        ...(state.defaultPlaybackContext === "resume"
          ? {
              queue: state.queue,
              currentIndex: state.currentIndex,
              currentTrack: state.currentTrack,
              playbackContext: state.playbackContext,
              playbackContextCover: state.playbackContextCover,
              playbackMode: state.playbackMode,
              durationMs: state.durationMs,
            }
          : {}),
        repeat: state.repeat,
        shuffle: state.shuffle,
        volume: state.volume,
        audioQuality: state.audioQuality,
        miniPlayerStyle: state.miniPlayerStyle,
        accentVariant: state.accentVariant,
        audioOutputDeviceId: state.audioOutputDeviceId,
        pauseOnDeviceChange: state.pauseOnDeviceChange,
        autoplaySimilar: state.autoplaySimilar,
        trackDoubleClickBehavior: state.trackDoubleClickBehavior,
        defaultPlaybackContext: state.defaultPlaybackContext,
        ...persistedSound(state),
        keepSpeedAcrossTracks: state.keepSpeedAcrossTracks,
        eqCustomPresets: state.eqCustomPresets,
        globalSpeedPitch: state.globalSpeedPitch,
        globalEq: state.globalEq,
        trackAudioOverrides: state.trackAudioOverrides,
      }),
    },
  ),
);

installResumePersistence(usePlayerStore);
