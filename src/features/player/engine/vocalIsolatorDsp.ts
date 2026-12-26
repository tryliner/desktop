export type VocalRemoverMode = "remove" | "isolate";

export const VOCAL_FFT_SIZE = 2048;
export const VOCAL_HOP_SIZE = 512;
export const VOCAL_COLA_NORM = 1.5;

const EPS = 1e-12;
const SMOOTH_ATTACK = 0.38;
const SMOOTH_RELEASE = 0.24;

function clamp01(value: number): number {
  return value <= 0 ? 0 : value >= 1 ? 1 : value;
}

function softLimit(sample: number): number {
  const abs = Math.abs(sample);
  if (abs <= 0.95) return sample;
  return Math.sign(sample) * (0.95 + 0.05 * Math.tanh((abs - 0.95) * 20));
}

export function vocalBandWeight(freqHz: number): number {
  if (freqHz < 110) return 0;
  if (freqHz < 210) {
    const t = (freqHz - 110) / 100;
    return 0.9 * (0.5 - 0.5 * Math.cos(Math.PI * t));
  }
  if (freqHz <= 4500) {
    return 0.9 + 0.1 * Math.min(1, (freqHz - 210) / 180);
  }
  if (freqHz <= 9500) {
    const t = (freqHz - 4500) / 5000;
    return 1 - 0.48 * (0.5 - 0.5 * Math.cos(Math.PI * t));
  }
  if (freqHz <= 14000) {
    const t = (freqHz - 9500) / 4500;
    return 0.52 - 0.27 * (0.5 - 0.5 * Math.cos(Math.PI * t));
  }
  return 0.25;
}

export function createHannWindow(size: number): Float32Array {
  const win = new Float32Array(size);
  for (let i = 0; i < size; i++) {
    win[i] = 0.5 * (1 - Math.cos((2 * Math.PI * i) / size));
  }
  return win;
}

export function fftInPlace(
  re: Float32Array,
  im: Float32Array,
  inverse: boolean,
): void {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      const tr = re[i];
      re[i] = re[j];
      re[j] = tr;
      const ti = im[i];
      im[i] = im[j];
      im[j] = ti;
    }
  }
  const sign = inverse ? 1 : -1;
  for (let len = 2; len <= n; len <<= 1) {
    const half = len >> 1;
    const ang = (sign * 2 * Math.PI) / len;
    const wLenR = Math.cos(ang);
    const wLenI = Math.sin(ang);
    for (let i = 0; i < n; i += len) {
      let wR = 1;
      let wI = 0;
      for (let j = 0; j < half; j++) {
        const uR = re[i + j];
        const uI = im[i + j];
        const k = i + j + half;
        const vR = re[k] * wR - im[k] * wI;
        const vI = re[k] * wI + im[k] * wR;
        re[i + j] = uR + vR;
        im[i + j] = uI + vI;
        re[k] = uR - vR;
        im[k] = uI - vI;
        const nextR = wR * wLenR - wI * wLenI;
        wI = wR * wLenI + wI * wLenR;
        wR = nextR;
      }
    }
  }
  if (inverse) {
    const inv = 1 / n;
    for (let i = 0; i < n; i++) {
      re[i] *= inv;
      im[i] *= inv;
    }
  }
}

export class SpectralVocalIsolator {
  private readonly size = VOCAL_FFT_SIZE;
  private readonly hop = VOCAL_HOP_SIZE;
  private readonly half = VOCAL_FFT_SIZE >> 1;
  private readonly win: Float32Array;
  private readonly weights: Float32Array;
  private readonly formantCore: Float32Array;
  private readonly smoothCenter: Float32Array;
  private readonly vocalMaskBuf: Float32Array;
  private readonly inRingL: Float32Array;
  private readonly inRingR: Float32Array;
  private readonly outRingL: Float32Array;
  private readonly outRingR: Float32Array;
  private readonly reL: Float32Array;
  private readonly imL: Float32Array;
  private readonly reR: Float32Array;
  private readonly imR: Float32Array;
  private inPos = 0;
  private outPos = 0;
  private hopCount = 0;

  constructor(sampleRate: number) {
    this.win = createHannWindow(this.size);
    this.weights = new Float32Array(this.half + 1);
    this.formantCore = new Float32Array(this.half + 1);
    for (let k = 0; k <= this.half; k++) {
      const freq = (k * sampleRate) / this.size;
      this.weights[k] = vocalBandWeight(freq);
      this.formantCore[k] = freq >= 300 && freq <= 4000 ? 1 : 0;
    }
    this.smoothCenter = new Float32Array(this.half + 1);
    this.vocalMaskBuf = new Float32Array(this.half + 1);
    this.inRingL = new Float32Array(this.size);
    this.inRingR = new Float32Array(this.size);
    this.outRingL = new Float32Array(this.size);
    this.outRingR = new Float32Array(this.size);
    this.reL = new Float32Array(this.size);
    this.imL = new Float32Array(this.size);
    this.reR = new Float32Array(this.size);
    this.imR = new Float32Array(this.size);
  }

  public reset(): void {
    this.smoothCenter.fill(0);
    this.inRingL.fill(0);
    this.inRingR.fill(0);
    this.outRingL.fill(0);
    this.outRingR.fill(0);
    this.inPos = 0;
    this.outPos = 0;
    this.hopCount = 0;
  }

  public processBlock(
    inL: Float32Array,
    inR: Float32Array,
    outL: Float32Array,
    outR: Float32Array,
    level: number,
    mode: VocalRemoverMode,
  ): void {
    const mask = this.size - 1;
    const amount = clamp01(level);
    const frames = inL.length;
    for (let i = 0; i < frames; i++) {
      this.inRingL[this.inPos] = inL[i];
      this.inRingR[this.inPos] = inR[i];
      this.inPos = (this.inPos + 1) & mask;

      outL[i] = softLimit(this.outRingL[this.outPos]);
      outR[i] = softLimit(this.outRingR[this.outPos]);
      this.outRingL[this.outPos] = 0;
      this.outRingR[this.outPos] = 0;
      this.outPos = (this.outPos + 1) & mask;

      this.hopCount++;
      if (this.hopCount >= this.hop) {
        this.hopCount = 0;
        this.processFrame(amount, mode);
      }
    }
  }

  private processFrame(amount: number, mode: VocalRemoverMode): void {
    const n = this.size;
    const mask = n - 1;
    const start = this.inPos;
    for (let i = 0; i < n; i++) {
      const idx = (start + i) & mask;
      const w = this.win[i];
      this.reL[i] = this.inRingL[idx] * w;
      this.imL[i] = 0;
      this.reR[i] = this.inRingR[idx] * w;
      this.imR[i] = 0;
    }

    fftInPlace(this.reL, this.imL, false);
    fftInPlace(this.reR, this.imR, false);

    const makeup = 1 + 0.14 * amount;
    const half = this.half;

    // Pass 1: estimate temporally smoothed center-channel vocal probability per bin
    for (let k = 0; k <= half; k++) {
      const lr = this.reL[k];
      const li = this.imL[k];
      const rr = this.reR[k];
      const ri = this.imR[k];

      const mr = 0.5 * (lr + rr);
      const mi = 0.5 * (li + ri);
      const sr = 0.5 * (lr - rr);
      const si = 0.5 * (li - ri);

      const magL = Math.hypot(lr, li);
      const magR = Math.hypot(rr, ri);
      const minMag = magL < magR ? magL : magR;
      const maxMag = (magL > magR ? magL : magR) + EPS;
      const balance = minMag / maxMag;

      const dot = lr * rr + li * ri;
      const cosPhase = Math.max(0, dot / (magL * magR + EPS));

      const powM = mr * mr + mi * mi;
      const powS = sr * sr + si * si;
      const midRatio = powM / (powM + powS + EPS);
      const midScore = clamp01((midRatio - 0.38) / 0.62);

      const rawCenter = balance * cosPhase * midScore;
      const prev = this.smoothCenter[k];
      const alpha = rawCenter > prev ? SMOOTH_ATTACK : SMOOTH_RELEASE;
      const center = prev + alpha * (rawCenter - prev);
      this.smoothCenter[k] = center;
      this.vocalMaskBuf[k] = clamp01(center * this.weights[k]);
    }

    // Pass 2: 3-bin frequency smoothing suppresses watery musical noise, then reconstruct true stereo
    for (let k = 0; k <= half; k++) {
      const lr = this.reL[k];
      const li = this.imL[k];
      const rr = this.reR[k];
      const ri = this.imR[k];

      const mr = 0.5 * (lr + rr);
      const mi = 0.5 * (li + ri);
      const sr = 0.5 * (lr - rr);
      const si = 0.5 * (li - ri);

      const prevMask = k > 0 ? this.vocalMaskBuf[k - 1] : this.vocalMaskBuf[k];
      const nextMask =
        k < half ? this.vocalMaskBuf[k + 1] : this.vocalMaskBuf[k];
      const vocalMask =
        0.2 * prevMask + 0.6 * this.vocalMaskBuf[k] + 0.2 * nextMask;

      let midGain: number;
      let sideGain: number;

      if (mode === "isolate") {
        midGain = 1 - amount + amount * Math.pow(vocalMask, 1.35);
        sideGain = 1 - amount * 0.96;
      } else {
        midGain = Math.max(0, 1 - amount * Math.pow(vocalMask, 0.68) * 1.18);
        sideGain =
          1 - 0.16 * amount * vocalMask * vocalMask * this.formantCore[k];
      }

      const outLr = (mr * midGain + sr * sideGain) * makeup;
      const outLi = (mi * midGain + si * sideGain) * makeup;
      const outRr = (mr * midGain - sr * sideGain) * makeup;
      const outRi = (mi * midGain - si * sideGain) * makeup;

      this.reL[k] = outLr;
      this.imL[k] = outLi;
      this.reR[k] = outRr;
      this.imR[k] = outRi;

      if (k > 0 && k < half) {
        const conj = n - k;
        this.reL[conj] = outLr;
        this.imL[conj] = -outLi;
        this.reR[conj] = outRr;
        this.imR[conj] = -outRi;
      }
    }

    fftInPlace(this.reL, this.imL, true);
    fftInPlace(this.reR, this.imR, true);

    const outStart = this.outPos;
    const scale = 1 / VOCAL_COLA_NORM;
    for (let i = 0; i < n; i++) {
      const idx = (outStart + i) & mask;
      const w = this.win[i] * scale;
      this.outRingL[idx] += this.reL[i] * w;
      this.outRingR[idx] += this.reR[i] * w;
    }
  }
}
