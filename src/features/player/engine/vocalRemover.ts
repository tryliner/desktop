export const DEFAULT_VOCAL_REMOVER_LEVEL = 0.85;
export const VOCAL_REMOVER_MIN_LEVEL = 0;
export const VOCAL_REMOVER_MAX_LEVEL = 1;
export const VOCAL_REMOVER_BASS_CUTOFF_HZ = 160;
export const VOCAL_REMOVER_BASS_Q = Math.SQRT1_2;
export const VOCAL_REMOVER_EPSILON = 0.005;

const GAIN_RAMP_TIME_CONSTANT = 0.02;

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
}

function createGain(ctx: AudioContext, value: number): GainNode {
  const node = ctx.createGain();
  node.gain.value = value;
  return node;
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
  private wetConnected = false;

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

  public getWetNodes(): Readonly<VocalRemoverWetNodes> | null {
    return this.wetNodes;
  }

  public update(
    enabled: boolean,
    level: number,
    now = this.ctx.currentTime,
  ): boolean {
    const { dry, wet, active } = computeVocalRemoverGains(enabled, level);
    if (active) this.connectWet(now);
    this.dryGain.gain.setTargetAtTime(dry, now, GAIN_RAMP_TIME_CONSTANT);
    this.wetGain.gain.setTargetAtTime(wet, now, GAIN_RAMP_TIME_CONSTANT);
    return active;
  }

  public disconnectWet(): void {
    if (!this.wetConnected || !this.wetNodes) return;
    this.wetConnected = false;
    this.input.disconnect(this.wetNodes.splitter);
    this.wetGain.disconnect(this.output);
  }

  public dispose(): void {
    this.disconnectWet();
    for (const node of [this.input, this.dryGain, this.wetGain, this.output]) {
      node.disconnect();
    }
    if (!this.wetNodes) return;
    for (const node of Object.values(this.wetNodes) as AudioNode[]) {
      node.disconnect();
    }
    this.wetNodes = null;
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

    splitter.connect(leftSideGain, 0);
    splitter.connect(rightSideGain, 1);
    leftSideGain.connect(sideSum);
    rightSideGain.connect(sideSum);
    sideSum.connect(merger, 0, 0);
    sideSum.connect(sideInvertGain);
    sideInvertGain.connect(merger, 0, 1);
    splitter.connect(bassSumGain, 0);
    splitter.connect(bassSumGain, 1);
    bassSumGain.connect(bassLowpass);
    bassLowpass.connect(merger, 0, 0);
    bassLowpass.connect(merger, 0, 1);
    merger.connect(this.wetGain);

    this.wetNodes = {
      splitter,
      merger,
      leftSideGain,
      rightSideGain,
      sideSum,
      sideInvertGain,
      bassSumGain,
      bassLowpass,
    };
    return this.wetNodes;
  }

  private connectWet(now: number): void {
    if (this.wetConnected) return;
    const nodes = this.ensureWetNodes();
    this.wetGain.gain.cancelScheduledValues(now);
    this.wetGain.gain.setValueAtTime(0, now);
    this.input.connect(nodes.splitter);
    this.wetGain.connect(this.output);
    this.wetConnected = true;
  }
}
