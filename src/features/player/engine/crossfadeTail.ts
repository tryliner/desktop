import { log } from "@/shared/utils/logger";
import { applyAudioSink } from "./audioOutput";
import { fadeOutGain } from "./crossfade";
import { pitchShifter } from "./pitchShifter";

const START_TIMEOUT_MS = 1500;
const TICK_MS = 30;
const CUT_MS = 200;

export type CrossfadeTailStart = {
  src: string;
  positionSec: number;
  syncTo: () => number;
  volume: number;
  rate: number;
  preservesPitch: boolean;
  deviceId: string;
};

function waitFor(el: HTMLAudioElement, type: string, ms: number) {
  return new Promise<boolean>((resolve) => {
    const done = (ok: boolean) => {
      clearTimeout(timer);
      el.removeEventListener(type, onEvent);
      el.removeEventListener("error", onError);
      resolve(ok);
    };
    const onEvent = () => done(true);
    const onError = () => done(false);
    const timer = setTimeout(() => done(false), ms);
    el.addEventListener(type, onEvent, { once: true });
    el.addEventListener("error", onError, { once: true });
  });
}

export class CrossfadeTail {
  private el: HTMLAudioElement | null = null;
  private node: MediaElementAudioSourceNode | null = null;
  private routedTo: AudioNode | null = null;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private release: (() => void) | null = null;
  private volume = 1;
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
    if (!this.route(el)) {
      void applyAudioSink(el, null, options.deviceId);
    }
    pitchShifter.setKeepAwake(true);
    this.volume = options.volume;
    el.volume = 0;
    el.src = options.src;
    const loaded =
      el.readyState >= 1 ||
      (await waitFor(el, "loadedmetadata", START_TIMEOUT_MS));
    if (token !== this.token) return false;
    try {
      if (!loaded) throw new Error("tail did not load");
      el.currentTime = options.positionSec;
      el.playbackRate = options.rate;
      el.preservesPitch = options.preservesPitch;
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

  private route(el: HTMLAudioElement): boolean {
    const input = pitchShifter.getTailInput();
    if (!input) return false;
    if (this.routedTo === input) return true;
    try {
      this.node ??= (input.context as AudioContext).createMediaElementSource(
        el,
      );
      this.node.disconnect();
      this.node.connect(input);
      this.routedTo = input;
      return true;
    } catch (error) {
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
      this.timer = setTimeout(tick, TICK_MS);
    };
    tick();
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
    pitchShifter.setKeepAwake(false);
  }
}
