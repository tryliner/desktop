import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { Track } from "@/shared/types";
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
  DEFAULT_VOCAL_REMOVER_LEVEL,
  DEFAULT_VOCAL_REMOVER_MODE,
  clampVocalRemoverLevel,
  normalizeVocalRemoverLevel,
  normalizeVocalRemoverMode,
  type VocalRemoverMode,
} from "../engine/vocalRemover";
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
  type TrackAudioOverrides,
  type TrackEqOverride,
  type TrackSpeedPitchOverride,
} from "../engine/trackAudioOverrides";

export { debouncedStorage };

export type RepeatMode = "off" | "all" | "one";
export type PlayerStatus = "idle" | "loading" | "playing" | "paused" | "error";
export type MiniPlayerStyle = "default" | "rounded";
export type AudioQuality = "low" | "standard" | "high" | "lossless";
export type TrackDoubleClickBehavior = "play" | "next" | "queue";
export type DefaultPlaybackContext = "resume" | "empty";
export type AccentVariant =
  | "default"
  | "spotify"
  | "discord"
  | "telegram"
  | "aurora"
  | "sunset"
  | "ocean"
  | "forest"
  | "berry"
  | "carbon"
  | "pixel"
  | "scanlines"
  | "vhs";

export interface TransportState {
  status: PlayerStatus;
  playbackMode: "hls" | "mp3" | null;
  error: string | null;
}

export interface TimelineState {
  positionMs: number;
  durationMs: number;
}

export interface QueueState {
  queue: Track[];
  currentIndex: number;
  currentTrack: Track | null;
  playbackContext: string | null;
  playbackContextCover: string | null;
}

export interface SessionState {
  volume: number;
  repeat: RepeatMode;
  shuffle: boolean;
  audioQuality: AudioQuality;
  miniPlayerStyle: MiniPlayerStyle;
  accentVariant: AccentVariant;
  audioOutputDeviceId: string;
  pauseOnDeviceChange: boolean;
  autoplaySimilar: boolean;
  trackDoubleClickBehavior: TrackDoubleClickBehavior;
  defaultPlaybackContext: DefaultPlaybackContext;
  fullscreen: boolean;
  playbackRate: number;
  pitchSemitones: number;
  isPitchLinked: boolean;
  keepSpeedAcrossTracks: boolean;
  isReverbEnabled: boolean;
  reverbLevel: number;
  isEqEnabled: boolean;
  eqGains: number[];
  eqCustomPresets: EqCustomPreset[];
  vocalRemoverEnabled: boolean;
  vocalRemoverLevel: number;
  vocalRemoverMode: VocalRemoverMode;
  globalSpeedPitch: TrackSpeedPitchOverride;
  globalEq: TrackEqOverride;
  trackAudioOverrides: TrackAudioOverrides;
}

export type PlayerState = TransportState &
  TimelineState &
  QueueState &
  SessionState;

export type PlayerCommand =
  | {
      type: "PLAY_REQUESTED";
      track: Track;
      queue?: Track[];
      context?: string | null;
      contextCover?: string | null;
    }
  | { type: "PAUSE_REQUESTED" }
  | { type: "RESUME_REQUESTED" }
  | { type: "SEEK_COMMITTED"; positionMs: number }
  | { type: "SKIP_NEXT"; isAutoEnd?: boolean }
  | { type: "SKIP_PREVIOUS" }
  | { type: "SET_VOLUME"; volume: number }
  | { type: "SET_PLAYBACK_RATE"; rate: number }
  | { type: "SET_PITCH_SEMITONES"; semitones: number }
  | { type: "SET_REVERB_ENABLED"; enabled: boolean }
  | { type: "SET_REVERB_LEVEL"; level: number }
  | { type: "TOGGLE_PLAY_PAUSE" };

export interface PlayerStore extends PlayerState {
  dispatch: (command: PlayerCommand) => void;
  setStatus: (status: PlayerStatus, error?: string | null) => void;
  setPosition: (positionMs: number) => void;
  setDuration: (durationMs: number) => void;
  setPlaybackMode: (mode: "hls" | "mp3" | null) => void;
  setRepeat: (mode: RepeatMode) => void;
  setShuffle: (shuffle: boolean) => void;
  setVolume: (volume: number) => void;
  setCurrentTrack: (track: Track | null, index: number) => void;
  setQueue: (queue: Track[]) => void;
  setPlaybackContext: (context: string | null) => void;
  setPlaybackContextCover: (cover: string | null) => void;
  setAudioQuality: (quality: AudioQuality) => void;
  setMiniPlayerStyle: (style: MiniPlayerStyle) => void;
  setAccentVariant: (variant: AccentVariant) => void;
  setAudioOutputDeviceId: (deviceId: string) => void;
  setPauseOnDeviceChange: (value: boolean) => void;
  setAutoplaySimilar: (value: boolean) => void;
  setTrackDoubleClickBehavior: (value: TrackDoubleClickBehavior) => void;
  setDefaultPlaybackContext: (value: DefaultPlaybackContext) => void;
  setFullscreen: (value: boolean) => void;
  setPlaybackRate: (rate: number) => void;
  setPitchSemitones: (semitones: number) => void;
  setIsPitchLinked: (linked: boolean) => void;
  setKeepSpeedAcrossTracks: (keep: boolean) => void;
  setIsReverbEnabled: (enabled: boolean) => void;
  setReverbLevel: (level: number) => void;
  setIsEqEnabled: (enabled: boolean) => void;
  setEqGains: (gains: number[]) => void;
  setEqCustomPresets: (presets: EqCustomPreset[]) => void;
  setVocalRemoverEnabled: (enabled: boolean) => void;
  setVocalRemoverLevel: (level: number) => void;
  setVocalRemoverMode: (mode: VocalRemoverMode) => void;
  toggleVocalRemover: () => void;
  setTrackSpeedPitchSaved: (saved: boolean) => void;
  setTrackEqSaved: (saved: boolean) => void;
  applyTrackAudioSettings: (trackId: string, isNewTrack: boolean) => void;
  resetSpeedAndPitch: () => void;
  clearQueue: () => void;
  resetPlayback: () => void;
}

const PLAYER_SESSION_STORAGE_KEY = "liner_player_session_v2";
const PLAYER_RESUME_STORAGE_KEY = "liner_player_resume_v1";
const RESUME_SAVE_INTERVAL_MS = 10_000;

interface ResumePosition {
  trackId: string;
  positionMs: number;
}

function readResumePosition(): ResumePosition | null {
  try {
    const raw = debouncedStorage.getItem(PLAYER_RESUME_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<ResumePosition> | null;
    if (
      typeof parsed?.trackId !== "string" ||
      typeof parsed.positionMs !== "number" ||
      !Number.isFinite(parsed.positionMs)
    ) {
      return null;
    }
    return { trackId: parsed.trackId, positionMs: parsed.positionMs };
  } catch {
    return null;
  }
}

export const usePlayerStore = create<PlayerStore>()(
  persist(
    (set, get) => ({
      // TransportSlice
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
      audioQuality: "high",
      miniPlayerStyle: "default",
      accentVariant: "default",
      audioOutputDeviceId: "default",
      pauseOnDeviceChange: true,
      autoplaySimilar: true,
      trackDoubleClickBehavior: "play",
      defaultPlaybackContext: "resume",
      fullscreen: false,
      playbackRate: 1,
      pitchSemitones: 0,
      isPitchLinked: true,
      keepSpeedAcrossTracks: true,
      isReverbEnabled: false,
      reverbLevel: 0.35,
      isEqEnabled: false,
      eqGains: FLAT_EQ,
      eqCustomPresets: [],
      vocalRemoverEnabled: false,
      vocalRemoverLevel: DEFAULT_VOCAL_REMOVER_LEVEL,
      vocalRemoverMode: DEFAULT_VOCAL_REMOVER_MODE,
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
        set({ keepSpeedAcrossTracks }),
      setIsReverbEnabled: (isReverbEnabled: boolean) =>
        set((state) => {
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
      setVocalRemoverEnabled: (vocalRemoverEnabled: boolean) =>
        set({ vocalRemoverEnabled }),
      setVocalRemoverLevel: (rawLevel: number) =>
        set({ vocalRemoverLevel: clampVocalRemoverLevel(rawLevel) }),
      setVocalRemoverMode: (mode: VocalRemoverMode) =>
        set({ vocalRemoverMode: normalizeVocalRemoverMode(mode) }),
      toggleVocalRemover: () =>
        set((state) => ({ vocalRemoverEnabled: !state.vocalRemoverEnabled })),
      setTrackSpeedPitchSaved: (saved: boolean) =>
        set((state) => {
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
          if (typeof state.vocalRemoverEnabled !== "boolean") {
            state.vocalRemoverEnabled = false;
          }
          state.vocalRemoverLevel = normalizeVocalRemoverLevel(
            state.vocalRemoverLevel,
          );
          state.vocalRemoverMode = normalizeVocalRemoverMode(
            state.vocalRemoverMode,
          );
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
        playbackRate: state.playbackRate,
        pitchSemitones: state.pitchSemitones,
        isPitchLinked: state.isPitchLinked,
        keepSpeedAcrossTracks: state.keepSpeedAcrossTracks,
        isReverbEnabled: state.isReverbEnabled,
        reverbLevel: state.reverbLevel,
        isEqEnabled: state.isEqEnabled,
        eqGains: state.eqGains,
        eqCustomPresets: state.eqCustomPresets,
        vocalRemoverEnabled: state.vocalRemoverEnabled,
        vocalRemoverLevel: state.vocalRemoverLevel,
        vocalRemoverMode: state.vocalRemoverMode,
        globalSpeedPitch: state.globalSpeedPitch,
        globalEq: state.globalEq,
        trackAudioOverrides: state.trackAudioOverrides,
      }),
    },
  ),
);

let lastResumeSavedAt = 0;
let lastResumeValue: string | null = null;

function saveResumePosition(state: PlayerState) {
  lastResumeSavedAt = Date.now();
  if (state.defaultPlaybackContext !== "resume" || !state.currentTrack) {
    if (lastResumeValue !== "") {
      lastResumeValue = "";
      debouncedStorage.removeItem(PLAYER_RESUME_STORAGE_KEY);
    }
    return;
  }
  const value = JSON.stringify({
    trackId: state.currentTrack.id,
    positionMs: Math.max(0, Math.round(state.positionMs)),
  });
  if (value === lastResumeValue) return;
  lastResumeValue = value;
  debouncedStorage.setItem(PLAYER_RESUME_STORAGE_KEY, value);
}

usePlayerStore.subscribe((state, prev) => {
  if (
    state.currentTrack?.id !== prev.currentTrack?.id ||
    state.status !== prev.status ||
    state.defaultPlaybackContext !== prev.defaultPlaybackContext
  ) {
    saveResumePosition(state);
    return;
  }
  if (
    state.positionMs !== prev.positionMs &&
    Date.now() - lastResumeSavedAt >= RESUME_SAVE_INTERVAL_MS
  ) {
    saveResumePosition(state);
  }
});

if (typeof window !== "undefined") {
  window.addEventListener("beforeunload", () => {
    saveResumePosition(usePlayerStore.getState());
    debouncedStorage.flush();
  });
}
