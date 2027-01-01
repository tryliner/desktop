import { hexToHsv } from "@/shared/lib/hsvColor";
import { accentTones } from "@/shared/preferences/accentStore";

/** x, y and half width from top to bottom, with the shadow's density at each */
export interface Shadow {
  spine: [x: number, y: number, half: number][];
  alpha: number[];
}

const RAY_LIGHTNESS = 0.49;
const RAY_SATURATION = 0.55;
const YEAR_LIGHTNESS = 0.82;

const css = (h: number, s: number, l: number) =>
  `hsl(${h.toFixed(1)} ${(s * 100).toFixed(1)}% ${(l * 100).toFixed(1)}%)`;

// the card is dark in both themes, so it takes the accent's dark tones
export function cardLight(accent: string) {
  const { h, s, v } = hexToHsv(accentTones(accent, true).fill);
  const l = v * (1 - s / 2);
  const saturation = s === 0 ? 0 : (v - l) / Math.min(l, 1 - l);
  return {
    ray: css(
      h,
      Math.min(Math.sqrt(saturation * s), RAY_SATURATION),
      Math.min(l, RAY_LIGHTNESS),
    ),
    year: css(h, saturation, Math.max(l, YEAR_LIGHTNESS)),
  };
}

export function outline({ spine }: Shadow): string {
  const left = spine.map(([x, y, half]) => `${x - half} ${y}`);
  const right = spine.map(([x, y, half]) => `${x + half} ${y}`).reverse();
  return [...left, ...right].join(" ");
}
