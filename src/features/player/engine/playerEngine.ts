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
  MY_WAVE_CONTEXT_ID,
  isRadioContext,
  isWaveContext,
  shouldRefillMyWave,
  shouldRefillRadio,
} from "./radioMode";
import {
  freshRecommendations,
  spaceArtists,
} from "@/shared/utils/recommendationOrder";
import {
  generateMyWaveBatch,
  resolveWaveSeedForArtist,
} from "@/features/wave/myWaveEngine";
import { useMyWaveStore, type WaveBalance } from "@/features/wave/myWaveStore";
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
import { EQ_MAX_CUSTOM_PRESETS, EQ_PRESET_NAME_MAX } from "./equalizer";
import {
  api,
  ApiError,
  type ApiRadioTrack,
  type LyricsCandidate,
  type PlaybackContext,
  type RecordPlaybackEventRequest,
  type WaveOptions,
} from "@/shared/api";
import { toClientTrack } from "@/shared/api/track";
import type { RadioSource } from "@/shared/api/endpoints/catalog";
import { radioPlayContext } from "@/shared/api/radioOrigin";
import { isHiddenTrack } from "../store/hiddenStore";
import { log } from "@/shared/utils/logger";
import {
  parseRawLyrics,
  useLyricsStore,
  lyricsCache,
  shouldCacheLyricsCandidate,
  compareLyricsCandidates,
  isBetterLyricsCandidate,
  readHeldLyrics,
  storeLyrics,
  needsServerCheck,
  conditionalEtag,
  markLyricsChecked,
  type CachedLyricsItem,
  type LyricsProviderOption,
} from "@/features/lyrics";
import { preloadCoverArt } from "@/features/covers";
import { preloadArtistAvatars } from "@/features/artist/lib/artistAvatar";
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

function shuffleArray(
  array: Track[],
  previous: readonly Track[] = [],
): Track[] {
  const result = [...array];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return spaceArtists(result, previous);
}

function newRadioWaveId(): string {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `wave-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

function toWaveBalance(
  discovery?: WaveOptions["discovery"] | WaveBalance,
): WaveBalance | undefined {
  if (discovery === "familiar" || discovery === "balanced") return discovery;
  if (discovery === "fresh" || discovery === "discovery") return "discovery";
  return undefined;
}

function restoreOriginalRelativeOrder<T>(
  currentUpcoming: T[],
  referenceList: T[],
): T[] {
  if (referenceList.length === 0) return currentUpcoming;
  const originalPosMap = new Map<unknown, number>();
  referenceList.forEach((item: unknown, idx) => {
    const key = (item as { id?: string })?.id ?? item;
    if (!originalPosMap.has(key)) {
      originalPosMap.set(key, idx);
    }
  });

  return [...currentUpcoming].sort((a: unknown, b: unknown) => {
    const keyA = (a as { id?: string })?.id ?? a;
    const keyB = (b as { id?: string })?.id ?? b;
    const posA = originalPosMap.has(keyA)
      ? originalPosMap.get(keyA)!
      : Number.MAX_SAFE_INTEGER;
    const posB = originalPosMap.has(keyB)
      ? originalPosMap.get(keyB)!
      : Number.MAX_SAFE_INTEGER;
    return posA - posB;
  });
}

// "type:id" as the store keeps it; the api takes a type of 1-64 and an id of
// 1-256 characters (400 otherwise)
export function parsePlaybackContext(
  context: string | null,
): PlaybackContext | undefined {
  if (!context) return undefined;
  const [rawType = "", ...rest] = context.split(":");
  const type = rawType.slice(0, 64);
  if (!type) return undefined;
  const id = rest.join(":").slice(0, 256);
  return id ? { type, id } : { type };
}

// the api refuses a play longer than a day (400); no real event comes close
const MAX_EVENT_DURATION_MS = 86_400_000;

// tracks the server answered 404 TRACK_NOT_FOUND for (neither youtube music nor soundcloud
// knows the id): another event for them would only fail the same way
const unknownTrackIds = new Set<string>();

function continuesWithSimilar(state: PlayerState): boolean {
  return (
    state.autoplaySimilar &&
    state.repeat === "off" &&
    !isDailyMixContext(state.playbackContext)
  );
}

type LyricsHint = { title: string; artist: string; durationMs?: number };

function lyricsArtistName(raw: string): string {
  const cleaned = raw
    .replace(/(^|\s)[#@][^\s#@]+/g, " ")
    .replace(/\s+-\s+topic$/i, "")
    .replace(/\s+/g, " ")
    .trim();
  return cleaned || raw.trim();
}

function lyricsHint(track: Track): LyricsHint {
  const artist =
    track.artistList?.[0]?.name || track.artists.split(",")[0] || "";
  return {
    title: track.title,
    artist: lyricsArtistName(artist),
    durationMs: track.durationMs,
  };
}

function radioSourceLabel(source: RadioSource): string {
  return source === "liner"
    ? "LINER radio"
    : `${source.toUpperCase()} radio (fallback)`;
}

// reports each listen to the api (POST playback events): it feeds the user's history and stats
class PlaybackHistoryRecorder {
  private activeTrackId: string | null = null;
  private activeTrack: Track | null = null;
  private playbackSessionId: string = "";
  private listeningSessionId: string = "";
  private lastActivityTime: number = 0;
  private trackDurationMs = 0;
  private playedDurationMs = 0;
  private lastTickTime: number | null = null;
  private completed = false;
  private loopCount = 0;
  private hasSeekBackward = false;
  private context?: PlaybackContext;
  private readonly SESSION_TIMEOUT_MS = 30 * 60 * 1000;

  private getOrCreateListeningSession(): string {
    const now = Date.now();
    if (
      !this.listeningSessionId ||
      now - this.lastActivityTime > this.SESSION_TIMEOUT_MS
    ) {
      this.listeningSessionId =
        typeof crypto !== "undefined" && "randomUUID" in crypto
          ? crypto.randomUUID()
          : `ls_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
    }
    this.lastActivityTime = now;
    return this.listeningSessionId;
  }

  private generatePlaybackSessionId(): string {
    return typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID()
      : `ps_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
  }

  public startTrack(track: Track, contextStr: string | null) {
    this.flushCurrentTrack();

    this.playbackSessionId = this.generatePlaybackSessionId();
    this.activeTrackId = track.id;
    this.activeTrack = track;
    this.trackDurationMs = track.durationMs ?? 0;
    this.playedDurationMs = 0;
    this.lastTickTime = null;
    this.completed = false;
    this.loopCount = 0;
    this.hasSeekBackward = false;
    this.context = radioPlayContext(parsePlaybackContext(contextStr), track.id);
    this.getOrCreateListeningSession();
  }

  public onPlaying() {
    const now = Date.now();
    this.lastTickTime = now;
    this.lastActivityTime = now;
  }

  public onPausedOrStopped() {
    const now = Date.now();
    this.lastActivityTime = now;
    if (this.lastTickTime !== null) {
      const delta = now - this.lastTickTime;
      if (delta > 0 && delta < 10000) {
        this.playedDurationMs += delta;
      }
      this.lastTickTime = null;
    }
  }

  public onTick(isPlaying: boolean) {
    if (!this.activeTrackId) return;

    const now = Date.now();
    this.lastActivityTime = now;

    if (isPlaying) {
      if (this.lastTickTime !== null) {
        const delta = now - this.lastTickTime;
        if (delta > 0 && delta < 5000) {
          this.playedDurationMs += delta;
        }
      }
      this.lastTickTime = now;
    } else {
      this.lastTickTime = null;
    }
  }

  public recordSeekBackward() {
    this.hasSeekBackward = true;
    this.lastActivityTime = Date.now();
  }

  public onTrackCompleted(isRepeatOne: boolean = false) {
    if (!this.activeTrackId) return;
    this.onPausedOrStopped();
    this.completed = true;
    if (isRepeatOne) {
      this.loopCount += 1;
    }
  }

  public flushCurrentTrack(): Promise<void> {
    if (!this.activeTrackId) return Promise.resolve();
    this.onPausedOrStopped();
    let reported: Promise<void> = Promise.resolve();

    const durationMs =
      this.trackDurationMs > 0 ? this.trackDurationMs : this.playedDurationMs;
    const rawRate =
      durationMs > 0
        ? this.playedDurationMs / durationMs
        : this.completed
          ? 1.0
          : 0.0;
    const completionRate = Math.min(1.0, Math.max(0.0, rawRate));
    const isSkipped = !this.completed && this.playedDurationMs < 30000;

    // the api reads the track by id from youtube music or soundcloud; an id no provider knows
    // (404 TRACK_NOT_FOUND) is not reported again this session
    if (
      (this.playedDurationMs >= 3000 || this.completed) &&
      !isLocalTrackId(this.activeTrackId) &&
      !unknownTrackIds.has(this.activeTrackId)
    ) {
      reported = this.sendEvent({
        playbackSessionId: this.playbackSessionId,
        listeningSessionId: this.getOrCreateListeningSession(),
        trackId: this.activeTrackId,
        playedDurationMs: Math.min(
          MAX_EVENT_DURATION_MS,
          Math.round(this.playedDurationMs),
        ),
        trackDurationMs:
          this.trackDurationMs > 0 &&
          this.trackDurationMs <= MAX_EVENT_DURATION_MS
            ? Math.round(this.trackDurationMs)
            : undefined,
        completionRate: Number(completionRate.toFixed(4)),
        completed: this.completed,
        skipped: isSkipped,
        loopCount: Math.min(10_000, this.loopCount),
        hasSeekBackward: this.hasSeekBackward,
        context: this.context,
      });
    }

    this.activeTrackId = null;
    this.activeTrack = null;
    this.playbackSessionId = "";
    this.lastTickTime = null;
    this.playedDurationMs = 0;
    this.completed = false;
    this.loopCount = 0;
    this.hasSeekBackward = false;
    return reported;
  }

  private sendEvent(payload: RecordPlaybackEventRequest): Promise<void> {
    return api.recordPlaybackEvent(payload).then(
      () => undefined,
      (err) => {
        if (err instanceof ApiError && err.code === "TRACK_NOT_FOUND") {
          unknownTrackIds.add(payload.trackId);
        }
        log(
          "yellow",
          "history",
          `playback event report failed: ${err instanceof Error ? err.message : String(err)}`,
        );
      },
    );
  }
}

/**
 * The queue without the tracks the catalog marks `unavailable` (an upcoming album's tracks that
 * are not out yet: every youtube client refuses them, and failing through them one by one would
 * count as errors and stop playback). A picked track that is not out starts the next one that is
 * (wrapping round); null when none is. `index` is the start's place in the new queue, or the
 * caller's own index when nothing was taken out.
 */
export function withoutUnavailable(
  queue: Track[],
  track: Track,
  queueIndex?: number,
): { queue: Track[]; track: Track; index: number | undefined } | null {
  if (!track.unavailable && !queue.some((item) => item.unavailable))
    return { queue, track, index: queueIndex };
  const at =
    queueIndex !== undefined && queue[queueIndex]?.id === track.id
      ? queueIndex
      : queue.findIndex((item) => item.id === track.id);
  const ordered = at >= 0 ? [...queue.slice(at), ...queue.slice(0, at)] : queue;
  const start = track.unavailable
    ? ordered.find((item) => !item.unavailable)
    : at >= 0
      ? queue[at]!
      : track;
  if (!start) return null;
  const playable = queue.filter((item) => !item.unavailable);
  if (playable.length === 0) return { queue: [start], track: start, index: 0 };
  const index = playable.indexOf(start);
  return {
    queue: playable,
    track: start,
    index:
      index >= 0
        ? index
        : Math.max(
            0,
            playable.findIndex((item) => item.id === start.id),
          ),
  };
}

class PlayerEngine {
  private sessionId = 0;
  private lyricsLoadToken = 0;
  private lyricsAbort: AbortController | null = null;
  private currentLyricsTrackId: string | null = null;
  private masterPlaylist: Track[] = [];
  private originalUpcomingQueue: Track[] = [];
  private playlistSource: PlaylistSource | null = null;
  private history = new PlaybackHistoryRecorder();
  private radioAppendTimeout: ReturnType<typeof setTimeout> | null = null;
  private radioWaveId: string | null = null;
  // single in-flight similar-tracks request, so a refill and an end-of-queue wait share it
  private radioFetchInFlight: { key: string; promise: Promise<void> } | null =
    null;
  private waveRefillInFlight: {
    waveId: string;
    promise: Promise<void>;
  } | null = null;
  private consecutiveAutoSkips = 0;
  private lastPreloadKey: string | null = null;
  private inFlightLyricsPrefetches = new Map<string, Promise<void>>();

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
          void this.fetchLyricsForTrack(state.currentTrack);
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
          void this.fetchLyricsForTrack(restoredTrack);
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
    this.radioWaveId = newRadioWaveId();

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
        ...drawShuffled(source, SHUFFLE_WINDOW, [track]),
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
      const shuffledUpcoming = shuffleArray(upcoming, [selectedTrackItem]);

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
      finalQueue = [
        seedTrack,
        ...drawShuffled(source, SHUFFLE_WINDOW, [seedTrack]),
      ];
    } else {
      const remaining = [
        ...tracks.slice(0, seedIndex),
        ...tracks.slice(seedIndex + 1),
      ];
      this.playlistSource = null;
      this.originalUpcomingQueue = [...remaining];
      finalQueue = [seedTrack, ...shuffleArray(remaining, [seedTrack])];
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
    this.radioWaveId = newRadioWaveId();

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
    options: Pick<WaveOptions, "style" | "discovery"> & {
      styleArtist?: string | null;
      balance?: WaveBalance;
    } = {},
  ): Promise<{ ok: true } | { ok: false; code?: string }> {
    const waveStore = useMyWaveStore.getState();
    const balance =
      options.balance ?? toWaveBalance(options.discovery) ?? waveStore.balance;
    if (balance !== waveStore.balance) {
      waveStore.setBalance(balance);
    }

    const store = usePlayerStore.getState();
    this.sessionId += 1;
    const mySession = this.sessionId;
    this.radioFetchInFlight = null;
    this.waveRefillInFlight = null;
    this.radioWaveId = newRadioWaveId();
    const waveId = this.radioWaveId;

    waveStore.setLoading(true, null);

    try {
      const seedTrack = options.styleArtist
        ? await resolveWaveSeedForArtist(options.styleArtist)
        : null;
      const batch = await generateMyWaveBatch({
        balance,
        batchSize: 20,
        waveId,
        seedTrack,
      });
      if (mySession !== this.sessionId) {
        useMyWaveStore.getState().setLoading(false, null);
        return { ok: false };
      }
      const queue = batch.tracks.filter((t) => !isHiddenTrack(t));
      const first = queue[0];
      if (!first) {
        useMyWaveStore.getState().setLoading(false, "empty");
        return { ok: false };
      }

      store.setPlaybackContext(MY_WAVE_CONTEXT_ID);
      if (store.repeat === "all") store.setRepeat("off");
      if (store.shuffle) store.setShuffle(false);
      store.setPlaybackContextCover(first.coverUrl ?? null);
      this.masterPlaylist = [...queue];
      this.originalUpcomingQueue = [];
      this.playlistSource = null;

      store.setQueue(queue);
      store.setCurrentTrack(first, 0);
      store.setPosition(0);
      store.setDuration(first.durationMs ?? 0);
      store.setStatus("loading", null);
      useMyWaveStore.getState().setLoading(false, null);

      if (playerRuntime) {
        void playerRuntime.loadAndPlay(first);
      }

      log(
        "green",
        "wave",
        `started My Wave (${balance}) with ${queue.length} tracks (${batch.familiarCount} familiar, ${batch.discoveryCount} discovery)`,
      );
      this.maybeExtendQueue(mySession, first.id, 0, queue.length);
      return { ok: true };
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      log("yellow", "wave", `failed to start My Wave: ${message}`);
      useMyWaveStore.getState().setLoading(false, message);
      return {
        ok: false,
        code: error instanceof ApiError ? error.code : undefined,
      };
    }
  }

  public async startMyWave(options?: {
    balance?: WaveBalance;
  }): Promise<boolean> {
    const result = await this.startWave(options);
    return result.ok;
  }

  public async startRadioStation(track: Track): Promise<void> {
    if (isLocalTrackId(track.id)) return;
    const store = usePlayerStore.getState();
    this.sessionId += 1;
    const mySession = this.sessionId;
    this.radioFetchInFlight = null;
    this.radioWaveId = newRadioWaveId();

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
      const response = await api.getRadio(track.id, { k: 40 });
      if (mySession !== this.sessionId) return;
      const latestStore = usePlayerStore.getState();
      const existing = latestStore.queue;
      const additions = spaceArtists(
        freshRecommendations(
          response.items.map(toClientTrack),
          existing,
        ).filter((item) => !isHiddenTrack(item)),
        existing,
      ).slice(0, 20);

      if (additions.length > 0) {
        if (latestStore.shuffle) {
          this.originalUpcomingQueue = [
            ...existing.slice(latestStore.currentIndex + 1),
            ...additions,
          ];
        }
        latestStore.setQueue([
          ...existing,
          ...(latestStore.shuffle
            ? shuffleArray(additions, existing)
            : additions),
        ]);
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
      isWaveContext(store.playbackContext) &&
      store.currentTrack
    ) {
      const lengthBefore = store.queue.length;
      const waitSession = this.sessionId;
      store.setStatus("loading", null);
      if (this.radioAppendTimeout) {
        clearTimeout(this.radioAppendTimeout);
        this.radioAppendTimeout = null;
      }
      await this.appendMyWaveTracks(waitSession);
      if (
        waitSession !== this.sessionId ||
        usePlayerStore.getState().status !== "loading"
      )
        return;
      if (usePlayerStore.getState().queue.length > lengthBefore) {
        await this.skipNext(isAutoEnd);
        return;
      }
    }

    if (
      nextIndex === null &&
      (isRadioContext(store.playbackContext) || continuesWithSimilar(store)) &&
      !isLocalTrackId(store.currentTrack?.id) &&
      store.currentTrack
    ) {
      // radio or autoplay-similar ran dry: fetch now and carry on
      const lengthBefore = store.queue.length;
      const waitSession = this.sessionId;
      store.setStatus("loading", null);
      if (this.radioAppendTimeout) {
        clearTimeout(this.radioAppendTimeout);
        this.radioAppendTimeout = null;
      }
      await this.appendSimilarTracksForSeed(waitSession, store.currentTrack.id);
      if (
        waitSession !== this.sessionId ||
        usePlayerStore.getState().status !== "loading"
      )
        return;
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
        const shuffledUpcoming = shuffleArray(upcoming, [current]);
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
    this.waveRefillInFlight = null;
    this.radioWaveId = null;
    this.lyricsAbort?.abort();
    this.lyricsAbort = null;
    this.lyricsLoadToken += 1;
    this.currentLyricsTrackId = null;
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
        queue: [
          current,
          ...extras,
          ...drawShuffled(source, SHUFFLE_WINDOW, [current, ...extras]),
        ],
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
      ...drawShuffled(source, SHUFFLE_REFILL_CHUNK, store.queue),
    ]);
  }

  private drawRestOfShuffle(): void {
    const source = this.playlistSource;
    if (!source?.shuffle || source.shuffle.remaining === 0) return;
    const store = usePlayerStore.getState();
    store.setQueue([
      ...store.queue,
      ...drawShuffled(source, source.shuffle.remaining, store.queue),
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

  /** queue refill trigger: My Wave refills at 3 left, radio at 1 left, autoplay-similar on the last track */
  private maybeExtendQueue(
    session: number,
    seedTrackId: string,
    index: number,
    queueLength: number,
  ): void {
    this.refillShuffleWindow();
    const state = usePlayerStore.getState();
    const length = Math.max(queueLength, state.queue.length);
    if (isWaveContext(state.playbackContext)) {
      if (shouldRefillMyWave(length, index)) {
        this.scheduleAppendMyWave(session);
      }
      return;
    }
    const radio = isRadioContext(state.playbackContext);
    const due = radio ? shouldRefillRadio(length, index) : index === length - 1;
    if (due) this.scheduleAppendSimilarTracks(session, seedTrackId);
  }

  private scheduleAppendMyWave(session: number): void {
    if (this.radioAppendTimeout) {
      clearTimeout(this.radioAppendTimeout);
      this.radioAppendTimeout = null;
    }

    this.radioAppendTimeout = setTimeout(() => {
      void this.appendMyWaveTracks(session);
    }, 300);
  }

  private appendMyWaveTracks(session: number): Promise<void> {
    const state = usePlayerStore.getState();
    if (!isWaveContext(state.playbackContext)) return Promise.resolve();
    if (!this.radioWaveId) this.radioWaveId = newRadioWaveId();
    const waveId = this.radioWaveId;
    if (this.waveRefillInFlight?.waveId === waveId) {
      return this.waveRefillInFlight.promise;
    }
    const run = this.fetchAndAppendMyWaveTracks(session, waveId).finally(() => {
      if (this.waveRefillInFlight?.promise === run) {
        this.waveRefillInFlight = null;
      }
    });
    this.waveRefillInFlight = { waveId, promise: run };
    return run;
  }

  private async fetchAndAppendMyWaveTracks(
    _session: number,
    waveId: string,
  ): Promise<void> {
    const startState = usePlayerStore.getState();
    if (!isWaveContext(startState.playbackContext)) return;
    try {
      const batch = await generateMyWaveBatch({
        currentQueue: startState.queue,
        seedTrack: startState.currentTrack,
        batchSize: 16,
        waveId,
      });
      const latest = usePlayerStore.getState();
      if (
        !isWaveContext(latest.playbackContext) ||
        this.radioWaveId !== waveId
      ) {
        return;
      }
      const existingIds = new Set(latest.queue.map((t) => t.id));
      const additions = batch.tracks.filter(
        (t) => !existingIds.has(t.id) && !isHiddenTrack(t),
      );
      if (additions.length === 0) return;

      log(
        "green",
        "wave",
        `refilled My Wave with ${additions.length} tracks (${batch.familiarCount} familiar, ${batch.discoveryCount} discovery)`,
      );
      latest.setQueue([...latest.queue, ...additions]);
      this.preloadNextTrack(usePlayerStore.getState());
    } catch (error) {
      log(
        "yellow",
        "wave",
        `My Wave refill failed: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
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
    if (session !== this.sessionId) return Promise.resolve();
    const key = isRadioContext(usePlayerStore.getState().playbackContext)
      ? (this.radioWaveId ?? String(session))
      : String(session);
    if (this.radioFetchInFlight?.key === key) {
      return this.radioFetchInFlight.promise;
    }
    const run = this.fetchAndAppendSimilarTracks(session, seedTrackId).finally(
      () => {
        if (this.radioFetchInFlight?.promise === run) {
          this.radioFetchInFlight = null;
        }
      },
    );
    this.radioFetchInFlight = { key, promise: run };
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

    if (!this.radioWaveId) this.radioWaveId = newRadioWaveId();
    const waveId = this.radioWaveId;

    const alternate = radio
      ? currentState.queue
          .slice(-4)
          .reverse()
          .find(
            (track) => track.id !== seedTrackId && !isLocalTrackId(track.id),
          )
      : undefined;
    const seeds = alternate ? [seedTrackId, alternate.id] : [seedTrackId];

    let additions: Track[] = [];
    let source: RadioSource = "liner";
    for (const seed of seeds) {
      let items: ApiRadioTrack[];
      try {
        const response = await api.getRadio(seed, {
          history: historyIds,
          k: 40,
        });
        items = response.items;
        source = response.source;
      } catch (error) {
        log(
          "yellow",
          "radio",
          `similar tracks fetch failed: ${error instanceof Error ? error.message : String(error)}`,
        );
        return;
      }

      const latest = usePlayerStore.getState();
      if (
        radio
          ? latest.playbackContext !== startContext ||
            this.radioWaveId !== waveId
          : session !== this.sessionId || !continuesWithSimilar(latest)
      ) {
        return;
      }

      additions = spaceArtists(
        freshRecommendations(items.map(toClientTrack), latest.queue).filter(
          (track) => !isHiddenTrack(track),
        ),
        latest.queue,
      ).slice(0, 20);
      if (additions.length > 0) break;
    }

    if (additions.length === 0) return;

    const state = usePlayerStore.getState();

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
      void this.prefetchLyrics(nextTrack.id, lyricsHint(nextTrack));
    }

    void linerDb.putTrack(nextTrack);

    if (playerRuntime) {
      void playerRuntime.preloadTrack(nextTrack);
    }
  }

  private async prefetchLyrics(
    trackId: string,
    hint?: LyricsHint,
  ): Promise<void> {
    if (!trackId || isLocalTrackId(trackId)) return;

    if (lyricsCache.has(trackId)) return;
    if (this.inFlightLyricsPrefetches.has(trackId)) {
      return this.inFlightLyricsPrefetches.get(trackId);
    }

    const prefetchPromise = (async () => {
      try {
        const held = await readHeldLyrics(trackId);
        if (held && !needsServerCheck(held, Date.now())) return;

        let bestCandidate: LyricsCandidate | null = null;
        const providers: LyricsProviderOption[] = [];
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 8000);
        let etag: string | undefined;
        for await (const event of api.streamLyrics(
          trackId,
          controller.signal,
          hint,
          held ? conditionalEtag(held) : undefined,
        )) {
          if (event.type === "validator") {
            etag = event.etag;
          } else if (event.type === "unchanged") {
            clearTimeout(timeout);
            void markLyricsChecked(trackId);
            return;
          } else if (event.type === "provider" && event.status === "found") {
            const candidate = event.candidate;
            providers.push({
              provider: candidate.provider,
              syncLevel: candidate.syncLevel,
              quality: candidate.quality.total,
              candidate,
            });
            if (
              shouldCacheLyricsCandidate(candidate) &&
              (!bestCandidate ||
                isBetterLyricsCandidate(candidate, bestCandidate))
            ) {
              bestCandidate = candidate;
            }
          } else if (event.type === "done") {
            break;
          }
        }
        clearTimeout(timeout);

        if (bestCandidate && shouldCacheLyricsCandidate(bestCandidate)) {
          void storeLyrics(trackId, bestCandidate, providers, etag);
        }
      } catch {
      } finally {
        this.inFlightLyricsPrefetches.delete(trackId);
      }
    })();

    this.inFlightLyricsPrefetches.set(trackId, prefetchPromise);
    return prefetchPromise;
  }

  private showLyricsCandidate(
    trackId: string,
    candidate: LyricsCandidate,
    availableProviders: CachedLyricsItem["availableProviders"],
  ): void {
    const parsed = parseRawLyrics(
      candidate.lyrics.content,
      candidate.lyrics.format,
    );
    useLyricsStore.getState().setLyricsState({
      lyricsLoading: false,
      lyricsError: null,
      rawLyrics: candidate.lyrics.content,
      rawFormat: candidate.lyrics.format,
      braccatoLyrics: parsed.braccatoLyrics,
      syncedLines: parsed.syncedLines,
      plainLyrics: parsed.plainLyrics,
      lyricsQuality: candidate.quality.total,
      currentLyricsTrackId: trackId,
      activeProvider: candidate.provider,
      availableProviders,
    });
  }

  private showNoLyrics(trackId: string, lyricsError: string | null): void {
    useLyricsStore.getState().setLyricsState({
      lyricsLoading: false,
      lyricsError,
      rawLyrics: null,
      rawFormat: null,
      braccatoLyrics: [],
      syncedLines: [],
      plainLyrics: null,
      lyricsQuality: 0,
      currentLyricsTrackId: trackId,
      activeProvider: null,
      availableProviders: [],
    });
  }

  refreshLyricsOf(trackIds: ReadonlySet<string> | null): void {
    const track = usePlayerStore.getState().currentTrack;
    if (!track || (trackIds && !trackIds.has(track.id))) return;
    this.currentLyricsTrackId = null;
    void this.fetchLyricsForTrack(track);
  }

  private async fetchLyricsForTrack(track: Track | null): Promise<void> {
    const lyricsStore = useLyricsStore.getState();

    if (!track) {
      this.currentLyricsTrackId = null;
      lyricsStore.reset();
      return;
    }

    const trackId = track.id;
    if (
      this.currentLyricsTrackId === trackId &&
      lyricsStore.currentLyricsTrackId === trackId
    ) {
      return;
    }
    if (isLocalTrackId(trackId)) {
      this.currentLyricsTrackId = trackId;
      ++this.lyricsLoadToken;
      this.lyricsAbort?.abort();
      this.lyricsAbort = null;
      this.showNoLyrics(trackId, null);
      return;
    }

    this.currentLyricsTrackId = trackId;
    const token = ++this.lyricsLoadToken;
    this.lyricsAbort?.abort();
    const controller = new AbortController();
    this.lyricsAbort = controller;
    let bestCandidate: LyricsCandidate | null = null;
    const held = await readHeldLyrics(trackId);
    if (token !== this.lyricsLoadToken || controller.signal.aborted) return;

    if (held) {
      bestCandidate = held.candidate;
      this.showLyricsCandidate(
        trackId,
        held.candidate,
        held.availableProviders,
      );
      log(
        "cyan",
        "lyrics",
        `held ${held.origin} copy for "${track.title}" (checked ${Math.round((Date.now() - held.lastCheckedAt) / 1000)}s ago)`,
      );
      if (!needsServerCheck(held, Date.now())) return;
    } else {
      lyricsStore.setLyricsState({
        lyricsLoading: true,
        lyricsError: null,
        rawLyrics: null,
        rawFormat: null,
        braccatoLyrics: [],
        syncedLines: [],
        plainLyrics: null,
        lyricsQuality: 0,
        currentLyricsTrackId: trackId,
        activeProvider: null,
        availableProviders: [],
      });
    }

    if (this.inFlightLyricsPrefetches.has(trackId)) {
      try {
        await this.inFlightLyricsPrefetches.get(trackId);
        if (token !== this.lyricsLoadToken || controller.signal.aborted) return;
        const fresh = await readHeldLyrics(trackId);
        if (fresh && !needsServerCheck(fresh, Date.now())) {
          this.showLyricsCandidate(
            trackId,
            fresh.candidate,
            fresh.availableProviders,
          );
          return;
        }
      } catch {}
    }

    log("cyan", "lyrics", `fetching for "${track.title}"`);

    try {
      const heldEtag = held ? conditionalEtag(held) : undefined;
      let etag: string | undefined;
      let replacesHeld = Boolean(held);
      for await (const event of api.streamLyrics(
        trackId,
        controller.signal,
        lyricsHint(track),
        heldEtag,
      )) {
        if (token !== this.lyricsLoadToken || controller.signal.aborted) break;

        if (event.type === "validator") {
          etag = event.etag;
        } else if (event.type === "unchanged") {
          log("cyan", "lyrics", "unchanged on the server, keeping the cache");
          void markLyricsChecked(trackId);
          break;
        } else if (event.type === "provider" && event.status === "found") {
          const candidate = event.candidate;
          const currentStore = useLyricsStore.getState();
          const option = {
            provider: candidate.provider,
            syncLevel: candidate.syncLevel,
            quality: candidate.quality.total,
            candidate,
          };
          const replacing =
            replacesHeld && shouldCacheLyricsCandidate(candidate);
          const updatedProviders = replacing
            ? [option]
            : [
                ...currentStore.availableProviders.filter(
                  (p) => p.provider !== candidate.provider,
                ),
                option,
              ].sort((a, b) =>
                compareLyricsCandidates(a.candidate, b.candidate),
              );

          if (replacing) lyricsCache.delete(trackId);
          if (shouldCacheLyricsCandidate(candidate)) {
            lyricsCache.setProvider(trackId, candidate);
          }

          if (
            shouldCacheLyricsCandidate(candidate) &&
            (!bestCandidate ||
              replacing ||
              isBetterLyricsCandidate(candidate, bestCandidate))
          ) {
            bestCandidate = candidate;
            if (replacing) replacesHeld = false;

            const parsed = parseRawLyrics(
              candidate.lyrics.content,
              candidate.lyrics.format,
            );
            if (token !== this.lyricsLoadToken || controller.signal.aborted)
              break;

            useLyricsStore.getState().setLyricsState({
              activeProvider: candidate.provider,
              availableProviders: updatedProviders,
              rawLyrics: candidate.lyrics.content,
              rawFormat: candidate.lyrics.format,
              braccatoLyrics: parsed.braccatoLyrics,
              syncedLines: parsed.syncedLines,
              plainLyrics: parsed.plainLyrics,
              lyricsQuality: candidate.quality.total,
            });
            void storeLyrics(trackId, candidate, updatedProviders, etag);
            log(
              "green",
              "lyrics",
              `candidate ${candidate.provider} q=${candidate.quality.total} sync=${candidate.syncLevel}`,
            );
          } else {
            useLyricsStore.getState().setLyricsState({
              availableProviders: updatedProviders,
            });
            log(
              "yellow",
              "lyrics",
              `skip worse candidate ${candidate.provider} q=${candidate.quality.total}`,
            );
          }
        } else if (event.type === "provider" && event.status === "error") {
          log(
            "yellow",
            "lyrics",
            `provider ${event.provider} error: ${event.message}`,
          );
        } else if (event.type === "done") {
          if (bestCandidate && shouldCacheLyricsCandidate(bestCandidate)) {
            void storeLyrics(
              trackId,
              bestCandidate,
              useLyricsStore.getState().availableProviders,
              etag,
            );
          }
          if (!bestCandidate && event.instrumental) {
            useLyricsStore.getState().setLyricsState({ instrumental: true });
          }
          log(
            "cyan",
            "lyrics",
            event.best
              ? `done, best=${event.best.provider} q=${event.best.quality}`
              : event.instrumental
                ? "done, instrumental"
                : "done, no lyrics found",
          );
          break;
        }
      }
    } catch (error) {
      if (token !== this.lyricsLoadToken || controller.signal.aborted) return;
      log(
        "red",
        "lyrics",
        `stream failed: ${error instanceof Error ? error.message : String(error)}`,
      );
      if (!held) {
        useLyricsStore.getState().setLyricsState({
          lyricsError: "Failed to load lyrics.",
        });
      }
    } finally {
      if (token === this.lyricsLoadToken) {
        useLyricsStore.getState().setLyricsState({ lyricsLoading: false });
      }
    }
  }
}

export const playerEngine = new PlayerEngine();
