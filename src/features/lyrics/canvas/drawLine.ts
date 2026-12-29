import { drawToken, white } from "./drawWord";
import { backgroundFont, mainFont, subtitleFont } from "./fonts";
import { tokenHighlight, type TokenHighlight } from "./timing";
import type { LineLayout, LyricsMotionMode, LyricsTypography } from "./types";

const INACTIVE_ALPHA = 0.3;
const BACKGROUND_ALPHA = INACTIVE_ALPHA * 0.78;
const SUBTITLE_ALPHA = 0.6;
const REM_PX = 16;
const UNTIMED_HIGHLIGHT: TokenHighlight = {
  opacity: 1,
  solid: 1.4,
  clear: 1.4,
  glowRem: 0,
};

export function drawLine(
  ctx: CanvasRenderingContext2D,
  layout: LineLayout,
  top: number,
  timeMs: number,
  type: LyricsTypography,
  dpr: number,
  now: number,
  timed = true,
  motion: LyricsMotionMode = "smooth",
) {
  const { line } = layout;
  ctx.direction = line.rtl ? "rtl" : "ltr";
  let current = "";
  for (const placed of layout.tokens) {
    const background = placed.token.background;
    const font = background ? backgroundFont(type) : mainFont(type);
    if (font !== current) {
      current = font;
      ctx.font = font;
    }
    const currentHighlight = timed
      ? tokenHighlight(placed.token, line, timeMs, now)
      : UNTIMED_HIGHLIGHT;
    const highlight = currentHighlight ? { ...currentHighlight } : null;
    if (motion === "fade" && timed && highlight) {
      const elapsed = Math.max(0, timeMs - placed.token.startMs);
      highlight.solid = 1;
      highlight.clear = 1;
      highlight.opacity *= Math.min(1, elapsed / 280);
      highlight.glowRem = 0;
    }
    drawToken(
      {
        ctx,
        top,
        rtl: line.rtl,
        base: background ? BACKGROUND_ALPHA : INACTIVE_ALPHA,
        remPx: REM_PX,
        dpr,
        color: type.color,
      },
      placed,
      highlight,
      motion === "bounce" ? timeMs - placed.token.startMs : -1,
    );
  }
  if (layout.subtitle.length === 0) return;
  ctx.font = subtitleFont(type);
  ctx.fillStyle = white(SUBTITLE_ALPHA, type.color);
  for (const text of layout.subtitle) {
    ctx.fillText(
      text.text,
      text.x,
      Math.round((top + text.baseline) * dpr) / dpr,
    );
  }
}
