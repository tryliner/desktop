import type { TokenHighlight } from "./timing";
import type { PlacedToken } from "./types";

export interface TokenPaint {
  ctx: CanvasRenderingContext2D;
  top: number;
  rtl: boolean;
  base: number;
  remPx: number;
  dpr: number;
  color?: string;
}

const SCRATCH_PAD_X = 16;
const SCRATCH_PAD_TOP = 48;
const SCRATCH_PAD_BOTTOM = 24;

let scratchCanvas: HTMLCanvasElement | null = null;
let scratchCtx: CanvasRenderingContext2D | null = null;

function acquireScratch(
  pixelWidth: number,
  pixelHeight: number,
): CanvasRenderingContext2D | null {
  if (typeof document === "undefined") return null;
  if (!scratchCanvas) {
    scratchCanvas = document.createElement("canvas");
    scratchCtx = scratchCanvas.getContext("2d");
  }
  if (!scratchCtx) return null;
  if (scratchCanvas.width < pixelWidth) scratchCanvas.width = pixelWidth;
  if (scratchCanvas.height < pixelHeight) scratchCanvas.height = pixelHeight;
  return scratchCtx;
}

export function white(alpha: number, color = "#ffffff"): string {
  const match = /^#([\da-f]{2})([\da-f]{2})([\da-f]{2})$/i.exec(color);
  const [, red = "ff", green = "ff", blue = "ff"] = match ?? [];
  return `rgba(${parseInt(red, 16)}, ${parseInt(green, 16)}, ${parseInt(blue, 16)}, ${Math.max(0, Math.min(1, alpha)).toFixed(3)})`;
}

function highlightStyle(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  tokenWidth: number,
  rtl: boolean,
  highlight: TokenHighlight,
  color?: string,
): string | CanvasGradient {
  if (highlight.solid >= 1) return white(highlight.opacity, color);
  const width = Math.max(1, tokenWidth);
  const start = rtl ? x + width : x;
  const end = rtl ? x : x + width;
  const gradient = ctx.createLinearGradient(start, y, end, y);
  const solid = highlight.solid;
  const clear = highlight.clear + 1 / width;
  const alphaAt = (offset: number) =>
    highlight.opacity *
    Math.max(0, Math.min(1, (clear - offset) / Math.max(1e-6, clear - solid)));
  gradient.addColorStop(0, white(alphaAt(0), color));
  if (solid > 0 && solid < 1)
    gradient.addColorStop(solid, white(alphaAt(solid), color));
  if (clear > 0 && clear < 1) gradient.addColorStop(clear, white(0, color));
  gradient.addColorStop(1, white(alphaAt(1), color));
  return gradient;
}

/**
 * Draws a gradient-swept token to an offscreen scratch canvas first, then blits
 * it with shadowBlur. Drawing fillText directly with both a CanvasGradient
 * fillStyle and shadowBlur causes Skia/Chromium to mask the shadow by the
 * gradient alpha, slicing the glow vertically at the sweep edge.
 */
function drawGradientGlow(
  paint: TokenPaint,
  placed: PlacedToken,
  highlight: TokenHighlight,
  y: number,
  blur: number,
): boolean {
  const { ctx, dpr, rtl } = paint;
  const dx = Math.floor((placed.x - SCRATCH_PAD_X) * dpr) / dpr;
  const dy = Math.round((y - SCRATCH_PAD_TOP) * dpr) / dpr;
  const localX = placed.x - dx;
  const localY = y - dy;
  const cssWidth = localX + Math.max(1, placed.width) + SCRATCH_PAD_X;
  const cssHeight = localY + SCRATCH_PAD_BOTTOM;
  const pixelWidth = Math.max(1, Math.ceil(cssWidth * dpr));
  const pixelHeight = Math.max(1, Math.ceil(cssHeight * dpr));
  const sctx = acquireScratch(pixelWidth, pixelHeight);
  if (!sctx || !scratchCanvas) return false;

  sctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  sctx.clearRect(0, 0, pixelWidth / dpr, pixelHeight / dpr);
  sctx.font = ctx.font;
  sctx.direction = ctx.direction;
  sctx.textAlign = "left";
  sctx.textBaseline = "alphabetic";
  sctx.fillStyle = highlightStyle(
    sctx,
    localX,
    localY,
    placed.width,
    rtl,
    highlight,
    paint.color,
  );
  sctx.fillText(placed.token.text, localX, localY);

  ctx.save();
  ctx.shadowColor = white(1, paint.color);
  ctx.shadowBlur = blur;
  ctx.drawImage(
    scratchCanvas,
    0,
    0,
    pixelWidth,
    pixelHeight,
    dx,
    dy,
    pixelWidth / dpr,
    pixelHeight / dpr,
  );
  ctx.restore();
  return true;
}

export function drawToken(
  paint: TokenPaint,
  placed: PlacedToken,
  highlight: TokenHighlight | null,
  bounceElapsedMs = -1,
) {
  const { ctx } = paint;
  const y = Math.round((paint.top + placed.baseline) * paint.dpr) / paint.dpr;
  const text = placed.token.text;
  const bounce =
    bounceElapsedMs >= 0 && bounceElapsedMs < 430
      ? Math.sin((bounceElapsedMs / 430) * Math.PI * 2) *
        (1 - bounceElapsedMs / 430) *
        7
      : 0;
  if (bounce !== 0) {
    ctx.save();
    ctx.translate(0, -bounce);
  }
  ctx.fillStyle = white(paint.base, paint.color);
  ctx.fillText(text, placed.x, y);
  if (!highlight || highlight.opacity <= 0) {
    if (bounce !== 0) ctx.restore();
    return;
  }
  if (highlight.clear <= 0) {
    if (bounce !== 0) ctx.restore();
    return;
  }
  if (highlight.glowRem > 0) {
    const blur = highlight.glowRem * paint.remPx * paint.dpr;
    if (
      highlight.solid < 1 &&
      drawGradientGlow(paint, placed, highlight, y, blur)
    ) {
      if (bounce !== 0) ctx.restore();
      return;
    }
    ctx.save();
    ctx.fillStyle = highlightStyle(
      ctx,
      placed.x,
      y,
      placed.width,
      paint.rtl,
      highlight,
      paint.color,
    );
    ctx.shadowColor = white(1, paint.color);
    ctx.shadowBlur = blur;
    ctx.fillText(text, placed.x, y);
    ctx.restore();
    if (bounce !== 0) ctx.restore();
    return;
  }
  ctx.fillStyle = highlightStyle(
    ctx,
    placed.x,
    y,
    placed.width,
    paint.rtl,
    highlight,
    paint.color,
  );
  ctx.fillText(text, placed.x, y);
  if (bounce !== 0) ctx.restore();
}
