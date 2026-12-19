export type NotchAlign = "start" | "center" | "end";

export const NOTCH_HEIGHT = 30;
const R = 8;
const B = 15;

export interface NotchShape {
  w: number;
  h: number;
  left: number;
  d: string;
  dx: number;
}

function fullWidth(align: NotchAlign, contentWidth: number) {
  return contentWidth + (align === "center" ? 2 * R : R);
}

export function notchShape(
  align: NotchAlign,
  contentWidth: number,
  progress = 1,
): NotchShape {
  const p = Math.max(0, progress);
  const grown = Math.min(1, p);
  const r = R * grown;
  const H = NOTCH_HEIGHT * p;
  const full = fullWidth(align, contentWidth);
  const w = full - (R - r) * (align === "center" ? 2 : 1);
  const room = align === "center" ? (w - 2 * r) / 2 : w - 2 * r;
  const melt = (1 - grown) ** 2;
  const bx = p >= 1 ? B : Math.max(0, Math.min(room, B + (room - B) * melt));
  const by = p >= 1 ? B : Math.max(0, Math.min(B, H - r));
  const dx =
    align === "center" ? (full - w) / 2 : align === "end" ? full - w : 0;
  if (align === "center") {
    return {
      w: full,
      h: NOTCH_HEIGHT,
      left: R,
      dx,
      d: `M0 0H${w}A${r} ${r} 0 0 0 ${w - r} ${r}V${H - by}A${bx} ${by} 0 0 1 ${w - r - bx} ${H}H${r + bx}A${bx} ${by} 0 0 1 ${r} ${H - by}V${r}A${r} ${r} 0 0 0 0 0Z`,
    };
  }
  if (align === "end") {
    return {
      w: full,
      h: NOTCH_HEIGHT + R,
      left: R,
      dx,
      d: `M0 0H${w}V${H + r}A${r} ${r} 0 0 0 ${w - r} ${H}H${r + bx}A${bx} ${by} 0 0 1 ${r} ${H - by}V${r}A${r} ${r} 0 0 0 0 0Z`,
    };
  }
  return {
    w: full,
    h: NOTCH_HEIGHT + R,
    left: 0,
    dx,
    d: `M${w} 0H0V${H + r}A${r} ${r} 0 0 1 ${r} ${H}H${w - r - bx}A${bx} ${by} 0 0 0 ${w - r} ${H - by}V${r}A${r} ${r} 0 0 1 ${w} 0Z`,
  };
}
