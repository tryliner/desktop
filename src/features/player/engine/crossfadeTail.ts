import { log } from "@/shared/utils/logger";
import { applyAudioSink } from "./audioOutput";
import { fadeOutGain, type CrossfadeTailStart } from "./crossfade";
import { waitForMediaEvent } from "./mediaEvents";
import { pitchShifter, type TailStage } from "./pitchShifter";

const START_TIMEOUT_MS = 1500;
const TICK_MS = 30;
const CUT_MS = 200;

export class CrossfadeTail {
  private el: HTMLAudioElement | null = null;
  private node: MediaElementAudioSourceNode | null = null;
  private stage: TailStage | null = null;
  private semitones = 0;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private release: (() => void) | null = null;
  private volume = 1;
  private playback: CrossfadeTailStart["playback"] | null = null;
  private token = 0;

  private element(): HTMLAudioElement {
    if (!this.el) {
      const el = new Audio();
      el.crossOrigin = "anonymous";
      el.preload = "auto";
      el.addEventListener("ended", () => this.stop());
      this.el = el;
    }
    return this.el;
  }

  async start(options: CrossfadeTailStart): Promise<boolean> {
    this.stop();
    const token = ++this.token;
    const el = this.element();
    if (!this.route(el, options.playback().semitones)) {
      void applyAudioSink(el, null, options.deviceId);
    }
    pitchShifter.setKeepAwake(true);
    this.volume = options.volume;
    el.volume = 0;
    el.src = options.src;
    const loaded =
      el.readyState >= 1 ||
      (await waitForMediaEvent(el, "loadedmetadata", START_TIMEOUT_MS));
    if (token !== this.token) return false;
    try {
      if (!loaded) throw new Error("tail did not load");
      el.currentTime = options.positionSec;
      this.playback = options.playback;
      this.syncPlayback(el);
      await el.play();
      if (token === this.token) el.currentTime = options.syncTo();
    } catch (error) {
      if (token === this.token) {
        log("yellow", "crossfade", `tail failed: ${String(error)}`);
        this.stop();
      }
      return false;
    }
    return token === this.token;
  }

  private route(el: HTMLAudioElement, semitones: number): boolean {
    const stage = pitchShifter.createTailInput(semitones);
    if (!stage) return false;
    try {
      this.stage?.dispose();
      this.semitones = semitones;
      this.node ??= (
        stage.input.context as AudioContext
      ).createMediaElementSource(el);
      this.node.disconnect();
      this.node.connect(stage.input);
      this.stage = stage;
      return true;
    } catch (error) {
      stage.dispose();
      log("yellow", "crossfade", `tail not routed: ${String(error)}`);
      return false;
    }
  }

  fadeOut(durationMs: number, release: (() => void) | null) {
    const el = this.el;
    this.release = release;
    if (!el) return;
    if (this.timer) clearTimeout(this.timer);
    const startedAt = performance.now();
    const tick = () => {
      const progress = (performance.now() - startedAt) / durationMs;
      if (progress >= 1) {
        this.stop();
        return;
      }
      el.volume = this.volume * fadeOutGain(progress);
      this.syncPlayback(el);
      this.timer = setTimeout(tick, TICK_MS);
    };
    tick();
  }

  private syncPlayback(el: HTMLAudioElement) {
    const playback = this.playback?.();
    if (!playback) return;
    if (el.playbackRate !== playback.rate) el.playbackRate = playback.rate;
    if (el.preservesPitch !== playback.preservesPitch) {
      el.preservesPitch = playback.preservesPitch;
    }
    if (this.stage && playback.semitones !== this.semitones) {
      this.stage.setSemitones(playback.semitones);
      this.semitones = playback.semitones;
    }
  }

  cut() {
    const el = this.el;
    if (!el || !el.getAttribute("src") || el.paused) return;
    this.volume = el.volume;
    this.fadeOut(CUT_MS, this.release);
  }

  setVolume(volume: number) {
    this.volume = volume;
  }

  stop() {
    this.token += 1;
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    const el = this.el;
    if (el && el.getAttribute("src")) {
      el.pause();
      el.removeAttribute("src");
      el.load();
    }
    this.release?.();
    this.release = null;
    this.stage?.dispose();
    this.stage = null;
    pitchShifter.setKeepAwake(false);
  }
}
