import type { VocalRemoverMode } from "./vocalIsolatorDsp";

export type { VocalRemoverMode };

export const DEFAULT_VOCAL_REMOVER_LEVEL = 0.85;
export const DEFAULT_VOCAL_REMOVER_MODE: VocalRemoverMode = "remove";
export const VOCAL_REMOVER_MIN_LEVEL = 0;
export const VOCAL_REMOVER_MAX_LEVEL = 1;
export const VOCAL_REMOVER_BASS_CUTOFF_HZ = 160;
export const VOCAL_REMOVER_TREBLE_CUTOFF_HZ = 6500;
export const VOCAL_REMOVER_BASS_Q = Math.SQRT1_2;
export const VOCAL_REMOVER_EPSILON = 0.005;

const GAIN_RAMP_TIME_CONSTANT = 0.02;
const WORKLET_PROCESSOR_NAME = "liner-vocal-isolator";
const WORKLET_RELATIVE_PATH = "./vocal-remover-worklet.js";

const loadedWorkletContexts = new WeakMap<AudioContext, Promise<boolean>>();

export interface VocalRemoverGains {
  dry: number;
  wet: number;
  active: boolean;
}

export interface VocalRemoverWetNodes {
  splitter: ChannelSplitterNode;
  merger: ChannelMergerNode;
  leftSideGain: GainNode;
  rightSideGain: GainNode;
  sideSum: GainNode;
  sideInvertGain: GainNode;
  bassSumGain: GainNode;
  bassLowpass: BiquadFilterNode;
  trebleHighpass: BiquadFilterNode;
  vocalBandpass: BiquadFilterNode;
  removeBranchGain: GainNode;
  isolateBranchGain: GainNode;
  fallbackGain: GainNode;
  workletGain: GainNode;
}

function createGain(ctx: AudioContext, value: number): GainNode {
  const node = ctx.createGain();
  node.gain.value = value;
  return node;
}

function resolveWorkletUrl(): string | null {
  if (typeof window === "undefined" || !window.location?.href) return null;
  try {
    return new URL(WORKLET_RELATIVE_PATH, window.location.href).href;
  } catch {
    return null;
  }
}

function loadVocalWorklet(ctx: AudioContext): Promise<boolean> {
  if (
    typeof AudioWorkletNode === "undefined" ||
    !ctx.audioWorklet ||
    typeof ctx.audioWorklet.addModule !== "function"
  ) {
    return Promise.resolve(false);
  }
  const existing = loadedWorkletContexts.get(ctx);
  if (existing) return existing;
  const url = resolveWorkletUrl();
  if (!url) return Promise.resolve(false);
  const promise = ctx.audioWorklet
    .addModule(url)
    .then(() => true)
    .catch((err) => {
      console.warn(
        "[VocalRemover] AudioWorklet unavailable, using Biquad fallback:",
        err,
      );
      return false;
    });
  loadedWorkletContexts.set(ctx, promise);
  return promise;
}

export function clampVocalRemoverLevel(level: number): number {
  if (Number.isNaN(level)) return VOCAL_REMOVER_MIN_LEVEL;
  return Math.min(
    VOCAL_REMOVER_MAX_LEVEL,
    Math.max(VOCAL_REMOVER_MIN_LEVEL, level),
  );
}

export function normalizeVocalRemoverLevel(value: unknown): number {
  if (typeof value !== "number" || !Number.isFinite(value))
    return DEFAULT_VOCAL_REMOVER_LEVEL;
  return clampVocalRemoverLevel(value);
}

export function normalizeVocalRemoverMode(value: unknown): VocalRemoverMode {
  return value === "isolate" ? "isolate" : DEFAULT_VOCAL_REMOVER_MODE;
}

export function isVocalRemoverActive(enabled: boolean, level: number): boolean {
  return enabled && clampVocalRemoverLevel(level) > VOCAL_REMOVER_EPSILON;
}

export function computeVocalRemoverGains(
  enabled: boolean,
  level: number,
): VocalRemoverGains {
  if (!isVocalRemoverActive(enabled, level))
    return { dry: 1, wet: 0, active: false };
  const wet = clampVocalRemoverLevel(level);
  return { dry: 1 - wet, wet, active: true };
}

export class VocalRemover {
  public readonly input: GainNode;
  public readonly output: GainNode;
  public readonly dryGain: GainNode;
  public readonly wetGain: GainNode;

  private readonly ctx: AudioContext;
  private wetNodes: VocalRemoverWetNodes | null = null;
  private workletNode: AudioWorkletNode | null = null;
  private wetConnected = false;
  private workletLoading = false;
  private disposed = false;
  private lastEnabled = false;
  private lastLevel = DEFAULT_VOCAL_REMOVER_LEVEL;
  private lastMode: VocalRemoverMode = DEFAULT_VOCAL_REMOVER_MODE;

  constructor(ctx: AudioContext) {
    this.ctx = ctx;
    this.input = createGain(ctx, 1);
    this.input.channelCount = 2;
    this.input.channelCountMode = "explicit";
    this.input.channelInterpretation = "speakers";
    this.output = createGain(ctx, 1);
    this.dryGain = createGain(ctx, 1);
    this.wetGain = createGain(ctx, 0);
    this.input.connect(this.dryGain);
    this.dryGain.connect(this.output);
  }

  public isWetConnected(): boolean {
    return this.wetConnected;
  }

  public isWorkletActive(): boolean {
    return this.workletNode !== null;
  }

  public getWetNodes(): Readonly<VocalRemoverWetNodes> | null {
    return this.wetNodes;
  }

  public update(
    enabled: boolean,
    level: number,
    now = this.ctx.currentTime,
    mode: VocalRemoverMode = DEFAULT_VOCAL_REMOVER_MODE,
  ): boolean {
    this.lastEnabled = enabled;
    this.lastLevel = clampVocalRemoverLevel(level);
    this.lastMode = normalizeVocalRemoverMode(mode);

    const { dry, wet, active } = computeVocalRemoverGains(
      enabled,
      this.lastLevel,
    );
    if (active) {
      this.connectWet(now);
      this.maybeAttachWorklet();
    }

    if (this.wetNodes) {
      const isIsolate = this.lastMode === "isolate";
      this.wetNodes.removeBranchGain.gain.setTargetAtTime(
        isIsolate ? 0 : 1,
        now,
        GAIN_RAMP_TIME_CONSTANT,
      );
      this.wetNodes.isolateBranchGain.gain.setTargetAtTime(
        isIsolate ? 1 : 0,
        now,
        GAIN_RAMP_TIME_CONSTANT,
      );
    }

    if (this.workletNode && active) {
      this.syncWorkletParams(now);
      // STFT worklet performs phase-aligned internal wet/dry blending so
      // dry bypasses completely (avoiding comb-filtering against 42ms STFT latency).
      this.dryGain.gain.setTargetAtTime(0, now, GAIN_RAMP_TIME_CONSTANT);
      this.wetGain.gain.setTargetAtTime(1, now, GAIN_RAMP_TIME_CONSTANT);
      return true;
    }

    this.dryGain.gain.setTargetAtTime(dry, now, GAIN_RAMP_TIME_CONSTANT);
    this.wetGain.gain.setTargetAtTime(wet, now, GAIN_RAMP_TIME_CONSTANT);
    return active;
  }

  public disconnectWet(): void {
    if (!this.wetConnected || !this.wetNodes) return;
    this.wetConnected = false;
    this.input.disconnect(this.wetNodes.splitter);
    if (this.workletNode) {
      try {
        this.input.disconnect(this.workletNode);
      } catch {}
    }
    this.wetGain.disconnect(this.output);
  }

  public dispose(): void {
    this.disposed = true;
    this.disconnectWet();
    for (const node of [this.input, this.dryGain, this.wetGain, this.output]) {
      node.disconnect();
    }
    if (this.workletNode) {
      this.workletNode.disconnect();
      this.workletNode = null;
    }
    if (!this.wetNodes) return;
    for (const node of Object.values(this.wetNodes) as AudioNode[]) {
      node.disconnect();
    }
    this.wetNodes = null;
  }

  private syncWorkletParams(now: number): void {
    if (!this.workletNode) return;
    const params = this.workletNode.parameters;
    params
      .get("level")
      ?.setTargetAtTime(this.lastLevel, now, GAIN_RAMP_TIME_CONSTANT);
    params
      .get("mode")
      ?.setValueAtTime(this.lastMode === "isolate" ? 1 : 0, now);
  }

  private maybeAttachWorklet(): void {
    if (this.workletNode || this.workletLoading || this.disposed) return;
    if (
      typeof AudioWorkletNode === "undefined" ||
      !this.ctx.audioWorklet ||
      typeof this.ctx.audioWorklet.addModule !== "function"
    ) {
      return;
    }
    this.workletLoading = true;
    void loadVocalWorklet(this.ctx).then((loaded) => {
      this.workletLoading = false;
      if (!loaded || this.disposed || !this.wetNodes) return;
      try {
        const node = new AudioWorkletNode(this.ctx, WORKLET_PROCESSOR_NAME, {
          numberOfInputs: 1,
          numberOfOutputs: 1,
          outputChannelCount: [2],
        });
        this.workletNode = node;
        node.connect(this.wetNodes.workletGain);
        if (this.wetConnected) {
          this.input.connect(node);
        }
        const now = this.ctx.currentTime;
        this.syncWorkletParams(now);
        this.wetNodes.fallbackGain.gain.setTargetAtTime(
          0,
          now,
          GAIN_RAMP_TIME_CONSTANT,
        );
        this.wetNodes.workletGain.gain.setTargetAtTime(
          1,
          now,
          GAIN_RAMP_TIME_CONSTANT,
        );
        if (isVocalRemoverActive(this.lastEnabled, this.lastLevel)) {
          this.dryGain.gain.setTargetAtTime(0, now, GAIN_RAMP_TIME_CONSTANT);
          this.wetGain.gain.setTargetAtTime(1, now, GAIN_RAMP_TIME_CONSTANT);
        }
      } catch (err) {
        console.warn("[VocalRemover] Failed to create AudioWorkletNode:", err);
      }
    });
  }

  private ensureWetNodes(): VocalRemoverWetNodes {
    if (this.wetNodes) return this.wetNodes;
    const splitter = this.ctx.createChannelSplitter(2);
    const merger = this.ctx.createChannelMerger(2);
    const leftSideGain = createGain(this.ctx, 0.5);
    const rightSideGain = createGain(this.ctx, -0.5);
    const sideSum = createGain(this.ctx, 1);
    const sideInvertGain = createGain(this.ctx, -1);
    const bassSumGain = createGain(this.ctx, 0.5);
    const bassLowpass = this.ctx.createBiquadFilter();
    bassLowpass.type = "lowpass";
    bassLowpass.frequency.value = VOCAL_REMOVER_BASS_CUTOFF_HZ;
    bassLowpass.Q.value = VOCAL_REMOVER_BASS_Q;

    const trebleHighpass = this.ctx.createBiquadFilter();
    trebleHighpass.type = "highpass";
    trebleHighpass.frequency.value = VOCAL_REMOVER_TREBLE_CUTOFF_HZ;
    trebleHighpass.Q.value = VOCAL_REMOVER_BASS_Q;

    const vocalBandpass = this.ctx.createBiquadFilter();
    vocalBandpass.type = "bandpass";
    vocalBandpass.frequency.value = 1100;
    vocalBandpass.Q.value = 0.55;

    const removeBranchGain = createGain(this.ctx, 1);
    const isolateBranchGain = createGain(this.ctx, 0);
    const fallbackGain = createGain(this.ctx, 1);
    const workletGain = createGain(this.ctx, 0);

    // Side channel (L - R)/2 -> true stereo polarity (+S on L, -S on R)
    splitter.connect(leftSideGain, 0);
    splitter.connect(rightSideGain, 1);
    leftSideGain.connect(sideSum);
    rightSideGain.connect(sideSum);
    sideSum.connect(merger, 0, 0);
    sideSum.connect(sideInvertGain);
    sideInvertGain.connect(merger, 0, 1);

    // Mid channel (L + R)/2 -> preserve sub-bass (<160 Hz) and airy shimmer (>6.5 kHz)
    splitter.connect(bassSumGain, 0);
    splitter.connect(bassSumGain, 1);
    bassSumGain.connect(bassLowpass);
    bassLowpass.connect(merger, 0, 0);
    bassLowpass.connect(merger, 0, 1);

    bassSumGain.connect(trebleHighpass);
    trebleHighpass.connect(merger, 0, 0);
    trebleHighpass.connect(merger, 0, 1);

    merger.connect(removeBranchGain);
    removeBranchGain.connect(fallbackGain);

    // Isolate fallback: vocal-band Mid channel
    bassSumGain.connect(vocalBandpass);
    vocalBandpass.connect(isolateBranchGain);
    isolateBranchGain.connect(fallbackGain);

    fallbackGain.connect(this.wetGain);
    workletGain.connect(this.wetGain);

    this.wetNodes = {
      splitter,
      merger,
      leftSideGain,
      rightSideGain,
      sideSum,
      sideInvertGain,
      bassSumGain,
      bassLowpass,
      trebleHighpass,
      vocalBandpass,
      removeBranchGain,
      isolateBranchGain,
      fallbackGain,
      workletGain,
    };
    return this.wetNodes;
  }

  private connectWet(now: number): void {
    if (this.wetConnected) return;
    const nodes = this.ensureWetNodes();
    this.wetGain.gain.cancelScheduledValues(now);
    this.wetGain.gain.setValueAtTime(0, now);
    this.input.connect(nodes.splitter);
    if (this.workletNode) {
      this.input.connect(this.workletNode);
    }
    this.wetGain.connect(this.output);
    this.wetConnected = true;
  }
}
