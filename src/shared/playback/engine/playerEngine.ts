import { usePlayerStore } from "../store/playerStore";
import {
  type PlayerCommand,
  type PlayerStatus,
  type RepeatMode,
  type PlayerState,
} from "../store/playerStoreTypes";
import { playerRuntime } from "./playerRuntime";
import {
  isDailyMixContext,
  RADIO_QUEUE_SIZE,
  WAVE_CONTEXT_PREFIX,
  isRadioContext,
  shouldRefillRadio,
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
import * as effects from "./audioEffects";
import { EQ_BANDS } from "./equalizer";
import { fitGains } from "./fitGains";
import { withLink, withPitch, withRate } from "./sound";
import { PlaybackFailures } from "./playbackFailures";
import { noteYoutubeTrouble } from "@/shared/connectivity/engine/connectionController";
import { useConnectionStatusStore } from "@/shared/connectivity/store/connectionStatusStore";
import { radioSourceLabel, RadioFeeder } from "./radioFeeder";
import { PlaybackHistoryRecorder } from "./playbackHistory";
import {
  restoreOriginalRelativeOrder,
  shuffleArray,
  withoutUnavailable,
} from "./queueOrder";
import {
  api,
  ApiError,
  type ApiRadioTrack,
  type WaveChoice,
} from "@/shared/api";
import { toClientTrack } from "@/shared/api/track";
import { isHiddenTrack } from "../store/hiddenStore";
import { createTranslatorSync, getStoredLocale } from "@/languages";
import { showToast } from "@/shared/ui";
import { log } from "@/shared/utils/logger";
import { useLyricsStore } from "@/shared/lyrics/store/lyricsStore";
import { lyricsCache } from "@/shared/lyrics/store/lyricsCache";
import {
  lyricsHint,
  TrackLyricsLoader,
} from "@/shared/lyrics/engine/trackLyricsLoader";
import { preloadCoverArt } from "@/shared/cover/coverArt";
import { preloadArtistAvatars } from "@/shared/artist/artistAvatar";
import { linerDb } from "@/shared/storage";
import { debouncedStorage } from "@/shared/utils/storage";
import type { Track } from "@/shared/types";
import { isLocalTrackId } from "@/shared/media/local";
import type {
  PlaybackCommand,
  PlaybackSound,
} from "@/shared/realtime/protocol";
import { toItem } from "../link/items";

export { usePlayerStore, type PlayerStatus, type RepeatMode, type PlayerState };

export interface OwnQueue {
  queue: Track[];
  index: number;
  positionMs: number;
  context: string | null;
  cover: string | null;
  repeat: RepeatMode;
  shuffle: boolean;
}

const OWN_QUEUE = 500;
const OWN_BEFORE = 50;

export interface RemotePlayer {
  command(command: PlaybackCommand): void;
  sound(): PlaybackSound | null;
  load(): void;
}

export interface RoomBridge {
  toggle(): boolean;
  pause(): boolean;
  resume(): boolean;
  silence(): boolean;
  chosen(): void;
  acted(): void;
}

class PlayerEngine {
  private room: RoomBridge | null = null;
  private remote: RemotePlayer | null = null;
  private sessionId = 0;
  private intents = { play: 0, track: 0, seek: 0 };
  private masterPlaylist: Track[] = [];
  private originalUpcomingQueue: Track[] = [];
  private playlistSource: PlaylistSource | null = null;
  private history = new PlaybackHistoryRecorder();
  private lyrics = new TrackLyricsLoader();
  private radio = new RadioFeeder({
    currentSession: () => this.sessionId,
    onAppended: (state) => this.preloadNextTrack(state),
  });
  private failures = new PlaybackFailures({
    stopPlayback: () => this.stopPlayback(),
    skipNext: () => void this.skipNext(false),
    noteYoutubeTrouble,
    streamingIssue: () => useConnectionStatusStore.getState().activeIssue,
    openConnectionHelp: () => useConnectionStatusStore.getState().openModal(),
  });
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
      playerRuntime.onError = (info) => {
        if (usePlayerStore.getState().room) this.waitForRoom(info.trackId);
        else this.failures.handle(info);
      };
      playerRuntime.onOutputLost = () => this.room?.silence() ?? false;
    }

    if (typeof window !== "undefined") {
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
          if (this.remote) {
            void this.lyrics.fetchLyricsForTrack(state.currentTrack);
            return;
          }
          if (state.currentTrack) {
            this.history.startTrack(state.currentTrack, state.playbackContext);
          } else {
            this.history.flushCurrentTrack();
          }
          void this.lyrics.fetchLyricsForTrack(state.currentTrack);
          this.preloadNextTrack(state);
        }

        if (this.remote) return;

        if (state.status === "playing") {
          if (state.currentTrack && !this.history.isRecording())
            this.history.startTrack(state.currentTrack, state.playbackContext);
          this.history.onTick(true);
        } else {
          this.history.onTick(false);
        }

        if (state.status !== prevStatus || newTrack) {
          if (state.status === "playing") {
            this.history.onPlaying();
            this.failures.reset();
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

  public setRemote(remote: RemotePlayer | null): void {
    if (this.remote === remote) return;
    const wasRemote = this.remote !== null;
    this.remote = remote;
    if (remote) {
      this.sessionId += 1;
      this.radio.cancelScheduled();
      this.history.flushCurrentTrack();
      return;
    }
    const { currentTrack, playbackContext } = usePlayerStore.getState();
    if (wasRemote && currentTrack)
      this.history.startTrack(currentTrack, playbackContext);
  }

  public setRoom(room: RoomBridge | null): void {
    this.room = room;
  }

  private intend(kind: keyof PlayerEngine["intents"]): void {
    this.intents = { ...this.intents, [kind]: this.intents[kind] + 1 };
    if (!this.room) return;
    if (kind === "track") this.room.chosen();
    queueMicrotask(() => this.room?.acted());
  }

  private waitForRoom(trackId: string): void {
    const { currentTrack } = usePlayerStore.getState();
    if (currentTrack?.id !== trackId) return;
    const t = createTranslatorSync(getStoredLocale());
    showToast(t("player.room.waiting_next"), "info", {
      id: "room-waiting",
      description: currentTrack.artists
        ? `${currentTrack.title} — ${currentTrack.artists}`
        : currentTrack.title,
    });
  }

  public followRoom(
    track: Track,
    upcoming: Track[],
    positionMs: number,
    controls: boolean,
  ): void {
    const store = usePlayerStore.getState();
    const index = store.queue.findIndex(
      ({ id }, at) => at > store.currentIndex && id === track.id,
    );
    if (controls && index >= 0) {
      void this.loadTrack(
        store.queue[index]!,
        store.queue,
        undefined,
        undefined,
        index,
        true,
        positionMs,
      );
      return;
    }
    const played = store.queueLocked
      ? store.queue.slice(0, store.currentIndex + 1)
      : [];
    this.forgetQueueSources();
    void this.loadTrack(
      track,
      [...played, track, ...upcoming],
      null,
      null,
      played.length,
      true,
      positionMs,
    );
  }

  public showRoom(track: Track, upcoming: Track[], positionMs: number): void {
    const store = usePlayerStore.getState();
    if (store.status === "playing" || store.status === "loading")
      playerRuntime?.stop();
    this.adoptQueue([track, ...upcoming], [track, ...upcoming]);
    store.setPlaybackContext(null);
    store.setPlaybackContextCover(null);
    usePlayerStore.setState({
      currentTrack: track,
      currentIndex: 0,
      durationMs: track.durationMs ?? 0,
      positionMs,
      status: "paused",
      error: null,
    });
    if (this.room && store.room?.live) void playerRuntime?.preloadTrack(track);
  }

  public takeQueue(): OwnQueue | null {
    const store = usePlayerStore.getState();
    const { currentTrack, repeat, shuffle } = store;
    if (!currentTrack || store.currentIndex < 0) return null;
    const from = Math.max(0, store.currentIndex - OWN_BEFORE);
    return {
      queue: store.queue.slice(from, from + OWN_QUEUE),
      index: store.currentIndex - from,
      positionMs: this.getRoomClock().positionMs,
      context: store.playbackContext,
      cover: store.playbackContextCover,
      repeat,
      shuffle,
    };
  }

  public restoreQueue(own: OwnQueue): void {
    const track = own.queue[own.index];
    if (!track) return;
    const store = usePlayerStore.getState();
    if (!this.remote) playerRuntime?.stop();
    this.adoptQueue(own.queue, own.queue);
    store.setQueueLocked(false);
    usePlayerStore.setState({
      currentTrack: track,
      currentIndex: own.index,
      durationMs: track.durationMs ?? 0,
      positionMs: own.positionMs,
      playbackContext: own.context,
      playbackContextCover: own.cover,
      repeat: own.repeat,
      shuffle: own.shuffle,
      status: "paused",
      error: null,
    });
    this.remote?.load();
  }

  public originalOrder(): Track[] | null {
    const list = this.playlistSource?.tracks ?? this.masterPlaylist;
    return list.length > 0 ? list : null;
  }

  public waveSettings() {
    return this.radio.settings();
  }

  public adoptWave(wave: {
    style: string | null;
    discovery: string;
    artists?: string[];
    language?: string;
  }): void {
    this.radio.setWaveOptions({
      style: wave.style ?? undefined,
      discovery: wave.discovery as WaveChoice["discovery"],
      artists: wave.artists,
      language: wave.language as WaveChoice["language"],
    });
  }

  public adoptQueue(queue: Track[], original: Track[]): void {
    this.sessionId += 1;
    this.radio.reset();
    this.forgetQueueSources();
    this.masterPlaylist = [...original];
    usePlayerStore.getState().setQueue(queue);
  }

  public startCurrent(positionMs: number): void {
    const { currentTrack } = usePlayerStore.getState();
    if (!currentTrack) return;
    this.sessionId += 1;
    void playerRuntime?.loadAndPlay(currentTrack, positionMs);
    this.extendQueue();
  }

  public extendQueue(): void {
    const { currentTrack, currentIndex, queue } = usePlayerStore.getState();
    if (!currentTrack) return;
    this.maybeExtendQueue(
      this.sessionId,
      currentTrack.id,
      currentIndex,
      queue.length,
    );
  }

  public jumpTo(index: number): void {
    const { queue } = usePlayerStore.getState();
    const track = queue[index];
    if (track)
      void this.playTrack(track, queue, undefined, undefined, index, true);
  }

  private startSound(track: Track, positionMs = 0): void {
    if (this.remote) this.remote.load();
    else void playerRuntime?.loadAndPlay(track, positionMs);
  }

  private tune(
    change: (sound: PlaybackSound) => Partial<PlaybackSound>,
  ): boolean {
    if (!this.remote) return false;
    const sound = this.remote.sound();
    const trackId = usePlayerStore.getState().currentTrack?.id;
    if (sound && trackId)
      this.remote.command({
        type: "sound",
        trackId,
        sound: { ...sound, ...change(sound) },
      });
    return true;
  }

  private tuneEq(
    change: (eq: PlaybackSound["eq"]) => Partial<PlaybackSound["eq"]>,
  ): boolean {
    return this.tune(({ eq }) => ({ eq: { ...eq, ...change(eq) } }));
  }

  private ask(command: PlaybackCommand): boolean {
    if (!this.remote) return false;
    this.remote.command(command);
    return true;
  }

  private askSkip(type: "next" | "previous"): boolean {
    const trackId = usePlayerStore.getState().currentTrack?.id;
    return !!trackId && this.ask({ type, trackId });
  }

  public subscribe(listener: () => void): () => void {
    return usePlayerStore.subscribe(listener);
  }

  public getSnapshot(): PlayerState {
    return usePlayerStore.getState();
  }

  public getRoomClock() {
    const { currentTrack, positionMs, status } = this.getSnapshot();
    // The UI store only updates on timeupdate, which lags well behind audio.
    const live =
      status === "playing" && currentTrack
        ? playerRuntime?.positionFor(currentTrack.id)
        : null;
    return { positionMs: live ?? positionMs, intents: this.intents };
  }

  public setRoomRateCorrection(factor: number): void {
    playerRuntime?.setRoomRateCorrection(factor);
  }

  public primeUserGesture(): void {}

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

  public setTransportLocked(locked: boolean): void {
    if (usePlayerStore.getState().transportLocked === locked) return;
    // Invalidate an in-flight wave or radio selection before it replaces the shared queue.
    if (locked) this.sessionId += 1;
    usePlayerStore.setState({ transportLocked: locked });
  }

  public async playTrack(
    ...args: Parameters<PlayerEngine["loadTrack"]>
  ): Promise<void> {
    if (usePlayerStore.getState().transportLocked) return;
    this.intend("track");
    return this.loadTrack(...args);
  }

  private async loadTrack(
    track: Track,
    queue?: Track[],
    context?: string | null,
    contextCover?: string | null,
    queueIndex?: number,
    preserveQueue?: boolean,
    startAt = 0,
  ): Promise<void> {
    const store = usePlayerStore.getState();
    if (
      this.remote &&
      queueIndex !== undefined &&
      queue?.length === store.queue.length &&
      store.queue[queueIndex]?.id === track.id
    ) {
      this.remote.command({
        type: "jump",
        index: queueIndex,
        trackId: track.id,
      });
      return;
    }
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
      store.setQueueLocked(false);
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
    store.setPosition(startAt);
    store.setDuration(selectedTrack.durationMs ?? 0);
    store.setStatus("loading", null);

    this.startSound(selectedTrack, startAt);

    this.maybeExtendQueue(
      mySession,
      selectedTrack.id,
      finalIndex,
      finalQueue.length,
    );
  }

  public setQueueLocked(locked: boolean): void {
    const store = usePlayerStore.getState();
    if (store.queueLocked === locked) return;
    if (locked) this.forgetQueueSources();
    store.setQueueLocked(locked);
  }

  private forgetQueueSources(): void {
    this.masterPlaylist = [];
    this.originalUpcomingQueue = [];
    this.playlistSource = null;
    this.radio.cancelScheduled();
  }

  public async playShuffled(
    tracks: Track[],
    context?: string | null,
    contextCover?: string | null,
    startIndex?: number,
  ): Promise<void> {
    if (usePlayerStore.getState().transportLocked) return;
    if (!tracks || tracks.length === 0) return;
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

    this.intend("track");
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

    this.startSound(seedTrack);

    this.maybeExtendQueue(mySession, seedTrack.id, 0, finalQueue.length);
  }

  public async startWave(
    options: WaveChoice = {},
  ): Promise<{ ok: true } | { ok: false; code?: string }> {
    const store = usePlayerStore.getState();
    if (store.transportLocked) return { ok: false };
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

    this.intend("track");
    this.radio.setWaveOptions(options);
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
    this.startSound(first);
    log("green", "radio", `started my wave with ${queue.length} tracks`);
    return { ok: true };
  }

  public async startRadioStation(asked: Track): Promise<void> {
    if (isLocalTrackId(asked.id)) return;
    const store = usePlayerStore.getState();
    if (store.transportLocked) return;
    const current =
      store.currentTrack?.id === asked.id &&
      store.status !== "error" &&
      store.status !== "idle"
        ? store.currentTrack
        : null;
    const track = current ?? asked;
    this.sessionId += 1;
    const mySession = this.sessionId;

    store.setPlaybackContext(`radio:${track.id}`);
    if (store.repeat === "all") store.setRepeat("off");
    if (store.shuffle) store.setShuffle(false);
    store.setPlaybackContextCover(track.coverUrl ?? null);
    store.setQueue([track]);
    this.originalUpcomingQueue = [];
    this.playlistSource = null;

    if (current) {
      usePlayerStore.setState({ currentIndex: 0 });
      this.remote?.load();
      if (store.status === "paused") this.resume();
    } else {
      this.intend("track");
      store.setCurrentTrack(track, 0);
      store.setPosition(0);
      store.setDuration(track.durationMs ?? 0);
      store.setStatus("loading", null);
      this.startSound(track);
    }
    if (this.remote) return;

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
    if (store.transportLocked || this.remote) return;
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

  public pause(source: "local" | "room" = "local"): void {
    const store = usePlayerStore.getState();
    if (source === "local" && this.room?.pause()) return;
    if (store.transportLocked && source !== "room") return;
    if (this.ask({ type: "pause" })) return;
    if (source === "local") this.intend("play");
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

  public resume(source: "local" | "room" = "local"): void {
    const store = usePlayerStore.getState();
    if (source === "local" && this.room?.resume()) return;
    if (store.transportLocked && source !== "room") return;
    if (!store.currentTrack) return;
    if (this.ask({ type: "play" })) return;
    if (source === "local") this.intend("play");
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
    if (this.room?.toggle()) return;
    const store = usePlayerStore.getState();
    if (store.status === "playing" || store.status === "loading") {
      this.pause();
    } else {
      this.resume();
    }
  }

  public async skipNext(isAutoEnd: boolean = false): Promise<void> {
    const store = usePlayerStore.getState();
    if (store.transportLocked && !isAutoEnd) return;
    if (this.askSkip("next")) return;
    if (!isAutoEnd) this.intend("track");
    const nextIndex = this.computeNextIndex(isAutoEnd);

    if (
      nextIndex === null &&
      !store.transportLocked &&
      isRadioContext(store.playbackContext) &&
      store.currentTrack
    ) {
      const lengthBefore = store.queue.length;
      const waitSession = this.sessionId;
      store.setStatus("loading", null);
      this.radio.cancelScheduled();
      await this.radio.appendNow(waitSession, store.currentTrack.id);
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
    if (store.transportLocked || store.queue.length === 0) return;
    if (this.askSkip("previous")) return;

    if (store.positionMs > 3000) {
      this.seek(0);
      return;
    }

    this.intend("track");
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
    if (this.tune((sound) => withRate(sound, rate))) return;
    effects.setPlaybackRate(rate);
  }

  public setPitchSemitones(semitones: number): void {
    if (this.tune((sound) => withPitch(sound, semitones))) return;
    effects.setPitchSemitones(semitones);
  }

  public setIsPitchLinked(linked: boolean): void {
    if (this.tune((sound) => withLink(sound, linked))) return;
    effects.setIsPitchLinked(linked);
  }

  public setKeepSpeedAcrossTracks(keep: boolean): void {
    if (this.tune(() => ({ keep }))) return;
    usePlayerStore.getState().setKeepSpeedAcrossTracks(keep);
  }

  public setIsReverbEnabled(enabled: boolean): void {
    if (this.tune(() => ({ reverb: enabled }))) return;
    effects.setIsReverbEnabled(enabled);
  }

  public setReverbLevel(level: number): void {
    if (this.tune(() => ({ level }))) return;
    effects.setReverbLevel(level);
  }

  public setIsEqEnabled(enabled: boolean): void {
    if (this.tuneEq(() => ({ on: enabled }))) return;
    effects.setIsEqEnabled(enabled);
  }

  public setEqGains(gains: number[]): void {
    if (this.tuneEq(() => ({ gains }))) return;
    effects.setEqGains(gains);
  }

  public setTrackSpeedPitchSaved(saved: boolean): void {
    if (this.tune(() => ({ own: saved }))) return;
    usePlayerStore.getState().setTrackSpeedPitchSaved(saved);
  }

  public setTrackEqSaved(saved: boolean): void {
    if (this.tuneEq(() => ({ own: saved }))) return;
    usePlayerStore.getState().setTrackEqSaved(saved);
  }

  public saveEqPreset(name: string): void {
    const eq = this.remote?.sound()?.eq;
    effects.saveEqPreset(name, eq && fitGains(eq.bands, eq.gains, EQ_BANDS));
  }

  public deleteEqPreset(id: string): void {
    effects.deleteEqPreset(id);
  }

  public resetSpeedAndPitch(): void {
    if (this.tune(() => ({ rate: 1, pitch: 0 }))) return;
    usePlayerStore.getState().resetSpeedAndPitch();
  }

  public setRepeat(mode: RepeatMode): void {
    const store = usePlayerStore.getState();
    if (
      store.room ||
      store.transportLocked ||
      this.ask({ type: "repeat", mode })
    )
      return;
    store.setRepeat(mode);
  }

  public setShuffle(enabled: boolean): void {
    const store = usePlayerStore.getState();
    if (store.transportLocked || store.shuffle === enabled) return;
    if (this.ask({ type: "shuffle", on: enabled })) return;
    store.setShuffle(enabled);
    if (store.queueLocked) return;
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

  public seek(
    positionMs: number,
    autoPlay: boolean = false,
    source: "local" | "room" = "local",
  ): void {
    const store = usePlayerStore.getState();
    if (store.transportLocked && source !== "room") return;
    if (source === "local") this.intend("seek");
    const currentMs = store.positionMs;
    const durationMs = store.durationMs || store.currentTrack?.durationMs || 0;
    const nextMs = Math.round(
      Math.max(0, Math.min(durationMs || positionMs, positionMs)),
    );

    if (nextMs < currentMs - 3000 && !this.remote) {
      this.history.recordSeekBackward();
    }

    if (this.remote && store.currentTrack) {
      this.remote.command({
        type: "seek",
        trackId: store.currentTrack.id,
        positionMs: nextMs,
      });
      if (autoPlay && store.status !== "playing")
        this.remote.command({ type: "play" });
      return;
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
    if (track.unavailable || usePlayerStore.getState().transportLocked) return;
    if (this.ask({ type: "put", item: toItem(track, 0), next: false })) return;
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
    if (track.unavailable || usePlayerStore.getState().transportLocked) return;
    if (this.ask({ type: "put", item: toItem(track, 0), next: true })) return;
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
    this.radio.reset();
    this.lyrics.cancel();
    this.masterPlaylist = [];
    this.originalUpcomingQueue = [];
    this.playlistSource = null;
    this.lastPreloadKey = null;
    this.failures.reset();
    playerRuntime?.stop();
    usePlayerStore.getState().resetPlayback();
    useLyricsStore.getState().reset();
    debouncedStorage.flush();
    await reported;
  }

  public setUpcoming(tracks: Track[]): void {
    const store = usePlayerStore.getState();
    if (store.currentIndex < 0) return;
    const queue = [...store.queue.slice(0, store.currentIndex + 1), ...tracks];
    this.masterPlaylist = [...queue];
    this.originalUpcomingQueue = [];
    this.playlistSource = null;
    store.setQueue(queue);
    this.preloadNextTrack(usePlayerStore.getState());
  }

  public clearQueue(): void {
    const store = usePlayerStore.getState();
    if (store.queueLocked || store.transportLocked) return;
    if (this.ask({ type: "clear" })) return;
    store.clearQueue();
    this.masterPlaylist = [];
    this.originalUpcomingQueue = [];
    this.playlistSource = null;
  }

  public syncPlaylistTracks(context: string, tracks: Track[]): void {
    const source = this.playlistSource;
    if (
      usePlayerStore.getState().transportLocked ||
      this.remote ||
      !source ||
      source.context !== context
    )
      return;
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
      store.queueLocked ||
      store.transportLocked ||
      fromIndex < 0 ||
      fromIndex >= queue.length ||
      toIndex < 0 ||
      toIndex >= queue.length ||
      fromIndex === toIndex
    ) {
      return;
    }

    if (
      this.ask({
        type: "move",
        from: fromIndex,
        to: toIndex,
        trackId: queue[fromIndex]!.id,
      })
    )
      return;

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

  public removeFromQueue(index: number): (() => void) | null {
    const store = usePlayerStore.getState();
    if (
      store.queueLocked ||
      store.transportLocked ||
      index < 0 ||
      index >= store.queue.length ||
      index === store.currentIndex
    )
      return null;

    const track = store.queue[index];
    if (this.ask({ type: "remove", index, trackId: track.id }))
      return () => this.insertIntoQueue(index, track);
    const queue = store.queue.filter((_, i) => i !== index);
    store.setQueue(queue);
    if (index < store.currentIndex) {
      store.setCurrentTrack(store.currentTrack, store.currentIndex - 1);
    }
    const after = usePlayerStore.getState();
    this.preloadNextTrack(after);
    if (after.currentTrack)
      this.maybeExtendQueue(
        this.sessionId,
        after.currentTrack.id,
        after.currentIndex,
        after.queue.length,
      );
    return () => {
      if (usePlayerStore.getState().queue === queue)
        this.insertIntoQueue(index, track);
    };
  }

  public insertIntoQueue(index: number, track: Track): void {
    const store = usePlayerStore.getState();
    if (store.transportLocked) return;
    const at = Math.max(0, Math.min(index, store.queue.length));
    if (this.ask({ type: "put", item: toItem(track, 0), next: false })) {
      this.ask({
        type: "move",
        from: store.queue.length,
        to: at,
        trackId: track.id,
      });
      return;
    }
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

  private computeNextIndex(isAutoEnd: boolean = false): number | null {
    const store = usePlayerStore.getState();
    const queueSize = store.queue.length;
    if (queueSize === 0 || store.currentIndex < 0) return null;
    // A listener may advance naturally, but never loop a personal repeat setting.
    if (store.transportLocked)
      return store.queueLocked && store.currentIndex + 1 < queueSize
        ? store.currentIndex + 1
        : null;
    if (isAutoEnd && store.repeat === "one") return store.currentIndex;

    if (store.currentIndex + 1 < queueSize) return store.currentIndex + 1;
    if (isRadioContext(store.playbackContext)) return null;
    if (store.repeat === "all" || store.repeat === "one") return 0;
    return null;
  }

  private maybeExtendQueue(
    session: number,
    seedTrackId: string,
    index: number,
    queueLength: number,
  ): void {
    if (this.remote) return;
    this.refillShuffleWindow();
    const length = Math.max(
      queueLength,
      usePlayerStore.getState().queue.length,
    );
    const radio = isRadioContext(usePlayerStore.getState().playbackContext);
    const due = radio ? shouldRefillRadio(length, index) : index === length - 1;
    if (due) this.radio.schedule(session, seedTrackId);
  }

  private async syncDiscordPresence(
    _state: PlayerState,
    _trackChanged: boolean = false,
  ): Promise<void> {}

  private preloadNextTrack(state: PlayerState): void {
    if (this.remote) return;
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
