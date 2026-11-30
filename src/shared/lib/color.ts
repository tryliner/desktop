export interface DominantDarkColor {
  r: number;
  g: number;
  b: number;
  rgb: string;
  rgba: (alpha: number) => string;
}

export function rgbToHsl(
  r: number,
  g: number,
  b: number,
): [number, number, number] {
  const normR = r / 255;
  const normG = g / 255;
  const normB = b / 255;
  const max = Math.max(normR, normG, normB);
  const min = Math.min(normR, normG, normB);
  let h = 0;
  let s = 0;
  const l = (max + min) / 2;

  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case normR:
        h = (normG - normB) / d + (normG < normB ? 6 : 0);
        break;
      case normG:
        h = (normB - normR) / d + 2;
        break;
      case normB:
        h = (normR - normG) / d + 4;
        break;
    }
    h /= 6;
  }
  return [h, s, l];
}

export function hslToRgb(
  h: number,
  s: number,
  l: number,
): [number, number, number] {
  if (s === 0) {
    const val = Math.round(l * 255);
    return [val, val, val];
  }

  const hue2rgb = (p: number, q: number, t: number) => {
    let corrected = t;
    if (corrected < 0) corrected += 1;
    if (corrected > 1) corrected -= 1;
    if (corrected < 1 / 6) return p + (q - p) * 6 * corrected;
    if (corrected < 1 / 2) return q;
    if (corrected < 2 / 3) return p + (q - p) * (2 / 3 - corrected) * 6;
    return p;
  };

  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  const r = hue2rgb(p, q, h + 1 / 3);
  const g = hue2rgb(p, q, h);
  const b = hue2rgb(p, q, h - 1 / 3);

  return [Math.round(r * 255), Math.round(g * 255), Math.round(b * 255)];
}

export function extractDarkDominantRgb(
  img: HTMLImageElement,
): [number, number, number] | null {
  try {
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) return null;

    const size = 32;
    canvas.width = size;
    canvas.height = size;
    ctx.drawImage(img, 0, 0, size, size);

    const imgData = ctx.getImageData(0, 0, size, size).data;
    let rSum = 0;
    let gSum = 0;
    let bSum = 0;
    let count = 0;

    let bestColor = { r: 35, g: 35, b: 42 };
    let bestScore = -1;

    for (let i = 0; i < imgData.length; i += 4) {
      const r = imgData[i];
      const g = imgData[i + 1];
      const b = imgData[i + 2];
      const a = imgData[i + 3];

      if (a < 128) continue;

      const max = Math.max(r, g, b);
      const min = Math.min(r, g, b);
      const diff = max - min;
      const lum = 0.299 * r + 0.587 * g + 0.114 * b;
      if (lum < 15 || lum > 240) continue;

      const score = diff * (1 - Math.abs(lum - 128) / 140);
      if (score > bestScore) {
        bestScore = score;
        bestColor = { r, g, b };
      }

      rSum += r;
      gSum += g;
      bSum += b;
      count++;
    }

    if (bestScore <= 8 && count > 0) {
      bestColor = {
        r: Math.round(rSum / count),
        g: Math.round(gSum / count),
        b: Math.round(bSum / count),
      };
    }

    const [h, s] = rgbToHsl(bestColor.r, bestColor.g, bestColor.b);
    const tunedS = Math.min(Math.max(s * 1.15, 0.4), 0.85);
    const tunedL = 0.17;

    return hslToRgb(h, tunedS, tunedL);
  } catch {
    return null;
  }
}

const HUE_BUCKETS = 24;

/**
 * The hue that covers most of the image (weighted by how colorful each pixel is),
 * as a deep, saturated fill for a page header. Covers with hardly any color get a
 * neutral dark grey.
 */
export function extractBannerRgb(
  img: HTMLImageElement,
): [number, number, number] | null {
  try {
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) return null;

    const size = 48;
    canvas.width = size;
    canvas.height = size;
    ctx.drawImage(img, 0, 0, size, size);
    const data = ctx.getImageData(0, 0, size, size).data;

    const weight = Array.from({ length: HUE_BUCKETS }, () => 0);
    const sat = Array.from({ length: HUE_BUCKETS }, () => 0);
    const hueX = Array.from({ length: HUE_BUCKETS }, () => 0);
    const hueY = Array.from({ length: HUE_BUCKETS }, () => 0);
    let total = 0;
    let colored = 0;

    for (let i = 0; i < data.length; i += 4) {
      if (data[i + 3]! < 128) continue;
      total++;
      const [h, s, l] = rgbToHsl(data[i]!, data[i + 1]!, data[i + 2]!);
      if (s < 0.2 || l < 0.1 || l > 0.9) continue;
      colored++;
      // near-black and near-white pixels carry their hue weakly
      const w = s * (1 - Math.abs(l - 0.5));
      const bucket = Math.min(HUE_BUCKETS - 1, Math.floor(h * HUE_BUCKETS));
      weight[bucket] += w;
      sat[bucket] += s * w;
      // hue is circular (red sits at both 0 and 1), so average it as an angle
      hueX[bucket] += Math.cos(h * 2 * Math.PI) * w;
      hueY[bucket] += Math.sin(h * 2 * Math.PI) * w;
    }

    if (total === 0) return null;
    if (colored / total < 0.06) return hslToRgb(0, 0, 0.22);

    // a hue spread over neighbouring buckets still counts as one
    let best = 0;
    let bestScore = -1;
    for (let b = 0; b < HUE_BUCKETS; b++) {
      const prev = weight[(b + HUE_BUCKETS - 1) % HUE_BUCKETS]!;
      const next = weight[(b + 1) % HUE_BUCKETS]!;
      const score = weight[b]! + 0.5 * (prev + next);
      if (score > bestScore) {
        bestScore = score;
        best = b;
      }
    }

    let x = 0;
    let y = 0;
    let w = 0;
    let s = 0;
    for (const b of [best - 1, best, best + 1]) {
      const k = (b + HUE_BUCKETS) % HUE_BUCKETS;
      x += hueX[k]!;
      y += hueY[k]!;
      w += weight[k]!;
      s += sat[k]!;
    }
    let hue = Math.atan2(y, x) / (2 * Math.PI);
    if (hue < 0) hue += 1;
    const avgSat = w > 0 ? s / w : 0.5;

    return hslToRgb(hue, Math.min(Math.max(avgSat * 1.2, 0.5), 0.8), 0.27);
  } catch {
    return null;
  }
}

/**
 * The same hue as a pale tint for the light theme, where the name stays dark on it:
 * the deep fill turned light, its saturation softened so it does not glare.
 */
export function lightBannerRgb(
  deep: [number, number, number],
): [number, number, number] {
  const [h, s] = rgbToHsl(deep[0], deep[1], deep[2]);
  return hslToRgb(h, Math.min(s, 0.6) * 0.85, 0.84);
}
