import { usePlayerStore } from "../store/playerStore";
import { ApiError } from "@/shared/api";
import { log, logger } from "@/shared/utils/logger";
import { linerDb, audioCache } from "@/shared/storage";
import type { Track } from "@/shared/types";
import { markLinerStreamFailed } from "@/shared/media/liner/linerPlayback";
import { isLocalTrackId } from "@/shared/media/local";
import { isSavedTrack } from "@/shared/media/saved";
import { pitchShifter } from "./pitchShifter";
import { OutputDeviceRouter } from "./outputDeviceRouter";
import {
  setupMediaSessionActions,
  syncMediaSessionPosition,
  syncMediaSessionState,
  updateMediaSessionMetadata,
} from "./mediaSession";
import { cacheAudioInBackground, downloadAudioBlob } from "./audioDownload";
import {
  readNerdStats,
  type PlayerNerdStats,
  type StreamMeta,
} from "./nerdStats";
import { FLAT_EQ, isEqActive } from "./equalizer";
import { resolvePlaybackStream } from "./streamResolver";
import { type PlaybackStream } from "./playbackStream";
import { logNowPlaying, getStreamOrigin } from "./nowPlayingLog";
import {
  isBotCheckError,
  isYoutubeSignInDeclined,
  isYoutubeSignedIn,
  prefersSignInPrompt,
  requestYoutubeSignIn,
  toVideoId,
} from "@/shared/youtube";
import { bestEffort } from "@/shared/lib/bestEffort";

const RECOVERY_HOLD_MS = 3000;
const WAITING_GRACE_MS = 300;

export type { PlayerNerdStats };

export class PlayerRuntime {
  private audio: HTMLAudioElement;
  private output: OutputDeviceRouter;
  private roomRateCorrection = 1;
  private currentTrackId: string | null = null;
  private loadEpoch = 0;
  private loadAbortController: AbortController | null = null;
  private isResetting = false;
  private fadeTimer: ReturnType<typeof setTimeout> | null = null;
  private loadStartTime = 0;
  private ttfbMs = 0;
  private activePlayPromise: Promise<void> | null = null;
  private activeBlobUrl: string | null = null;
  private releaseActiveStream: (() => void) | null = null;
  private attachedTrackId: string | null = null;
  private attachedFromLiner = false;
  private preloadingTrackId: string | null = null;
  private preloadingPromise: Promise<void> | null = null;
  private preloadAbortController: AbortController | null = null;
  private backgroundCacheAbortController: AbortController | null = null;
  private currentSessionExpiresAt: number | null = null;
  private recoveryAttempts = 0;
  private recoveryHoldUntilMs: number | null = null;
  private waitingTimer: ReturnType<typeof setTimeout> | null = null;
  private streamMeta: StreamMeta | null = null;
  public getNerdStats(): PlayerNerdStats {
    return readNerdStats({
      audio: this.audio,
      streamMeta: this.streamMeta,
      currentTrackId: this.currentTrackId,
      ttfbMs: this.ttfbMs,
      expiresAtMs: this.currentSessionExpiresAt,
      recoveryAttempts: this.recoveryAttempts,
      isBlobUrl: Boolean(this.activeBlobUrl),
    });
  }

  public onEnded?: () => void;
  public onOutputLost?: () => boolean;
  public onError?: (info: { trackId: string; message: string }) => void;

  constructor() {
    const win =
      typeof window !== "undefined"
        ? (window as Window & { __liner_audio?: HTMLAudioElement })
        : null;
    let audio =
      win?.__liner_audio ||
      (typeof document !== "undefined"
        ? (document.getElementById("liner-audio") as HTMLAudioElement | null)
        : null);
    if (!audio) {
      audio = new Audio();
      audio.id = "liner-audio";
      audio.crossOrigin = "anonymous";
      audio.preload = "auto";
      if (typeof document !== "undefined") {
        document.body.appendChild(audio);
      }
    }
    if (win) {
      win.__liner_audio = audio;
    }
    this.audio = audio;
    this.output = new OutputDeviceRouter(audio, () => {
      if (!this.onOutputLost?.()) this.pause();
    });
    this.setupAudioListeners(this.audio);

    const initialVolume = usePlayerStore.getState().volume;
    this.audio.volume = initialVolume;
    this.applyPlaybackRateAndPitch();
    void this.output.apply(usePlayerStore.getState().audioOutputDeviceId);
    log("cyan", "boot", `volume ${initialVolume}`);

    usePlayerStore.subscribe((state, prevState) => {
      if (state.room?.muted !== prevState.room?.muted)
        this.audio.muted = !!state.room?.muted;
      if (
        state.status !== prevState.status ||
        state.room?.muted !== prevState.room?.muted
      )
        syncMediaSessionState(state.status, state.room?.muted);
      if (
        state.status !== "playing" ||
        state.currentTrack?.id !== prevState.currentTrack?.id ||
        state.roomSpeedLocked === null
      )
        this.setRoomRateCorrection(1);
      if (state.status !== prevState.status) {
      }
      if (state.volume !== prevState.volume) {
        this.cancelFade();
        if (!this.audio.paused) {
          this.audio.volume = state.volume;
        }
      }
      if (state.audioOutputDeviceId !== prevState.audioOutputDeviceId) {
        void this.output.apply(state.audioOutputDeviceId);
      }
      if (
        state.playbackRate !== prevState.playbackRate ||
        state.isPitchLinked !== prevState.isPitchLinked ||
        state.pitchSemitones !== prevState.pitchSemitones ||
        state.isReverbEnabled !== prevState.isReverbEnabled ||
        state.reverbLevel !== prevState.reverbLevel ||
        state.isEqEnabled !== prevState.isEqEnabled ||
        state.eqGains !== prevState.eqGains
      ) {
        const rate = state.playbackRate ?? 1;
        const preservesPitch = !state.isPitchLinked;
        this.applyPlaybackRateAndPitch(rate, preservesPitch);
      }
    });

    this.output.watch();
    setupMediaSessionActions();
    log("green", "boot", "player runtime initialized");
  }

  private syncPosition() {
    if (this.attachedTrackId !== this.currentTrackId) return;
    syncMediaSessionPosition(this.audio);
  }

  private setupAudioListeners(audioEl: HTMLAudioElement) {
    audioEl.addEventListener("timeupdate", () => {
      if (this.isResetting || audioEl !== this.audio) return;
      if (!this.currentTrackId) return;
      if (usePlayerStore.getState().status === "loading") return;
      if (Number.isNaN(audioEl.currentTime)) return;

      const posMs = Math.round(audioEl.currentTime * 1000);
      usePlayerStore.getState().setPosition(posMs);
      if (
        this.recoveryHoldUntilMs !== null &&
        posMs >= this.recoveryHoldUntilMs
      ) {
        this.recoveryHoldUntilMs = null;
        this.recoveryAttempts = 0;
      }
    });

    audioEl.addEventListener("durationchange", () => {
      if (this.isResetting || audioEl !== this.audio) return;
      if (!this.currentTrackId) return;
      if (Number.isNaN(audioEl.duration) || audioEl.duration <= 0) return;

      usePlayerStore
        .getState()
        .setDuration(Math.round(audioEl.duration * 1000));
      this.syncPosition();
    });

    for (const type of [
      "seeked",
      "ratechange",
      "play",
      "pause",
      "loadedmetadata",
    ]) {
      audioEl.addEventListener(type, () => {
        if (this.isResetting || audioEl !== this.audio) return;
        this.syncPosition();
      });
    }

    audioEl.addEventListener("waiting", () => {
      if (this.isResetting || audioEl !== this.audio) return;
      log("yellow", "audio", "buffering (waiting)");
      if (this.waitingTimer) clearTimeout(this.waitingTimer);
      this.waitingTimer = setTimeout(() => {
        this.waitingTimer = null;
        if (audioEl !== this.audio || audioEl.paused || audioEl.readyState >= 3)
          return;
        if (usePlayerStore.getState().status === "playing") {
          usePlayerStore.getState().setStatus("loading");
        }
      }, WAITING_GRACE_MS);
    });

    for (const type of ["playing", "seeked", "canplay", "pause", "emptied"]) {
      audioEl.addEventListener(type, () => {
        if (audioEl !== this.audio || !this.waitingTimer) return;
        if (type === "seeked" && audioEl.readyState < 3) return;
        clearTimeout(this.waitingTimer);
        this.waitingTimer = null;
      });
    }

    audioEl.addEventListener("ended", () => {
      if (this.isResetting || audioEl !== this.audio) return;
      if (!this.currentTrackId) return;
      if (this.attachedTrackId !== this.currentTrackId) return;

      const duration = audioEl.duration;
      const currentTime = audioEl.currentTime;
      if (duration > 0 && currentTime >= Math.max(0, duration - 1.5)) {
        log("cyan", "audio", "ended — skipping to next");
        this.onEnded?.();
        const state = usePlayerStore.getState();
        state.dispatch({ type: "SKIP_NEXT", isAutoEnd: true });
      }
    });

    audioEl.addEventListener("playing", () => {
      if (this.isResetting || audioEl !== this.audio) return;
      log("green", "audio", "playing");
      if (this.recoveryHoldUntilMs === null) this.recoveryAttempts = 0;
      this.applyPlaybackRateAndPitch();

      if (!this.currentTrackId || audioEl.paused) return;
      const currentStatus = usePlayerStore.getState().status;
      if (currentStatus !== "paused") {
        usePlayerStore.getState().setStatus("playing");
      }
    });

    audioEl.addEventListener("pause", () => {
      if (this.isResetting || audioEl !== this.audio) return;
      log("cyan", "audio", "paused");
      const st = usePlayerStore.getState().status;
      if (st === "playing") {
        usePlayerStore.getState().setStatus("paused");
      }
    });

    audioEl.addEventListener("error", () => {
      if (this.isResetting || audioEl !== this.audio) return;
      if (
        !this.currentTrackId ||
        !audioEl.src ||
        audioEl.src === window.location.href
      )
        return;
      if (this.attachedTrackId !== this.currentTrackId) return;

      const message = audioEl.error?.message || "Audio playback error";
      const code = audioEl.error?.code;
      logger.error(
        "AudioElementError",
        "",
        this.currentTrackId,
        code,
        message,
        audioEl.src,
      );
      log("red", "audio", `error (code ${code}): ${message}`);

      if (this.attachedFromLiner) {
        this.attachedFromLiner = false;
        markLinerStreamFailed(`media error ${code}`);
      }

      if (this.activeBlobUrl) {
        URL.revokeObjectURL(this.activeBlobUrl);
        this.activeBlobUrl = null;
        void linerDb.deleteAudio(this.currentTrackId);
        audioCache.deleteAudio(this.currentTrackId);
      }

      const store = usePlayerStore.getState();
      const currentTrack = store.currentTrack;
      const posMs =
        Number.isFinite(audioEl.currentTime) && audioEl.currentTime > 0
          ? Math.round(audioEl.currentTime * 1000)
          : store.positionMs;

      if (
        currentTrack &&
        currentTrack.id === this.currentTrackId &&
        this.recoveryAttempts < 1
      ) {
        this.recoveryAttempts++;
        this.recoveryHoldUntilMs = posMs + RECOVERY_HOLD_MS;
        log(
          "yellow",
          "playback",
          `audio error encountered — recovering via cache/stream at ${posMs}ms`,
        );
        void this.loadAndPlay(currentTrack, posMs, true);
        return;
      }

      usePlayerStore.getState().setStatus("error", message);
      this.onError?.({ trackId: this.currentTrackId, message });
    });
  }

  public getCurrentTrackId(): string | null {
    return this.currentTrackId;
  }

  public hasLoadedSourceFor(trackId: string): boolean {
    const isExpired =
      this.currentSessionExpiresAt !== null &&
      Date.now() >= this.currentSessionExpiresAt - 15_000;
    return (
      this.currentTrackId === trackId &&
      this.attachedTrackId === trackId &&
      Boolean(this.audio.currentSrc || this.audio.src) &&
      this.audio.src !== window.location.href &&
      !this.audio.error &&
      !isExpired
    );
  }

  public positionFor(trackId: string): number | null {
    return this.attachedTrackId === trackId &&
      this.currentTrackId === trackId &&
      !this.audio.paused &&
      Number.isFinite(this.audio.currentTime)
      ? Math.round(this.audio.currentTime * 1000)
      : null;
  }

  public setRoomRateCorrection(factor: number): void {
    if (factor === this.roomRateCorrection) return;
    const wasCorrecting = this.roomRateCorrection !== 1;
    this.roomRateCorrection = factor;
    if (wasCorrecting && factor !== 1) {
      // No graph changes while the correction tapers.
      bestEffort(() => {
        this.audio.playbackRate =
          usePlayerStore.getState().playbackRate * factor;
      });
    } else {
      this.applyPlaybackRateAndPitch();
    }
  }

  public applyPlaybackRateAndPitch(
    rate?: number,
    preservesPitch?: boolean,
  ): void {
    if (!this.audio) return;
    const store = usePlayerStore.getState();
    const targetRate = rate ?? store.playbackRate ?? 1;
    const targetPreserves =
      preservesPitch ??
      (store.isPitchLinked !== undefined ? !store.isPitchLinked : true);

    bestEffort(() => {
      this.audio.preservesPitch =
        targetPreserves || this.roomRateCorrection !== 1;
      this.audio.defaultPlaybackRate = targetRate;
      this.audio.playbackRate = targetRate * this.roomRateCorrection;
    });

    try {
      // When speed and pitch are linked, reproduce the nominal pitch with
      // the existing shifter so that only the clock, not the key, changes.
      const linked = store.isPitchLinked ?? true;
      const isPitchLinked = linked && this.roomRateCorrection === 1;
      const pitchSemitones =
        linked && !isPitchLinked
          ? 12 * Math.log2(targetRate)
          : (store.pitchSemitones ?? 0);
      const isReverbEnabled = store.isReverbEnabled ?? false;
      const reverbLevel = store.reverbLevel ?? 0.35;
      const isEqEnabled = store.isEqEnabled ?? false;
      const eqGains = store.eqGains ?? FLAT_EQ;
      const needsEffects =
        isReverbEnabled ||
        isEqActive(isEqEnabled, eqGains) ||
        (!isPitchLinked && Math.abs(pitchSemitones) >= 0.05);
      if (!needsEffects && !pitchShifter.isAttached()) return;
      pitchShifter.attach(this.audio);
      pitchShifter.update({
        pitchSemitones,
        isPitchLinked,
        isReverbEnabled,
        reverbLevel,
        isEqEnabled,
        eqGains,
      });
    } catch (err) {
      logger.error("PlayerRuntime", "applyPlaybackRateAndPitch error:", err);
    }
  }

  private cancelFade(): void {
    if (this.fadeTimer !== null) {
      clearTimeout(this.fadeTimer);
      this.fadeTimer = null;
    }
  }

  private fadeVolume(
    targetVolume: number,
    durationMs: number = 180,
    onComplete?: () => void,
  ): void {
    this.cancelFade();
    const startVolume = this.audio.volume;
    const diff = targetVolume - startVolume;
    if (Math.abs(diff) < 0.001 || durationMs <= 0) {
      this.audio.volume = Math.max(0, Math.min(1, targetVolume));
      onComplete?.();
      return;
    }

    const startTime = performance.now();

    const tick = () => {
      const now = performance.now();
      const elapsed = now - startTime;
      const progress = Math.min(elapsed / durationMs, 1);
      const eased = 0.5 - 0.5 * Math.cos(progress * Math.PI);
      const current = startVolume + diff * eased;
      this.audio.volume = Math.max(0, Math.min(1, current));

      if (progress < 1) {
        this.fadeTimer = setTimeout(tick, 16);
      } else {
        this.fadeTimer = null;
        this.audio.volume = Math.max(0, Math.min(1, targetVolume));
        onComplete?.();
      }
    };

    this.fadeTimer = setTimeout(tick, 16);
  }

  private releaseStream() {
    this.releaseActiveStream?.();
    this.releaseActiveStream = null;
  }

  private watchFullSource(trackId: string, stream: PlaybackStream) {
    const { completed, needsFullSource } = stream;
    if (!completed || !needsFullSource) return;
    void completed
      .then((blob) => {
        if (this.currentTrackId !== trackId || this.audio.src !== stream.url)
          return;
        if (needsFullSource()) this.swapToFullSource(blob);
      })
      .catch(() => undefined);
  }

  private swapToFullSource(blob: Blob) {
    const position = this.audio.currentTime;
    const wasPlaying = !this.audio.paused;
    const url = URL.createObjectURL(blob);
    this.isResetting = true;
    this.releaseStream();
    if (this.activeBlobUrl) URL.revokeObjectURL(this.activeBlobUrl);
    this.activeBlobUrl = url;
    this.audio.src = url;
    this.attachedFromLiner = false;
    this.applyPlaybackRateAndPitch();
    const settle = () => {
      this.isResetting = false;
    };
    this.audio.addEventListener(
      "loadedmetadata",
      () => {
        this.audio.currentTime = position;
        if (wasPlaying) void this.audio.play().then(settle, settle);
        else settle();
      },
      { once: true },
    );
    log("cyan", "playback", "switched to the fully downloaded source");
  }

  private safeResetAudioElement() {
    this.isResetting = true;
    this.currentSessionExpiresAt = null;
    try {
      this.cancelFade();
      this.audio.pause();
      this.releaseStream();
      if (this.activeBlobUrl) {
        URL.revokeObjectURL(this.activeBlobUrl);
        this.activeBlobUrl = null;
      }
      this.audio.removeAttribute("src");
      this.audio.load();
      this.attachedTrackId = null;
    } catch {
      return;
    } finally {
      this.isResetting = false;
    }
  }

  private pauseForTransition() {
    this.isResetting = true;
    this.currentSessionExpiresAt = null;
    try {
      this.cancelFade();
      this.audio.pause();
    } catch {
      return;
    } finally {
      this.isResetting = false;
    }
  }

  private attachSource(url: string, isBlob: boolean, trackId: string) {
    const previousBlob = this.activeBlobUrl;
    this.audio.src = url;
    this.activeBlobUrl = isBlob ? url : null;
    this.attachedTrackId = trackId;
    this.attachedFromLiner = false;
    if (previousBlob && previousBlob !== url) URL.revokeObjectURL(previousBlob);
  }

  public cancelPendingLoad(): void {
    this.loadEpoch += 1;
    this.loadAbortController?.abort();
    this.loadAbortController = null;
    this.backgroundCacheAbortController?.abort();
    this.backgroundCacheAbortController = null;
    this.currentTrackId = null;
    this.currentSessionExpiresAt = null;
    this.recoveryAttempts = 0;
    this.recoveryHoldUntilMs = null;
    this.safeResetAudioElement();
    usePlayerStore.getState().setStatus("paused");
    log("cyan", "playback", "pending load cancelled");
  }

  public async preloadTrack(track: Track): Promise<void> {
    if (isLocalTrackId(track.id) || isSavedTrack(track.id)) return;
    if (this.currentTrackId === track.id) return;
    if (this.preloadingTrackId === track.id) return;

    const cached = await linerDb.getAudio(track.id);
    if (cached) return;

    this.preloadAbortController?.abort();
    const controller = new AbortController();
    this.preloadAbortController = controller;
    this.preloadingTrackId = track.id;

    const generation = audioCache.currentGeneration();
    const promise = (async () => {
      try {
        const stream = await resolvePlaybackStream(track, controller.signal);
        if (controller.signal.aborted) return;

        const blob = await downloadAudioBlob(stream, controller.signal);
        if (!blob || controller.signal.aborted) return;
        if (generation !== audioCache.currentGeneration()) return;
        await linerDb.putTrack(track);
        if (
          !(await audioCache.saveAudioBlob(
            track.id,
            blob,
            blob.type,
            generation,
          ))
        )
          return;
        log(
          "green",
          "preload",
          `preloaded audio: "${track.title}" (${Math.round(blob.size / 1024)} KB)`,
        );
      } catch {
        return;
      } finally {
        if (this.preloadingTrackId === track.id) {
          this.preloadingTrackId = null;
          this.preloadingPromise = null;
          this.preloadAbortController = null;
        }
      }
    })();

    this.preloadingPromise = promise;
    await promise;
  }

  private pendingStartPositionMs = 0;

  public stop(): void {
    this.cancelPendingLoad();
    updateMediaSessionMetadata(null);
    if (typeof navigator !== "undefined" && "mediaSession" in navigator) {
      bestEffort(() => (navigator.mediaSession.playbackState = "none"));
    }
  }

  public setPendingSeek(positionMs: number): void {
    this.pendingStartPositionMs = positionMs;
    usePlayerStore.getState().setPosition(positionMs);
    if (this.audio.src && this.audio.src !== window.location.href) {
      bestEffort(() => {
        if (this.audio.readyState >= 1) {
          this.audio.currentTime = positionMs / 1000;
        } else {
          this.audio.addEventListener(
            "loadedmetadata",
            () => {
              bestEffort(() => (this.audio.currentTime = positionMs / 1000));
            },
            { once: true },
          );
        }
      });
    }
  }

  public async loadAndPlay(
    track: Track,
    startPositionMs: number = 0,
    bypassCache: boolean = false,
  ) {
    this.cancelFade();
    this.pendingStartPositionMs = startPositionMs;
    const epoch = ++this.loadEpoch;

    if (this.currentTrackId !== track.id) {
      this.recoveryAttempts = 0;
      this.recoveryHoldUntilMs = null;
    }

    if (this.preloadingTrackId === track.id && this.preloadingPromise) {
      await this.preloadingPromise;
    } else if (this.preloadingTrackId && this.preloadingTrackId !== track.id) {
      this.preloadAbortController?.abort();
      this.preloadAbortController = null;
      this.preloadingTrackId = null;
      this.preloadingPromise = null;
    }

    this.loadAbortController?.abort();
    const controller = new AbortController();
    this.loadAbortController = controller;

    this.backgroundCacheAbortController?.abort();
    const bgCacheController = new AbortController();
    this.backgroundCacheAbortController = bgCacheController;

    const store = usePlayerStore.getState();
    store.applyTrackAudioSettings(track.id, this.currentTrackId !== track.id);
    this.currentTrackId = track.id;
    this.loadStartTime = performance.now();
    updateMediaSessionMetadata(track);

    store.setStatus("loading", null);
    store.setPosition(startPositionMs > 0 ? startPositionMs : 0);

    this.pauseForTransition();

    try {
      const cachedAudio =
        bypassCache || isSavedTrack(track.id)
          ? null
          : await linerDb.getAudio(track.id);
      if (epoch !== this.loadEpoch || controller.signal.aborted) {
        return;
      }

      const isValidCachedBlob =
        Boolean(cachedAudio?.blob) &&
        cachedAudio!.blob.size > 0 &&
        (!cachedAudio!.blob.type ||
          cachedAudio!.blob.type.startsWith("audio/"));

      if (cachedAudio && !isValidCachedBlob) {
        void linerDb.deleteAudio(track.id);
        audioCache.deleteAudio(track.id);
      }

      if (cachedAudio && isValidCachedBlob) {
        const origin = getStreamOrigin(track.id);
        this.ttfbMs = Math.round(performance.now() - this.loadStartTime);
        this.streamMeta = {
          trackId: track.id,
          videoId: origin?.resolvedVideoId ?? toVideoId(track.id),
          source: origin?.source ?? "cache",
          clientName: origin?.clientName ?? null,
          tvAuth: origin?.tvAuth ?? false,
          standIn: origin?.standIn ?? false,
          fromCache: true,
          cacheBytes: cachedAudio.byteSize ?? cachedAudio.blob.size,
          mimeType: origin?.mimeType ?? (cachedAudio.blob.type || null),
          codec: origin?.codec ?? null,
          bitrate: origin?.bitrate ?? null,
          itag: origin?.itag ?? null,
          contentLength: cachedAudio.byteSize ?? cachedAudio.blob.size,
          requestedAtMs: origin?.requestedAtMs ?? Date.now(),
        };
        this.currentSessionExpiresAt = null;
        void linerDb.putTrack(track);
        const blobUrl = URL.createObjectURL(cachedAudio.blob);
        this.attachSource(blobUrl, true, track.id);
        this.audio.volume = 0;
        this.audio.load();
        this.applyPlaybackRateAndPitch();

        const targetPosition =
          this.pendingStartPositionMs > 0
            ? this.pendingStartPositionMs
            : startPositionMs;
        this.seekWhenReady(epoch, targetPosition);
        log(
          "cyan",
          "playback",
          `audio cache hit for "${track.title}" (${Math.round(cachedAudio.byteSize / 1024)} KB)`,
        );

        if (this.audio.readyState < 3) {
          await new Promise<void>((resolve) => {
            const timeout = setTimeout(resolve, 3000);
            const onCanPlay = () => {
              clearTimeout(timeout);
              this.audio.removeEventListener("canplay", onCanPlay);
              this.audio.removeEventListener("error", onCanPlay);
              resolve();
            };
            this.audio.addEventListener("canplay", onCanPlay, { once: true });
            this.audio.addEventListener("error", onCanPlay, { once: true });
          });
        }

        if (epoch !== this.loadEpoch || controller.signal.aborted) return;

        const playPromise = this.audio.play();
        this.activePlayPromise = playPromise;
        await playPromise;

        const audioStartLatencyMs = Math.round(
          performance.now() - this.loadStartTime,
        );

        if (epoch === this.loadEpoch) {
          usePlayerStore.getState().setStatus("playing");
          this.fadeVolume(usePlayerStore.getState().volume, 180);
        }
        logNowPlaying(track, true, audioStartLatencyMs);
        return;
      }

      const streamRequestedAtMs = Date.now();
      const stream = await resolvePlaybackStream(track, controller.signal, {
        progressive: true,
      });
      this.ttfbMs = Math.round(performance.now() - this.loadStartTime);

      if (epoch !== this.loadEpoch || controller.signal.aborted) {
        stream.release?.();
        log(
          "yellow",
          "playback",
          `superseded before stream ready (${track.title})`,
        );
        return;
      }

      const streamCodec = stream.codec;
      const streamBitrate = stream.bitrate;
      this.streamMeta = {
        trackId: track.id,
        videoId: stream.resolvedVideoId ?? toVideoId(track.id),
        source: stream.source ?? "youtube",
        clientName: stream.clientName ?? null,
        tvAuth: Boolean(stream.tvAuth),
        standIn: Boolean(stream.standIn),
        fromCache: false,
        cacheBytes: null,
        mimeType: stream.mimeType || null,
        codec: stream.codec || null,
        bitrate: stream.bitrate || null,
        itag: stream.itag ?? null,
        contentLength: stream.contentLength ?? stream.blob?.size ?? null,
        requestedAtMs: streamRequestedAtMs,
      };
      this.currentSessionExpiresAt = stream.expiresAtMs;
      log("cyan", "playback", `resolved stream for ${track.title}`);
      this.releaseStream();
      const url = stream.blob ? URL.createObjectURL(stream.blob) : stream.url;
      this.attachSource(url, Boolean(stream.blob), track.id);
      this.attachedFromLiner = Boolean(stream.fromLiner);
      this.releaseActiveStream = stream.release ?? null;
      this.watchFullSource(track.id, stream);
      this.audio.volume = 0;
      this.audio.load();
      this.applyPlaybackRateAndPitch();

      const targetPosition =
        this.pendingStartPositionMs > 0
          ? this.pendingStartPositionMs
          : startPositionMs;
      this.seekWhenReady(epoch, targetPosition);
      log(
        "green",
        "playback",
        `stream attached: ${streamCodec} ${streamBitrate} bps (${track.title})`,
      );

      if (this.audio.readyState < 3) {
        await new Promise<void>((resolve) => {
          const timeout = setTimeout(resolve, 3000);
          const onCanPlay = () => {
            clearTimeout(timeout);
            this.audio.removeEventListener("canplay", onCanPlay);
            this.audio.removeEventListener("error", onCanPlay);
            resolve();
          };
          this.audio.addEventListener("canplay", onCanPlay, { once: true });
          this.audio.addEventListener("error", onCanPlay, { once: true });
        });
      }

      if (epoch !== this.loadEpoch || controller.signal.aborted) return;

      const playPromise = this.audio.play();
      this.activePlayPromise = playPromise;
      await playPromise;

      const audioStartLatencyMs = Math.round(
        performance.now() - this.loadStartTime,
      );

      if (epoch === this.loadEpoch) {
        usePlayerStore.getState().setStatus("playing");
        this.fadeVolume(usePlayerStore.getState().volume, 180);
        cacheAudioInBackground(track, stream, bgCacheController.signal);
      }
      logNowPlaying(track, false, audioStartLatencyMs);
    } catch (error) {
      if (epoch !== this.loadEpoch || controller.signal.aborted) {
        return;
      }

      if (error instanceof DOMException && error.name === "AbortError") {
        return;
      }

      if (error instanceof DOMException && error.name === "NotAllowedError") {
        log(
          "yellow",
          "playback",
          "autoplay blocked — waiting for user gesture",
        );
        usePlayerStore.getState().setStatus("paused");
        return;
      }

      if (
        isBotCheckError(error) &&
        !isYoutubeSignedIn() &&
        !isYoutubeSignInDeclined() &&
        prefersSignInPrompt()
      ) {
        log("yellow", "playback", "youtube sign-in required, pausing");
        usePlayerStore.getState().setStatus("paused");
        requestYoutubeSignIn();
        return;
      }

      const message =
        error instanceof ApiError
          ? error.message
          : error instanceof Error
            ? error.message
            : "Playback failed to start.";
      logger.error("LoadAndPlayError", "", track.id, error);
      log("red", "playback", `failed: ${message}`);
      usePlayerStore.getState().setStatus("error", message);

      this.onError?.({ trackId: track.id, message });
    } finally {
      if (epoch === this.loadEpoch) {
        this.activePlayPromise = null;
      }
    }
  }

  private seekWhenReady(epoch: number, positionMs: number) {
    if (positionMs <= 0) return;
    const apply = () => {
      if (epoch !== this.loadEpoch) return;
      bestEffort(() => (this.audio.currentTime = positionMs / 1000));
    };
    if (this.audio.readyState >= 1) {
      apply();
    } else {
      this.audio.addEventListener("loadedmetadata", apply, { once: true });
    }
  }

  public pause() {
    const epoch = ++this.loadEpoch;
    this.loadAbortController?.abort();
    this.loadAbortController = null;
    usePlayerStore.getState().setStatus("paused");
    log("cyan", "audio", "pause requested (fading out)");

    this.fadeVolume(0, 180, () => {
      if (epoch !== this.loadEpoch) return;
      this.audio.pause();
    });
  }

  public resume() {
    const epoch = ++this.loadEpoch;
    this.loadAbortController?.abort();
    this.loadAbortController = null;

    const targetVolume = usePlayerStore.getState().volume;
    usePlayerStore.getState().setStatus("playing");
    pitchShifter.resumeContext();
    this.applyPlaybackRateAndPitch();
    log("cyan", "audio", "resume requested (fading in)");

    const currentTrack = usePlayerStore.getState().currentTrack;
    const isExpired =
      this.currentSessionExpiresAt !== null &&
      Date.now() >= this.currentSessionExpiresAt - 15_000;
    const hasMediaError = Boolean(this.audio.error);
    const hasValidSource =
      Boolean(this.audio.src) &&
      this.audio.src !== window.location.href &&
      !isExpired &&
      !hasMediaError;

    if (!hasValidSource && currentTrack) {
      void this.loadAndPlay(currentTrack, usePlayerStore.getState().positionMs);
      return;
    }

    if (this.audio.paused) {
      this.audio.volume = 0;
      const playPromise = this.audio.play();
      this.activePlayPromise = playPromise;
      playPromise
        .then(() => {
          if (epoch !== this.loadEpoch) return;
          this.fadeVolume(targetVolume, 180);
        })
        .catch((error) => {
          if (epoch !== this.loadEpoch) return;
          if (error.name === "NotAllowedError") {
            log("yellow", "audio", "play blocked — waiting for user gesture");
            usePlayerStore.getState().setStatus("paused");
          } else if (error.name !== "AbortError") {
            log("red", "audio", `play failed: ${String(error)}`);
            if (currentTrack && this.recoveryAttempts < 1) {
              this.recoveryAttempts++;
              log(
                "yellow",
                "playback",
                "resume failed — attempting cache/stream recovery",
              );
              void this.loadAndPlay(
                currentTrack,
                usePlayerStore.getState().positionMs,
                true,
              );
              return;
            }
            usePlayerStore.getState().setStatus("paused");
          }
        })
        .finally(() => {
          if (epoch === this.loadEpoch) this.activePlayPromise = null;
        });
    } else {
      this.fadeVolume(targetVolume, 180);
    }
  }

  public seek(positionMs: number) {
    if (!this.audio.src || this.audio.src === window.location.href) return;
    bestEffort(() => {
      if (this.audio.readyState >= 1) {
        this.audio.currentTime = positionMs / 1000;
      } else {
        this.audio.addEventListener(
          "loadedmetadata",
          () => {
            bestEffort(() => (this.audio.currentTime = positionMs / 1000));
          },
          { once: true },
        );
      }
    });
  }
}

export const playerRuntime =
  typeof window !== "undefined" ? new PlayerRuntime() : null;
