import { describe, expect, it } from "vitest";
import {
  SpectralVocalIsolator,
  VOCAL_FFT_SIZE,
  vocalBandWeight,
} from "./vocalIsolatorDsp";

const SAMPLE_RATE = 48_000;
const BLOCK = 128;

function rmsDb(signal: Float32Array, start: number): number {
  let sum = 0;
  let count = 0;
  for (let i = start; i < signal.length; i++) {
    sum += signal[i] * signal[i];
    count++;
  }
  const rms = Math.sqrt(sum / Math.max(1, count));
  return 20 * Math.log10(Math.max(rms, 1e-9));
}

function runStereo(
  inL: Float32Array,
  inR: Float32Array,
  level: number,
  mode: "remove" | "isolate",
) {
  const proc = new SpectralVocalIsolator(SAMPLE_RATE);
  const outL = new Float32Array(inL.length);
  const outR = new Float32Array(inR.length);
  for (let offset = 0; offset < inL.length; offset += BLOCK) {
    const end = Math.min(offset + BLOCK, inL.length);
    proc.processBlock(
      inL.subarray(offset, end),
      inR.subarray(offset, end),
      outL.subarray(offset, end),
      outR.subarray(offset, end),
      level,
      mode,
    );
  }
  return { outL, outR };
}

function sine(freq: number, length: number, amp = 0.5): Float32Array {
  const buf = new Float32Array(length);
  for (let i = 0; i < length; i++) {
    buf[i] = amp * Math.sin((2 * Math.PI * freq * i) / SAMPLE_RATE);
  }
  return buf;
}

describe("SpectralVocalIsolator DSP", () => {
  const total = VOCAL_FFT_SIZE * 8;
  const steadyStart = VOCAL_FFT_SIZE * 3;

  it("shapes vocal band weight to protect sub-bass and focus on vocal formants", () => {
    expect(vocalBandWeight(60)).toBe(0);
    expect(vocalBandWeight(100)).toBe(0);
    expect(vocalBandWeight(1000)).toBe(1);
    expect(vocalBandWeight(2800)).toBe(1);
    expect(vocalBandWeight(12000)).toBeLessThan(0.5);
  });

  it("deeply attenuates centered vocal-band signal while preserving sub-bass and panned instruments", () => {
    const vocal = sine(1000, total, 0.5);
    const { outL: vocalOutL, outR: vocalOutR } = runStereo(
      vocal,
      vocal,
      1,
      "remove",
    );
    const vocalDropDb =
      rmsDb(vocal, steadyStart) - rmsDb(vocalOutL, steadyStart);
    expect(vocalDropDb).toBeGreaterThan(25);
    expect(
      rmsDb(vocal, steadyStart) - rmsDb(vocalOutR, steadyStart),
    ).toBeGreaterThan(25);

    const bass = sine(70, total, 0.5);
    const { outL: bassOutL } = runStereo(bass, bass, 1, "remove");
    expect(rmsDb(bassOutL, steadyStart)).toBeGreaterThan(
      rmsDb(bass, steadyStart) - 1,
    );

    const pannedL = sine(1000, total, 0.5);
    const silence = new Float32Array(total);
    const { outL: pannedOutL, outR: pannedOutR } = runStereo(
      pannedL,
      silence,
      1,
      "remove",
    );
    expect(rmsDb(pannedOutL, steadyStart)).toBeGreaterThan(
      rmsDb(pannedL, steadyStart) - 1,
    );
    // True stereo reconstruction keeps panned instrument on the left, not phase-mirrored onto the right
    expect(
      rmsDb(pannedOutL, steadyStart) - rmsDb(pannedOutR, steadyStart),
    ).toBeGreaterThan(20);
  });

  it("reconstructs unity stereo at level 0", () => {
    const left = sine(880, total, 0.4);
    const right = sine(1320, total, 0.35);
    const { outL, outR } = runStereo(left, right, 0, "remove");
    expect(
      Math.abs(rmsDb(outL, steadyStart) - rmsDb(left, steadyStart)),
    ).toBeLessThan(0.2);
    expect(
      Math.abs(rmsDb(outR, steadyStart) - rmsDb(right, steadyStart)),
    ).toBeLessThan(0.2);
  });

  it("isolates centered vocals and suppresses panned instruments in isolate mode", () => {
    const vocal = sine(1000, total, 0.45);
    const panned = sine(1800, total, 0.45);
    const { outL: vocalOut } = runStereo(vocal, vocal, 1, "isolate");
    const { outL: pannedOut } = runStereo(
      panned,
      new Float32Array(total),
      1,
      "isolate",
    );
    expect(rmsDb(vocalOut, steadyStart)).toBeGreaterThan(
      rmsDb(vocal, steadyStart) - 2,
    );
    expect(
      rmsDb(panned, steadyStart) - rmsDb(pannedOut, steadyStart),
    ).toBeGreaterThan(18);
  });
});
