import { describe, expect, it } from "vitest";
import {
  DEFAULT_VOCAL_REMOVER_LEVEL,
  VOCAL_REMOVER_BASS_CUTOFF_HZ,
  VOCAL_REMOVER_BASS_Q,
  VocalRemover,
  clampVocalRemoverLevel,
  computeVocalRemoverGains,
  isVocalRemoverActive,
  normalizeVocalRemoverLevel,
} from "./vocalRemover";

interface ConnectionRecord {
  target: MockAudioNode;
  output: number;
  input: number;
}

class MockAudioParam {
  public value: number;
  public calls: Array<{ method: string; value: number; time: number }> = [];

  constructor(initial: number) {
    this.value = initial;
  }

  public setValueAtTime(value: number, time: number): this {
    this.value = value;
    this.calls.push({ method: "setValueAtTime", value, time });
    return this;
  }

  public setTargetAtTime(value: number, time: number): this {
    this.value = value;
    this.calls.push({ method: "setTargetAtTime", value, time });
    return this;
  }

  public cancelScheduledValues(time: number): this {
    this.calls.push({
      method: "cancelScheduledValues",
      value: this.value,
      time,
    });
    return this;
  }
}

class MockAudioNode {
  public readonly kind: string;
  public readonly connections: ConnectionRecord[] = [];
  public channelCount = 2;
  public channelCountMode: ChannelCountMode = "max";
  public channelInterpretation: ChannelInterpretation = "speakers";

  constructor(kind: string) {
    this.kind = kind;
  }

  public connect(target: MockAudioNode, output = 0, input = 0): MockAudioNode {
    const exists = this.connections.some(
      (c) => c.target === target && c.output === output && c.input === input,
    );
    if (!exists) {
      this.connections.push({ target, output, input });
    }
    return target;
  }

  public disconnect(target?: MockAudioNode): void {
    if (!target) {
      this.connections.length = 0;
      return;
    }
    for (let i = this.connections.length - 1; i >= 0; i--) {
      if (this.connections[i].target === target) {
        this.connections.splice(i, 1);
      }
    }
  }

  public hasConnection(target: MockAudioNode, output = 0, input = 0): boolean {
    return this.connections.some(
      (c) => c.target === target && c.output === output && c.input === input,
    );
  }
}

class MockGainNode extends MockAudioNode {
  public readonly gain = new MockAudioParam(1);

  constructor() {
    super("gain");
  }
}

class MockBiquadFilterNode extends MockAudioNode {
  public type: BiquadFilterType = "lowpass";
  public readonly frequency = new MockAudioParam(350);
  public readonly Q = new MockAudioParam(1);

  constructor() {
    super("biquad");
  }
}

class MockChannelNode extends MockAudioNode {
  public readonly channels: number;

  constructor(kind: "splitter" | "merger", channels: number) {
    super(kind);
    this.channels = channels;
  }
}

class MockAudioContext {
  public currentTime = 1.5;
  public readonly created: MockAudioNode[] = [];

  public createGain(): GainNode {
    const node = new MockGainNode();
    this.created.push(node);
    return node as unknown as GainNode;
  }

  public createBiquadFilter(): BiquadFilterNode {
    const node = new MockBiquadFilterNode();
    this.created.push(node);
    return node as unknown as BiquadFilterNode;
  }

  public createChannelSplitter(numberOfOutputs = 2): ChannelSplitterNode {
    const node = new MockChannelNode("splitter", numberOfOutputs);
    this.created.push(node);
    return node as unknown as ChannelSplitterNode;
  }

  public createChannelMerger(numberOfInputs = 2): ChannelMergerNode {
    const node = new MockChannelNode("merger", numberOfInputs);
    this.created.push(node);
    return node as unknown as ChannelMergerNode;
  }
}

function asMock(node: AudioNode): MockAudioNode {
  return node as unknown as MockAudioNode;
}

describe("vocalRemover helpers", () => {
  it("clamps levels cleanly into [0, 1]", () => {
    expect(clampVocalRemoverLevel(-0.5)).toBe(0);
    expect(clampVocalRemoverLevel(-Infinity)).toBe(0);
    expect(clampVocalRemoverLevel(0)).toBe(0);
    expect(clampVocalRemoverLevel(0.42)).toBe(0.42);
    expect(clampVocalRemoverLevel(0.85)).toBe(0.85);
    expect(clampVocalRemoverLevel(1)).toBe(1);
    expect(clampVocalRemoverLevel(1.8)).toBe(1);
    expect(clampVocalRemoverLevel(Infinity)).toBe(1);
    expect(clampVocalRemoverLevel(Number.NaN)).toBe(0);
  });

  it("normalizes persisted levels with default fallback", () => {
    expect(normalizeVocalRemoverLevel(0.6)).toBe(0.6);
    expect(normalizeVocalRemoverLevel(2)).toBe(1);
    expect(normalizeVocalRemoverLevel(-1)).toBe(0);
    expect(normalizeVocalRemoverLevel(Number.NaN)).toBe(
      DEFAULT_VOCAL_REMOVER_LEVEL,
    );
    expect(normalizeVocalRemoverLevel(Infinity)).toBe(
      DEFAULT_VOCAL_REMOVER_LEVEL,
    );
    expect(normalizeVocalRemoverLevel(undefined)).toBe(
      DEFAULT_VOCAL_REMOVER_LEVEL,
    );
    expect(normalizeVocalRemoverLevel("0.5")).toBe(DEFAULT_VOCAL_REMOVER_LEVEL);
  });

  it("detects active state only when enabled and above epsilon", () => {
    expect(isVocalRemoverActive(false, 0.85)).toBe(false);
    expect(isVocalRemoverActive(false, 1)).toBe(false);
    expect(isVocalRemoverActive(true, 0)).toBe(false);
    expect(isVocalRemoverActive(true, 0.004)).toBe(false);
    expect(isVocalRemoverActive(true, 0.01)).toBe(true);
    expect(isVocalRemoverActive(true, DEFAULT_VOCAL_REMOVER_LEVEL)).toBe(true);
  });

  it("computes complementary dry and wet gains and bypasses when disabled or zero", () => {
    expect(computeVocalRemoverGains(false, 0.85)).toEqual({
      dry: 1,
      wet: 0,
      active: false,
    });
    expect(computeVocalRemoverGains(true, 0)).toEqual({
      dry: 1,
      wet: 0,
      active: false,
    });
    expect(computeVocalRemoverGains(true, -0.3)).toEqual({
      dry: 1,
      wet: 0,
      active: false,
    });

    const half = computeVocalRemoverGains(true, 0.5);
    expect(half.active).toBe(true);
    expect(half.dry).toBeCloseTo(0.5);
    expect(half.wet).toBeCloseTo(0.5);

    const def = computeVocalRemoverGains(true, DEFAULT_VOCAL_REMOVER_LEVEL);
    expect(def.active).toBe(true);
    expect(def.dry).toBeCloseTo(0.15);
    expect(def.wet).toBeCloseTo(0.85);
    expect(def.dry + def.wet).toBeCloseTo(1);

    expect(computeVocalRemoverGains(true, 1.5)).toEqual({
      dry: 0,
      wet: 1,
      active: true,
    });
  });
});

describe("VocalRemover Web Audio node graph", () => {
  it("starts completely bypassed without allocating wet DSP nodes", () => {
    const ctx = new MockAudioContext();
    const vr = new VocalRemover(ctx as unknown as AudioContext);

    expect(vr.dryGain.gain.value).toBe(1);
    expect(vr.wetGain.gain.value).toBe(0);
    expect(vr.isWetConnected()).toBe(false);
    expect(vr.getWetNodes()).toBeNull();
    expect(asMock(vr.input).hasConnection(asMock(vr.dryGain))).toBe(true);
    expect(asMock(vr.dryGain).hasConnection(asMock(vr.output))).toBe(true);
    expect(asMock(vr.wetGain).hasConnection(asMock(vr.output))).toBe(false);
    expect(ctx.created.filter((n) => n.kind !== "gain")).toHaveLength(0);
  });

  it("keeps full dry pass-through when disabled or level is zero", () => {
    const ctx = new MockAudioContext();
    const vr = new VocalRemover(ctx as unknown as AudioContext);

    expect(vr.update(false, 0.85)).toBe(false);
    expect(vr.dryGain.gain.value).toBe(1);
    expect(vr.wetGain.gain.value).toBe(0);
    expect(vr.isWetConnected()).toBe(false);
    expect(vr.getWetNodes()).toBeNull();

    expect(vr.update(true, 0)).toBe(false);
    expect(vr.dryGain.gain.value).toBe(1);
    expect(vr.wetGain.gain.value).toBe(0);
    expect(vr.isWetConnected()).toBe(false);
    expect(vr.getWetNodes()).toBeNull();
  });

  it("wires Mid/Side cancellation and 160 Hz bass preservation when enabled", () => {
    const ctx = new MockAudioContext();
    const vr = new VocalRemover(ctx as unknown as AudioContext);

    expect(vr.update(true, DEFAULT_VOCAL_REMOVER_LEVEL, 2.0)).toBe(true);
    expect(vr.isWetConnected()).toBe(true);
    expect(vr.dryGain.gain.value).toBeCloseTo(0.15);
    expect(vr.wetGain.gain.value).toBeCloseTo(0.85);

    const wet = vr.getWetNodes();
    expect(wet).not.toBeNull();
    if (!wet) return;

    expect((wet.splitter as unknown as MockChannelNode).channels).toBe(2);
    expect((wet.merger as unknown as MockChannelNode).channels).toBe(2);

    expect(asMock(vr.input).hasConnection(asMock(wet.splitter))).toBe(true);
    expect(asMock(vr.wetGain).hasConnection(asMock(vr.output))).toBe(true);

    expect(wet.leftSideGain.gain.value).toBe(0.5);
    expect(wet.rightSideGain.gain.value).toBe(-0.5);
    expect(wet.sideSum.gain.value).toBe(1);
    expect(wet.sideInvertGain.gain.value).toBe(-1);

    expect(
      asMock(wet.splitter).hasConnection(asMock(wet.leftSideGain), 0, 0),
    ).toBe(true);
    expect(
      asMock(wet.splitter).hasConnection(asMock(wet.rightSideGain), 1, 0),
    ).toBe(true);
    expect(asMock(wet.leftSideGain).hasConnection(asMock(wet.sideSum))).toBe(
      true,
    );
    expect(asMock(wet.rightSideGain).hasConnection(asMock(wet.sideSum))).toBe(
      true,
    );
    expect(asMock(wet.sideSum).hasConnection(asMock(wet.merger), 0, 0)).toBe(
      true,
    );
    expect(asMock(wet.sideSum).hasConnection(asMock(wet.sideInvertGain))).toBe(
      true,
    );
    expect(
      asMock(wet.sideInvertGain).hasConnection(asMock(wet.merger), 0, 1),
    ).toBe(true);

    expect(wet.bassSumGain.gain.value).toBe(0.5);
    expect(wet.bassLowpass.type).toBe("lowpass");
    expect(wet.bassLowpass.frequency.value).toBe(VOCAL_REMOVER_BASS_CUTOFF_HZ);
    expect(wet.bassLowpass.Q.value).toBeCloseTo(VOCAL_REMOVER_BASS_Q);

    expect(
      asMock(wet.splitter).hasConnection(asMock(wet.bassSumGain), 0, 0),
    ).toBe(true);
    expect(
      asMock(wet.splitter).hasConnection(asMock(wet.bassSumGain), 1, 0),
    ).toBe(true);
    expect(asMock(wet.bassSumGain).hasConnection(asMock(wet.bassLowpass))).toBe(
      true,
    );
    expect(
      asMock(wet.bassLowpass).hasConnection(asMock(wet.merger), 0, 0),
    ).toBe(true);
    expect(
      asMock(wet.bassLowpass).hasConnection(asMock(wet.merger), 0, 1),
    ).toBe(true);
    expect(asMock(wet.merger).hasConnection(asMock(vr.wetGain))).toBe(true);
  });

  it("cancels center vocals while preserving bass and stereo instruments across levels", () => {
    const ctx = new MockAudioContext();
    const vr = new VocalRemover(ctx as unknown as AudioContext);
    vr.update(true, DEFAULT_VOCAL_REMOVER_LEVEL);
    const wet = vr.getWetNodes()!;

    const evalOutput = (
      l: number,
      r: number,
      lowpassGain: number,
      level: number,
    ): [number, number] => {
      vr.update(true, level);
      const side =
        (l * wet.leftSideGain.gain.value + r * wet.rightSideGain.gain.value) *
        wet.sideSum.gain.value;
      const bass = (l + r) * wet.bassSumGain.gain.value * lowpassGain;
      const wetL = side + bass;
      const wetR = side * wet.sideInvertGain.gain.value + bass;
      return [
        vr.dryGain.gain.value * l + vr.wetGain.gain.value * wetL,
        vr.dryGain.gain.value * r + vr.wetGain.gain.value * wetR,
      ];
    };

    const [vocalFullL, vocalFullR] = evalOutput(1, 1, 0, 1);
    expect(vocalFullL).toBeCloseTo(0);
    expect(vocalFullR).toBeCloseTo(0);

    const [vocal85L, vocal85R] = evalOutput(1, 1, 0, 0.85);
    expect(vocal85L).toBeCloseTo(0.15);
    expect(vocal85R).toBeCloseTo(0.15);

    const [stereoL, stereoR] = evalOutput(1, -1, 0, 1);
    expect(stereoL).toBeCloseTo(1);
    expect(stereoR).toBeCloseTo(-1);

    const [monoBassL, monoBassR] = evalOutput(1, 1, 1, 1);
    expect(monoBassL).toBeCloseTo(1);
    expect(monoBassR).toBeCloseTo(1);

    const [stereoBassL, stereoBassR] = evalOutput(1, 0, 1, 1);
    expect(stereoBassL).toBeCloseTo(1);
    expect(stereoBassR).toBeCloseTo(0);
  });

  it("reuses nodes on level changes, disconnects wet branch cleanly, and disposes", () => {
    const ctx = new MockAudioContext();
    const vr = new VocalRemover(ctx as unknown as AudioContext);

    vr.update(true, 0.85);
    const nodeCountAfterEnable = ctx.created.length;
    const wetNodes = vr.getWetNodes()!;

    vr.update(true, 0.4);
    expect(ctx.created.length).toBe(nodeCountAfterEnable);
    expect(vr.dryGain.gain.value).toBeCloseTo(0.6);
    expect(vr.wetGain.gain.value).toBeCloseTo(0.4);

    expect(vr.update(false, 0.4)).toBe(false);
    expect(vr.dryGain.gain.value).toBe(1);
    expect(vr.wetGain.gain.value).toBe(0);

    vr.disconnectWet();
    expect(vr.isWetConnected()).toBe(false);
    expect(asMock(vr.input).hasConnection(asMock(wetNodes.splitter))).toBe(
      false,
    );
    expect(asMock(vr.wetGain).hasConnection(asMock(vr.output))).toBe(false);
    expect(asMock(vr.input).hasConnection(asMock(vr.dryGain))).toBe(true);
    expect(asMock(vr.dryGain).hasConnection(asMock(vr.output))).toBe(true);

    vr.update(true, 0.9);
    expect(vr.isWetConnected()).toBe(true);
    expect(ctx.created.length).toBe(nodeCountAfterEnable);

    vr.dispose();
    expect(vr.isWetConnected()).toBe(false);
    expect(vr.getWetNodes()).toBeNull();
    expect(asMock(vr.input).connections).toHaveLength(0);
    expect(asMock(vr.dryGain).connections).toHaveLength(0);
    expect(asMock(vr.wetGain).connections).toHaveLength(0);
  });
});
