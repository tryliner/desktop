import {
  usePlayerStore,
  type PlayerCommand,
  type PlayerStatus,
  type RepeatMode,
  type PlayerState,
} from "../store/playerStore";
import { playerRuntime } from "./playerRuntime";
import {
  isDailyMixContext,
  RADIO_QUEUE_SIZE,
  WAVE_CONTEXT_PREFIX,
  isRadioContext,
  isWaveContext,
  shouldRefillRadio,
  similarBatchSize,
} from "./radioMode";
import {
  LazyShuffle,
  SHUFFLE_REFILL_AT,
  SHUFFLE_REFILL_CHUNK,
  SHUFFLE_WINDOW,
  drawShuffled,
  isPlaylistContext,
  mergeLoadedTracks,
  sourceIndexOf,
  type PlaylistSource,
} from "./playlistShuffle";
import { pitchShifter } from "./pitchShifter";
import { PlaybackHistoryRecorder } from "./playbackHistory";
import {
  restoreOriginalRelativeOrder,
  shuffleArray,
  withoutUnavailable,
} from "./queueOrder";
import { EQ_MAX_CUSTOM_PRESETS, EQ_PRESET_NAME_MAX } from "./equalizer";
import {
  api,
  ApiError,
  type ApiRadioTrack,
  type WaveOptions,
} from "@/shared/api";
import { toClientTrack } from "@/shared/api/track";
import type { RadioSource } from "@/shared/api/endpoints/catalog";
import { isHiddenTrack } from "../store/hiddenStore";
import { log } from "@/shared/utils/logger";
import {
  useLyricsStore,
  lyricsCache,
  lyricsHint,
  TrackLyricsLoader,
} from "@/features/lyrics";
import { preloadCoverArt } from "@/entities/cover";
import { preloadArtistAvatars } from "@/entities/artist/lib/artistAvatar";
import { linerDb } from "@/shared/storage";
import { debouncedStorage } from "@/shared/utils/storage";
import { showToast } from "@/shared/ui";
import { createTranslatorSync, getStoredLocale } from "@/languages";
import type { Track } from "@/shared/types";
import { isLocalTrackId } from "@/shared/media/local";
import { STREAMS_REFUSED_MESSAGE } from "@/shared/youtube";
import {
  noteYoutubeTrouble,
  useConnectionStatusStore,
} from "@/features/connectivity";

const MAX_CONSECUTIVE_AUTO_SKIPS = 3;

export { usePlayerStore, type PlayerStatus, type RepeatMode, type PlayerState };

function continuesWithSimilar(state: PlayerState): boolean {
  return (
    state.autoplaySimilar &&
    state.repeat === "off" &&
    !isDailyMixContext(state.playbackContext)
  );
}

function radioSourceLabel(source: RadioSource): string {
  return source === "liner"
    ? "LINER radio"
    : `${source.toUpperCase()} radio (fallback)`;
}

class PlayerEngine {
  private sessionId = 0;
  private waveOptions: Pick<WaveOptions, "style" | "discovery"> = {};
  private masterPlaylist: Track[] = [];
  private originalUpcomingQueue: Track[] = [];
  private playlistSource: PlaylistSource | null = null;
  private history = new PlaybackHistoryRecorder();
  private lyrics = new TrackLyricsLoader();
  private radioAppendTimeout: ReturnType<typeof setTimeout> | null = null;
  // single in-flight similar-tracks request, so a refill and an end-of-queue wait share it
  private radioFetchInFlight: Promise<void> | null = null;
  private consecutiveAutoSkips = 0;
  private lastPreloadKey: string | null = null;

  constructor() {
    usePlayerStore.setState({
      dispatch: this.dispatch.bind(this),
    });

    if (playerRuntime) {
      playerRuntime.onEnded = () => {
        const isRepeatOne = usePlayerStore.getState().repeat === "one";
        this.history.onTrackCompleted(isRepeatOne);
      };
      playerRuntime.onError = (info) => this.handlePlaybackError(info);
    }

    if (typeof window !== "undefined") {
      // a hot reload builds a new engine: drop the old one's store subscription first
      const g = window as Window & { __playerEngineUnsub?: () => void };
      if (g.__playerEngineUnsub) {
        g.__playerEngineUnsub();
      }

      window.addEventListener("beforeunload", () => {
        this.history.flushCurrentTrack();
      });

      let prevTrackId: string | null =
        usePlayerStore.getState().currentTrack?.id || null;
      let prevStatus: string = "idle";
      let newTrack = false;
      const unsub = usePlayerStore.subscribe((state) => {
        const trackId = state.currentTrack?.id || null;
        if (trackId !== prevTrackId) {
          prevTrackId = trackId;
          newTrack = true;
          this.lastPreloadKey = null;
          if (state.currentTrack) {
            this.history.startTrack(state.currentTrack, state.playbackContext);
          } else {
            this.history.flushCurrentTrack();
          }
          void this.lyrics.fetchLyricsForTrack(state.currentTrack);
          this.preloadNextTrack(state);
        }

        if (state.status === "playing") {
          this.history.onTick(true);
        } else {
          this.history.onTick(false);
        }

        if (state.status !== prevStatus || newTrack) {
          if (state.status === "playing") {
            this.history.onPlaying();
            this.consecutiveAutoSkips = 0;
          } else if (state.status === "paused" || state.status === "idle") {
            this.history.onPausedOrStopped();
          }
          prevStatus = state.status;
          void this.syncDiscordPresence(state, newTrack);
          newTrack = false;
        }
      });

      g.__playerEngineUnsub = unsub;

      const restoreLyricsForHydratedTrack = () => {
        const state = usePlayerStore.getState();
        const restoredTrack = state.currentTrack;
        if (restoredTrack) {
          prevTrackId = restoredTrack.id;
          void this.lyrics.fetchLyricsForTrack(restoredTrack);
          this.preloadNextTrack(state);
        }
      };

      if (usePlayerStore.persist.hasHydrated()) {
        restoreLyricsForHydratedTrack();
      } else {
        usePlayerStore.persist.onFinishHydration(restoreLyricsForHydratedTrack);
      }
    }
  }

  public subscribe(listener: () => void): () => void {
    return usePlayerStore.subscribe(listener);
  }

  public getSnapshot(): PlayerState {
    return usePlayerStore.getState();
  }

  public primeUserGesture(): void {
    // Intentionally a no-op placeholder for gesture priming
  }

  public dispatch(command: PlayerCommand): void {
    switch (command.type) {
      case "PLAY_REQUESTED":
        void this.playTrack(
          command.track,
          command.queue,
          command.context,
          command.contextCover,
        );
        break;
      case "PAUSE_REQUESTED":
        this.pause();
        break;
      case "RESUME_REQUESTED":
        this.resume();
        break;
      case "SEEK_COMMITTED":
        this.seek(command.positionMs);
        break;
      case "SKIP_NEXT":
        void this.skipNext(command.isAutoEnd);
        break;
      case "SKIP_PREVIOUS":
        void this.skipPrevious();
        break;
      case "SET_VOLUME":
        this.setVolume(command.volume);
        break;
      case "SET_PLAYBACK_RATE":
        this.setPlaybackRate(command.rate);
        break;
      case "SET_PITCH_SEMITONES":
        this.setPitchSemitones(command.semitones);
        break;
      case "TOGGLE_PLAY_PAUSE":
        this.togglePlayPause();
        break;
    }
  }

  public async playTrack(
    track: Track,
    queue?: Track[],
    context?: string | null,
    contextCover?: string | null,
    queueIndex?: number,
    preserveQueue?: boolean,
  ): Promise<void> {
    const store = usePlayerStore.getState();
    // tracks of an upcoming album that are not out yet never enter the queue
    const picked = withoutUnavailable(queue ?? [track], track, queueIndex);
    if (!picked) {
      log(
        "yellow",
        "playback",
        `"${track.title}" is not out yet, nothing to play`,
      );
      return;
    }
    track = picked.track;
    queueIndex = picked.index;
    const nextQueue = this.normalizeQueue(picked.queue, track);
    const nextIndex =
      queueIndex !== undefined
        ? queueIndex
        : Math.max(
            0,
            nextQueue.findIndex((item) => item.id === track.id),
          );

    this.sessionId += 1;
    const mySession = this.sessionId;

    if (context !== undefined) {
      store.setPlaybackContext(context);
    }
    if (contextCover !== undefined) {
      store.setPlaybackContextCover(contextCover);
    }
    let finalQueue = nextQueue;
    let finalIndex = nextIndex;

    const isSelectingFromCurrentQueue =
      preserveQueue === true ||
      (queueIndex !== undefined &&
        store.queue.length > 0 &&
        store.queue.length === nextQueue.length &&
        store.queue[queueIndex]?.id === track.id);

    if (!isSelectingFromCurrentQueue) {
      this.masterPlaylist = [...nextQueue];
      this.playlistSource = isPlaylistContext(context)
        ? { context, tracks: nextQueue, shuffle: null }
        : null;
    }

    const source = this.playlistSource;
    if (
      !isSelectingFromCurrentQueue &&
      store.shuffle &&
      source &&
      nextQueue.length > 1
    ) {
      source.shuffle = new LazyShuffle(nextQueue.length, nextIndex);
      finalQueue = [
        nextQueue[nextIndex] ?? track,
        ...drawShuffled(source, SHUFFLE_WINDOW),
      ];
      finalIndex = 0;
      this.originalUpcomingQueue = [];
    } else if (
      !isSelectingFromCurrentQueue &&
      store.shuffle &&
      nextQueue.length > 1
    ) {
      const played = nextQueue.slice(0, nextIndex);
      const selectedTrackItem = nextQueue[nextIndex] ?? track;
      const upcoming = nextQueue.slice(nextIndex + 1);

      this.originalUpcomingQueue = [...upcoming];
      const shuffledUpcoming = shuffleArray(upcoming);

      finalQueue = [...played, selectedTrackItem, ...shuffledUpcoming];
      finalIndex = nextIndex;
    } else if (!isSelectingFromCurrentQueue) {
      this.originalUpcomingQueue = [];
    }

    store.setQueue(finalQueue);

    const selectedTrack = finalQueue[finalIndex] ?? track;
    store.setCurrentTrack(selectedTrack, finalIndex);
    store.setPosition(0);
    store.setDuration(selectedTrack.durationMs ?? 0);
    store.setStatus("loading", null);

    if (playerRuntime) {
      void playerRuntime.loadAndPlay(selectedTrack);
    }

    this.maybeExtendQueue(
      mySession,
      selectedTrack.id,
      finalIndex,
      finalQueue.length,
    );
  }

  public async playShuffled(
    tracks: Track[],
    context?: string | null,
    contextCover?: string | null,
    startIndex?: number,
  ): Promise<void> {
    if (!tracks || tracks.length === 0) return;
    // an upcoming album's tracks that are not out yet stay out of the shuffle
    if (tracks.some((track) => track.unavailable)) {
      const seed = startIndex !== undefined ? tracks[startIndex] : undefined;
      tracks = tracks.filter((track) => !track.unavailable);
      if (tracks.length === 0) return;
      const at = seed ? tracks.indexOf(seed) : -1;
      startIndex = at >= 0 ? at : undefined;
    }
    const store = usePlayerStore.getState();
    const seedIndex =
      startIndex !== undefined && startIndex >= 0 && startIndex < tracks.length
        ? startIndex
        : Math.floor(Math.random() * tracks.length);
    const seedTrack = tracks[seedIndex];
    let finalQueue: Track[];

    this.masterPlaylist = [...tracks];
    if (isPlaylistContext(context)) {
      const source: PlaylistSource = {
        context,
        tracks: [...tracks],
        shuffle: new LazyShuffle(tracks.length, seedIndex),
      };
      this.playlistSource = source;
      this.originalUpcomingQueue = [];
      finalQueue = [seedTrack, ...drawShuffled(source, SHUFFLE_WINDOW)];
    } else {
      const remaining = [
        ...tracks.slice(0, seedIndex),
        ...tracks.slice(seedIndex + 1),
      ];
      this.playlistSource = null;
      this.originalUpcomingQueue = [...remaining];
      finalQueue = [seedTrack, ...shuffleArray(remaining)];
    }

    store.setShuffle(true);
    if (context !== undefined) {
      store.setPlaybackContext(context);
    }
    if (contextCover !== undefined) {
      store.setPlaybackContextCover(contextCover);
    }

    this.sessionId += 1;
    const mySession = this.sessionId;

    store.setQueue(finalQueue);
    store.setCurrentTrack(seedTrack, 0);
    store.setPosition(0);
    store.setDuration(seedTrack.durationMs ?? 0);
    store.setStatus("loading", null);

    if (playerRuntime) {
      void playerRuntime.loadAndPlay(seedTrack);
    }

    this.maybeExtendQueue(mySession, seedTrack.id, 0, finalQueue.length);
  }

  public async startWave(
    options: Pick<WaveOptions, "style" | "discovery"> = {},
  ): Promise<{ ok: true } | { ok: false; code?: string }> {
    const store = usePlayerStore.getState();
    this.sessionId += 1;
    const mySession = this.sessionId;
    let items: ApiRadioTrack[];
    try {
      items = (await api.getWave({ ...options, k: 20 })).items;
    } catch (error) {
      log(
        "yellow",
        "radio",
        `my wave failed: ${error instanceof Error ? error.message : String(error)}`,
      );
      return {
        ok: false,
        code: error instanceof ApiError ? error.code : undefined,
      };
    }
    if (mySession !== this.sessionId) return { ok: false };
    const queue = items.map(toClientTrack).filter((t) => !isHiddenTrack(t));
    const first = queue[0];
    if (!first) return { ok: false };

    this.waveOptions = options;
    store.setPlaybackContext(`${WAVE_CONTEXT_PREFIX}${crypto.randomUUID()}`);
    if (store.repeat === "all") store.setRepeat("off");
    if (store.shuffle) store.setShuffle(false);
    store.setPlaybackContextCover(first.coverUrl ?? null);
    store.setQueue(queue);
    this.originalUpcomingQueue = [];
    this.playlistSource = null;
    store.setCurrentTrack(first, 0);
    store.setPosition(0);
    store.setDuration(first.durationMs ?? 0);
    store.setStatus("loading", null);
    if (playerRuntime) void playerRuntime.loadAndPlay(first);
    log("green", "radio", `started my wave with ${queue.length} tracks`);
    return { ok: true };
  }

  public async startRadioStation(track: Track): Promise<void> {
    if (isLocalTrackId(track.id)) return;
    const store = usePlayerStore.getState();
    this.sessionId += 1;
    const mySession = this.sessionId;

    store.setPlaybackContext(`radio:${track.id}`);
    // a station never loops back to its first track
    if (store.repeat === "all") store.setRepeat("off");
    if (store.shuffle) store.setShuffle(false);
    store.setPlaybackContextCover(track.coverUrl ?? null);
    store.setQueue([track]);
    this.originalUpcomingQueue = [];
    this.playlistSource = null;

    store.setCurrentTrack(track, 0);
    store.setPosition(0);
    store.setDuration(track.durationMs ?? 0);
    store.setStatus("loading", null);

    if (playerRuntime) {
      void playerRuntime.loadAndPlay(track);
    }

    try {
      const batch = RADIO_QUEUE_SIZE - 1;
      const response = await api.getRadio(track.id, { k: batch });
      if (mySession !== this.sessionId) return;
      const additions = response.items
        .map(toClientTrack)
        .filter((item) => item.id !== track.id && !isHiddenTrack(item));

      if (additions.length > 0) {
        const latestStore = usePlayerStore.getState();
        const updatedQueue = [track, ...additions];
        latestStore.setQueue(updatedQueue);
        const sample = additions
          .slice(0, 3)
          .map((t) => `"${t.title}" by ${t.artists || "Unknown"}`)
          .join(", ");
        log(
          "green",
          "radio",
          `started station for "${track.title}" with ${additions.length} tracks from ${radioSourceLabel(response.source)}: [${sample}]`,
        );
      }
    } catch (error) {
      log(
        "yellow",
        "radio",
        `radio fetch failed: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }

  public dropHidden(): void {
    const store = usePlayerStore.getState();
    if (
      !isRadioContext(store.playbackContext) &&
      !isDailyMixContext(store.playbackContext)
    ) {
      return;
    }
    const queue = store.queue.filter(
      (track, index) => index <= store.currentIndex || !isHiddenTrack(track),
    );
    if (queue.length !== store.queue.length) {
      store.setQueue(queue);
      this.preloadNextTrack(usePlayerStore.getState());
    }
    const current = store.currentTrack;
    if (current && isHiddenTrack(current)) {
      void this.skipNext();
      return;
    }
    const after = usePlayerStore.getState();
    if (after.currentTrack) {
      this.maybeExtendQueue(
        this.sessionId,
        after.currentTrack.id,
        after.currentIndex,
        after.queue.length,
      );
    }
  }

  public pause(): void {
    const store = usePlayerStore.getState();
    const wasLoading = store.status === "loading";
    if (wasLoading) {
      playerRuntime?.cancelPendingLoad();
    }
    const audioEl = document.getElementById(
      "liner-audio",
    ) as HTMLAudioElement | null;
    if (audioEl && !Number.isNaN(audioEl.currentTime)) {
      store.setPosition(Math.round(audioEl.currentTime * 1000));
    }
    store.setStatus("paused");
    if (playerRuntime && !wasLoading) {
      playerRuntime.pause();
    }
  }

  public resume(): void {
    const store = usePlayerStore.getState();
    if (!store.currentTrack) return;
    if (playerRuntime) {
      if (
        store.currentTrack &&
        !playerRuntime.hasLoadedSourceFor(store.currentTrack.id)
      ) {
        void playerRuntime.loadAndPlay(store.currentTrack, store.positionMs);
      } else {
        store.setStatus("playing");
        playerRuntime.resume();
      }
    }
  }

  public togglePlayPause(): void {
    const store = usePlayerStore.getState();
    if (store.status === "playing" || store.status === "loading") {
      this.pause();
    } else {
      this.resume();
    }
  }

  public async skipNext(isAutoEnd: boolean = false): Promise<void> {
    const store = usePlayerStore.getState();
    const nextIndex = this.computeNextIndex(isAutoEnd);

    if (
      nextIndex === null &&
      isRadioContext(store.playbackContext) &&
      store.currentTrack
    ) {
      // radio ran dry (refill not back yet / failed earlier): fetch now and carry on
      const lengthBefore = store.queue.length;
      const waitSession = this.sessionId;
      store.setStatus("loading", null);
      if (this.radioAppendTimeout) {
        clearTimeout(this.radioAppendTimeout);
        this.radioAppendTimeout = null;
      }
      await this.appendSimilarTracksForSeed(waitSession, store.currentTrack.id);
      if (waitSession !== this.sessionId) return;
      if (usePlayerStore.getState().queue.length > lengthBefore) {
        await this.skipNext(isAutoEnd);
        return;
      }
    }

    if (nextIndex === null) {
      this.stopPlayback();
      store.setStatus("idle");
      store.setPosition(0);
      store.setDuration(0);
      store.setCurrentTrack(null, -1);
      store.setFullscreen(false);
      return;
    }

    this.sessionId += 1;
    const mySession = this.sessionId;
    const nextTrack = store.queue[nextIndex];
    if (nextTrack) {
      // Optimistic synchronous UI update
      store.setCurrentTrack(nextTrack, nextIndex);
      store.setPosition(0);
      store.setDuration(nextTrack.durationMs ?? 0);
      store.setStatus("loading", null);

      if (playerRuntime) {
        void playerRuntime.loadAndPlay(nextTrack);
      }
      this.maybeExtendQueue(
        mySession,
        nextTrack.id,
        nextIndex,
        store.queue.length,
      );
    }
  }

  public async skipPrevious(): Promise<void> {
    const store = usePlayerStore.getState();
    if (store.queue.length === 0) return;

    // If playback is > 3 seconds, standard player behavior restarts the track
    if (store.positionMs > 3000) {
      this.seek(0);
      return;
    }

    const prevIndex =
      store.currentIndex > 0
        ? store.currentIndex - 1
        : store.repeat === "all" && !isRadioContext(store.playbackContext)
          ? store.queue.length - 1
          : 0;

    this.sessionId += 1;
    const mySession = this.sessionId;
    const prevTrack = store.queue[prevIndex];
    if (prevTrack) {
      // Optimistic synchronous UI update
      store.setCurrentTrack(prevTrack, prevIndex);
      store.setPosition(0);
      store.setDuration(prevTrack.durationMs ?? 0);
      store.setStatus("loading", null);

      if (playerRuntime) {
        void playerRuntime.loadAndPlay(prevTrack);
      }
      this.maybeExtendQueue(
        mySession,
        prevTrack.id,
        prevIndex,
        store.queue.length,
      );
    }
  }

  public setVolume(volume: number): void {
    usePlayerStore.getState().setVolume(Math.min(1, Math.max(0, volume)));
  }

  public setVolumeSmooth(volume: number): void {
    this.setVolume(volume);
  }

  public setPlaybackRate(rate: number): void {
    pitchShifter.resumeContext();
    const clampedRate = Math.min(2.0, Math.max(0.5, Number(rate.toFixed(2))));
    const store = usePlayerStore.getState();
    if (store.isPitchLinked) {
      const semitones = Number((12 * Math.log2(clampedRate)).toFixed(1));
      store.setPitchSemitones(semitones);
    }
    store.setPlaybackRate(clampedRate);
  }

  public setPitchSemitones(semitones: number): void {
    pitchShifter.resumeContext();
    const clampedSemitones = Math.min(
      12,
      Math.max(-12, Number(semitones.toFixed(1))),
    );
    const store = usePlayerStore.getState();
    if (store.isPitchLinked) {
      const rate = Number(Math.pow(2, clampedSemitones / 12).toFixed(2));
      const clampedRate = Math.min(2.0, Math.max(0.5, rate));
      store.setPlaybackRate(clampedRate);
    }
    store.setPitchSemitones(clampedSemitones);
  }

  public setIsPitchLinked(linked: boolean): void {
    pitchShifter.resumeContext();
    const store = usePlayerStore.getState();
    store.setIsPitchLinked(linked);
    if (linked) {
      const rate = store.playbackRate ?? 1;
      const semitones = Number((12 * Math.log2(rate)).toFixed(1));
      store.setPitchSemitones(semitones);
    }
  }

  public setKeepSpeedAcrossTracks(keep: boolean): void {
    usePlayerStore.getState().setKeepSpeedAcrossTracks(keep);
  }

  public setIsReverbEnabled(enabled: boolean): void {
    pitchShifter.resumeContext();
    usePlayerStore.getState().setIsReverbEnabled(enabled);
  }

  public setReverbLevel(level: number): void {
    pitchShifter.resumeContext();
    usePlayerStore.getState().setReverbLevel(level);
  }

  public setIsEqEnabled(enabled: boolean): void {
    pitchShifter.resumeContext();
    usePlayerStore.getState().setIsEqEnabled(enabled);
  }

  public setEqGains(gains: number[]): void {
    pitchShifter.resumeContext();
    usePlayerStore.getState().setEqGains(gains);
  }

  public setTrackSpeedPitchSaved(saved: boolean): void {
    usePlayerStore.getState().setTrackSpeedPitchSaved(saved);
  }

  public setTrackEqSaved(saved: boolean): void {
    usePlayerStore.getState().setTrackEqSaved(saved);
  }

  // saves the current curve under a name; same name overwrites, the list is capped
  public saveEqPreset(name: string): void {
    const store = usePlayerStore.getState();
    const trimmed = name.trim().slice(0, EQ_PRESET_NAME_MAX);
    if (!trimmed) return;
    const others = store.eqCustomPresets.filter(
      (preset) => preset.name.toLowerCase() !== trimmed.toLowerCase(),
    );
    if (others.length >= EQ_MAX_CUSTOM_PRESETS) return;
    store.setEqCustomPresets([
      ...others,
      { id: crypto.randomUUID(), name: trimmed, gains: [...store.eqGains] },
    ]);
  }

  public deleteEqPreset(id: string): void {
    const store = usePlayerStore.getState();
    store.setEqCustomPresets(
      store.eqCustomPresets.filter((preset) => preset.id !== id),
    );
  }

  public resetSpeedAndPitch(): void {
    usePlayerStore.getState().resetSpeedAndPitch();
  }

  public setRepeat(mode: RepeatMode): void {
    usePlayerStore.getState().setRepeat(mode);
  }

  public setShuffle(enabled: boolean): void {
    const store = usePlayerStore.getState();
    if (store.shuffle === enabled) return;
    store.setShuffle(enabled);
    if (this.reshufflePlaylist(enabled)) return;

    const { queue, currentIndex } = store;
    if (queue.length > 0 && currentIndex >= 0) {
      const played = queue.slice(0, currentIndex);
      const current = queue[currentIndex];
      const upcoming = queue.slice(currentIndex + 1);

      if (enabled) {
        this.originalUpcomingQueue = [...upcoming];
        const shuffledUpcoming = shuffleArray(upcoming);
        store.setQueue([...played, current, ...shuffledUpcoming]);
      } else {
        const referenceList =
          this.masterPlaylist.length > 0
            ? this.masterPlaylist
            : this.originalUpcomingQueue;
        const unshuffledUpcoming = restoreOriginalRelativeOrder(
          upcoming,
          referenceList,
        );
        store.setQueue([...played, current, ...unshuffledUpcoming]);
        this.originalUpcomingQueue = [];
      }
    }
  }

  public seek(positionMs: number, autoPlay: boolean = false): void {
    const store = usePlayerStore.getState();
    const currentMs = store.positionMs;
    const durationMs = store.durationMs || store.currentTrack?.durationMs || 0;
    const nextMs = Math.round(
      Math.max(0, Math.min(durationMs || positionMs, positionMs)),
    );

    if (nextMs < currentMs - 3000) {
      this.history.recordSeekBackward();
    }

    store.setPosition(nextMs);
    if (playerRuntime) {
      if (
        store.currentTrack &&
        !playerRuntime.hasLoadedSourceFor(store.currentTrack.id)
      ) {
        if (
          playerRuntime.getCurrentTrackId() === store.currentTrack.id &&
          store.status === "loading"
        ) {
          playerRuntime.setPendingSeek(nextMs);
          return;
        }
        if (autoPlay || store.status === "playing") {
          void playerRuntime.loadAndPlay(store.currentTrack, nextMs);
        }
        return;
      }
      playerRuntime.seek(nextMs);
      if (autoPlay && store.status !== "playing") {
        this.resume();
      }
    }
  }

  public seekAndPlay(positionMs: number): void {
    this.seek(positionMs, true);
  }

  public addToQueue(track: Track): void {
    // a track not out yet would only fail when its turn comes
    if (track.unavailable) return;
    this.drawRestOfShuffle();
    const store = usePlayerStore.getState();
    const newQueue = [...store.queue, track];
    store.setQueue(newQueue);
    if (this.masterPlaylist.length > 0) {
      this.masterPlaylist.push(track);
    }
    if (store.shuffle) {
      this.originalUpcomingQueue.push(track);
    }
    this.preloadNextTrack(store);
  }

  public playNext(track: Track): void {
    if (track.unavailable) return;
    const store = usePlayerStore.getState();
    const currentQueue = store.queue;
    const currentIndex = store.currentIndex;

    if (currentQueue.length === 0) {
      void this.playTrack(track, [track]);
      return;
    }

    const nextQueue = [
      ...currentQueue.slice(0, currentIndex + 1),
      track,
      ...currentQueue.slice(currentIndex + 1),
    ];
    store.setQueue(nextQueue);
    if (this.masterPlaylist.length > 0) {
      const currentTrack = store.currentTrack;
      const masterIdx = currentTrack
        ? this.masterPlaylist.findIndex((t) => t.id === currentTrack.id)
        : -1;
      if (masterIdx >= 0) {
        this.masterPlaylist.splice(masterIdx + 1, 0, track);
      } else {
        this.masterPlaylist.push(track);
      }
    }
    if (store.shuffle) {
      this.originalUpcomingQueue.unshift(track);
    }
    this.preloadNextTrack(store);
  }

  public async stopAndClear(): Promise<void> {
    const reported = this.history.flushCurrentTrack();
    if (this.radioAppendTimeout) {
      clearTimeout(this.radioAppendTimeout);
      this.radioAppendTimeout = null;
    }
    this.radioFetchInFlight = null;
    this.lyrics.cancel();
    this.masterPlaylist = [];
    this.originalUpcomingQueue = [];
    this.playlistSource = null;
    this.lastPreloadKey = null;
    this.consecutiveAutoSkips = 0;
    playerRuntime?.stop();
    usePlayerStore.getState().resetPlayback();
    useLyricsStore.getState().reset();
    debouncedStorage.flush();
    await reported;
  }

  public clearQueue(): void {
    usePlayerStore.getState().clearQueue();
    this.masterPlaylist = [];
    this.originalUpcomingQueue = [];
    this.playlistSource = null;
  }

  public syncPlaylistTracks(context: string, tracks: Track[]): void {
    const source = this.playlistSource;
    if (!source || source.context !== context) return;
    const lastBefore = source.tracks[source.tracks.length - 1];
    const added = mergeLoadedTracks(source, tracks);
    if (added.length === 0) return;
    if (source.shuffle) {
      this.refillShuffleWindow();
      return;
    }
    const store = usePlayerStore.getState();
    if (store.queue[store.queue.length - 1] !== lastBefore) return;
    store.setQueue([...store.queue, ...added]);
    this.preloadNextTrack(usePlayerStore.getState());
  }

  private reshufflePlaylist(enabled: boolean): boolean {
    const source = this.playlistSource;
    const store = usePlayerStore.getState();
    const current = store.currentTrack;
    if (!source || !current || store.currentIndex < 0) return false;
    const at = sourceIndexOf(source, current);
    if (at < 0) return false;

    const sourceIds = new Set(source.tracks.map((track) => track.id));
    const extras = store.queue
      .slice(store.currentIndex + 1)
      .filter((track) => !sourceIds.has(track.id));

    this.originalUpcomingQueue = [];
    if (enabled) {
      source.shuffle = new LazyShuffle(source.tracks.length, at);
      usePlayerStore.setState({
        queue: [current, ...extras, ...drawShuffled(source, SHUFFLE_WINDOW)],
        currentIndex: 0,
      });
    } else {
      source.shuffle = null;
      usePlayerStore.setState({
        queue: [
          ...source.tracks.slice(0, at),
          current,
          ...extras,
          ...source.tracks.slice(at + 1),
        ],
        currentIndex: at,
      });
    }
    const after = usePlayerStore.getState();
    this.preloadNextTrack(after);
    this.maybeExtendQueue(
      this.sessionId,
      current.id,
      after.currentIndex,
      after.queue.length,
    );
    return true;
  }

  private refillShuffleWindow(): void {
    const source = this.playlistSource;
    if (!source?.shuffle || source.shuffle.remaining === 0) return;
    const store = usePlayerStore.getState();
    if (store.currentIndex < 0) return;
    const ahead = store.queue.length - 1 - store.currentIndex;
    if (ahead > SHUFFLE_REFILL_AT) return;
    store.setQueue([
      ...store.queue,
      ...drawShuffled(source, SHUFFLE_REFILL_CHUNK),
    ]);
  }

  private drawRestOfShuffle(): void {
    const source = this.playlistSource;
    if (!source?.shuffle || source.shuffle.remaining === 0) return;
    const store = usePlayerStore.getState();
    store.setQueue([
      ...store.queue,
      ...drawShuffled(source, source.shuffle.remaining),
    ]);
  }

  public reorderQueue(fromIndex: number, toIndex: number): void {
    const store = usePlayerStore.getState();
    const queue = [...store.queue];
    if (
      fromIndex < 0 ||
      fromIndex >= queue.length ||
      toIndex < 0 ||
      toIndex >= queue.length ||
      fromIndex === toIndex
    ) {
      return;
    }

    const [movedItem] = queue.splice(fromIndex, 1);
    queue.splice(toIndex, 0, movedItem);

    let newCurrentIndex = store.currentIndex;
    if (store.currentIndex === fromIndex) {
      newCurrentIndex = toIndex;
    } else if (
      fromIndex < store.currentIndex &&
      toIndex >= store.currentIndex
    ) {
      newCurrentIndex -= 1;
    } else if (
      fromIndex > store.currentIndex &&
      toIndex <= store.currentIndex
    ) {
      newCurrentIndex += 1;
    }

    store.setQueue(queue);
    if (newCurrentIndex !== store.currentIndex) {
      store.setCurrentTrack(store.currentTrack, newCurrentIndex);
    }
    this.preloadNextTrack(store);
  }

  // the playing track is not removable from here: skip it instead
  // returns the undo, or null when nothing was removed
  public removeFromQueue(index: number): (() => void) | null {
    const store = usePlayerStore.getState();
    if (
      index < 0 ||
      index >= store.queue.length ||
      index === store.currentIndex
    )
      return null;

    const track = store.queue[index];
    const queue = store.queue.filter((_, i) => i !== index);
    store.setQueue(queue);
    if (index < store.currentIndex) {
      store.setCurrentTrack(store.currentTrack, store.currentIndex - 1);
    }
    const after = usePlayerStore.getState();
    this.preloadNextTrack(after);
    // removing the last upcoming track makes the playing one the last: refill like skipNext does
    if (after.currentTrack)
      this.maybeExtendQueue(
        this.sessionId,
        after.currentTrack.id,
        after.currentIndex,
        after.queue.length,
      );
    // undo only applies to the queue it was made on, not to a queue started or edited since
    return () => {
      if (usePlayerStore.getState().queue === queue)
        this.insertIntoQueue(index, track);
    };
  }

  // undo for removeFromQueue: puts the track back at the position it had
  public insertIntoQueue(index: number, track: Track): void {
    const store = usePlayerStore.getState();
    const at = Math.max(0, Math.min(index, store.queue.length));
    const queue = [...store.queue];
    queue.splice(at, 0, track);
    store.setQueue(queue);
    if (store.currentIndex >= 0 && at <= store.currentIndex) {
      store.setCurrentTrack(store.currentTrack, store.currentIndex + 1);
    }
    this.preloadNextTrack(usePlayerStore.getState());
  }

  public snapshotQueue(): Track[] {
    return [...usePlayerStore.getState().queue];
  }

  private stopPlayback(): void {
    if (playerRuntime) {
      playerRuntime.pause();
    }
  }

  private normalizeQueue(queue: Track[], selected: Track): Track[] {
    if (queue.length === 0) return [selected];
    return queue.map((item) => ({
      ...item,
      coverUrl: item.coverUrl || selected.coverUrl,
      durationMs: item.durationMs ?? 0,
    }));
  }

  private handlePlaybackError(info: {
    trackId: string;
    message: string;
  }): void {
    const store = usePlayerStore.getState();
    if (!store.currentTrack || store.currentTrack.id !== info.trackId) return;

    const track = store.currentTrack;
    const translate = createTranslatorSync(getStoredLocale());
    // youtube refusing every stream is about the connection (vpn, proxy, flagged ip), not this track
    const refused = info.message.startsWith(STREAMS_REFUSED_MESSAGE);
    noteYoutubeTrouble(refused ? "refused" : "failed");

    const activeIssue = useConnectionStatusStore.getState().activeIssue;
    const streamingBlocked =
      activeIssue === "isp_blocked_all" ||
      activeIssue === "youtube_blocked" ||
      activeIssue === "youtube_refused" ||
      activeIssue === "offline";

    if (streamingBlocked) {
      log(
        "yellow",
        "playback",
        `"${track.title}" failed while ${activeIssue} — stopping instead of auto-skipping`,
      );
      showToast(
        translate("connectivity.playback_blocked_toast_title"),
        "info",
        {
          id: "playback-blocked",
          description: translate("connectivity.playback_blocked_toast_desc"),
          action: {
            label: translate("connectivity.degraded_toast_action"),
            onClick: () => useConnectionStatusStore.getState().openModal(),
          },
        },
      );
      this.consecutiveAutoSkips = 0;
      this.stopPlayback();
      store.setStatus("idle");
      store.setPosition(0);
      store.setDuration(0);
      store.setCurrentTrack(null, -1);
      return;
    }
    const refusedToast = {
      description: translate("player.youtube_refused_description"),
    };
    this.consecutiveAutoSkips += 1;

    if (this.consecutiveAutoSkips > MAX_CONSECUTIVE_AUTO_SKIPS) {
      log(
        "red",
        "playback",
        `${this.consecutiveAutoSkips} consecutive tracks failed to play — stopping instead of skipping further`,
      );
      if (refused)
        showToast(
          translate("player.youtube_refused_title"),
          "error",
          refusedToast,
        );
      else
        showToast(
          translate("player.playback_stopped_too_many_errors"),
          "error",
        );
      this.consecutiveAutoSkips = 0;
      this.stopPlayback();
      store.setStatus("idle");
      store.setPosition(0);
      store.setDuration(0);
      store.setCurrentTrack(null, -1);
      return;
    }

    console.error("[PlaybackError]", info.trackId, info.message);
    log(
      "yellow",
      "playback",
      `"${track.title}" failed (${info.message}) — skipping to next`,
    );
    if (refused)
      showToast(
        translate("player.youtube_refused_title"),
        "error",
        refusedToast,
      );
    else
      showToast(translate("player.track_unavailable_title"), "error", {
        description: track.artists
          ? `${track.title} — ${track.artists}`
          : track.title,
      });
    void this.skipNext(false);
  }

  private computeNextIndex(isAutoEnd: boolean = false): number | null {
    const store = usePlayerStore.getState();
    const queueSize = store.queue.length;
    if (queueSize === 0 || store.currentIndex < 0) return null;
    if (isAutoEnd && store.repeat === "one") return store.currentIndex;

    if (store.currentIndex + 1 < queueSize) return store.currentIndex + 1;
    // radio never wraps to its first track; skipNext refills it instead
    if (isRadioContext(store.playbackContext)) return null;
    if (store.repeat === "all" || store.repeat === "one") return 0;
    return null;
  }

  /** queue refill trigger: radio refills early (one track left), autoplay-similar on the last track */
  private maybeExtendQueue(
    session: number,
    seedTrackId: string,
    index: number,
    queueLength: number,
  ): void {
    this.refillShuffleWindow();
    const length = Math.max(
      queueLength,
      usePlayerStore.getState().queue.length,
    );
    const radio = isRadioContext(usePlayerStore.getState().playbackContext);
    const due = radio ? shouldRefillRadio(length, index) : index === length - 1;
    if (due) this.scheduleAppendSimilarTracks(session, seedTrackId);
  }

  private scheduleAppendSimilarTracks(
    session: number,
    seedTrackId: string,
  ): void {
    if (this.radioAppendTimeout) {
      clearTimeout(this.radioAppendTimeout);
      this.radioAppendTimeout = null;
    }

    this.radioAppendTimeout = setTimeout(() => {
      void this.appendSimilarTracksForSeed(session, seedTrackId);
    }, 400);
  }

  private appendSimilarTracksForSeed(
    session: number,
    seedTrackId: string,
  ): Promise<void> {
    if (this.radioFetchInFlight) return this.radioFetchInFlight;
    const run = this.fetchAndAppendSimilarTracks(session, seedTrackId).finally(
      () => {
        if (this.radioFetchInFlight === run) this.radioFetchInFlight = null;
      },
    );
    this.radioFetchInFlight = run;
    return run;
  }

  private async fetchAndAppendSimilarTracks(
    session: number,
    seedTrackId: string,
  ): Promise<void> {
    const currentState = usePlayerStore.getState();
    // radio always continues; plain lists only when "autoplay similar" is on
    const radio = isRadioContext(currentState.playbackContext);
    if (!radio && !continuesWithSimilar(currentState)) return;
    if (isLocalTrackId(seedTrackId)) return;
    const startContext = currentState.playbackContext;

    const historyIds = currentState.queue
      .map((track) => track.id)
      .filter((id) => !isLocalTrackId(id));

    const batch = similarBatchSize(currentState.queue.length);
    let items: ApiRadioTrack[];
    let source: RadioSource;
    try {
      if (isWaveContext(currentState.playbackContext)) {
        items = (
          await api.getWave({
            ...this.waveOptions,
            exclude: historyIds.slice(-300),
            k: batch,
          })
        ).items;
        source = "liner";
      } else {
        const response = await api.getRadio(seedTrackId, {
          history: historyIds.slice(-20),
          k: batch,
        });
        items = response.items;
        source = response.source;
      }
    } catch (error) {
      log(
        "yellow",
        "radio",
        `similar tracks fetch failed: ${error instanceof Error ? error.message : String(error)}`,
      );
      return;
    }

    const state = usePlayerStore.getState();
    // radio: still valid while the same station plays (skipping within it is fine);
    // anything else: only for the exact track session that asked
    if (
      radio
        ? state.playbackContext !== startContext
        : session !== this.sessionId
    )
      return;
    if (!radio && !continuesWithSimilar(state)) return;

    const queuedIds = new Set(state.queue.map((track) => track.id));
    const additions = items
      .map(toClientTrack)
      .filter((track) => !queuedIds.has(track.id) && !isHiddenTrack(track));
    if (additions.length === 0) return;

    const sample = additions
      .slice(0, 3)
      .map((t) => `"${t.title}" by ${t.artists || "Unknown"}`)
      .join(", ");
    log(
      "green",
      "radio",
      `appending ${additions.length} tracks from ${radioSourceLabel(source)} (history=${historyIds.length}): [${sample}]`,
    );
    state.setQueue([...state.queue, ...additions]);
    this.preloadNextTrack(state);
  }

  private async syncDiscordPresence(
    _state: PlayerState,
    _trackChanged: boolean = false,
  ): Promise<void> {}

  private preloadNextTrack(state: PlayerState): void {
    const queue = state.queue;
    const currentIndex = state.currentIndex;
    let nextTrack: Track | null = null;
    if (currentIndex >= 0 && currentIndex < queue.length - 1) {
      nextTrack = queue[currentIndex + 1];
    } else if (
      state.repeat === "all" &&
      queue.length > 0 &&
      !isRadioContext(state.playbackContext)
    ) {
      nextTrack = queue[0];
    }

    if (!nextTrack) {
      this.lastPreloadKey = null;
      return;
    }

    const currentId = state.currentTrack?.id || "none";
    const preloadKey = `${currentId}->${nextTrack.id}`;
    if (this.lastPreloadKey === preloadKey) {
      return;
    }
    this.lastPreloadKey = preloadKey;

    if (nextTrack.coverUrl) {
      void preloadCoverArt(nextTrack.coverUrl);
    }
    if (!isLocalTrackId(nextTrack.id)) {
      void preloadArtistAvatars(nextTrack.artistId, nextTrack.artistList);
    }

    if (!lyricsCache.has(nextTrack.id)) {
      void this.lyrics.prefetchLyrics(nextTrack.id, lyricsHint(nextTrack));
    }

    void linerDb.putTrack(nextTrack);

    if (playerRuntime) {
      void playerRuntime.preloadTrack(nextTrack);
    }
  }

  refreshLyricsOf(trackIds: ReadonlySet<string> | null): void {
    const track = usePlayerStore.getState().currentTrack;
    if (!track || (trackIds && !trackIds.has(track.id))) return;
    this.lyrics.forgetCurrent();
    void this.lyrics.fetchLyricsForTrack(track);
  }
}

export const playerEngine = new PlayerEngine();
