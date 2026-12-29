import type { LyricLineModel, LyricToken } from "../types";

export interface StylizedFrame {
  ctx: CanvasRenderingContext2D;
  width: number;
  height: number;
  dpr: number;
  timeMs: number;
  now: number;
  lines: LyricLineModel[];
  timed: boolean;
  color: string;
  useCustomColor: boolean;
  scale?: number;
  preview?: boolean;
  textGlow?: boolean;
  glowSize?: number;
  textShadow?: boolean;
  shadowSize?: number;
}

export interface WordSlot {
  text: string;
  startMs: number;
  endMs: number;
  durationMs: number;
  index: number;
  progress: number;
  active: boolean;
  sung: boolean;
  background: boolean;
}

export interface ActiveLineContext {
  lineIndex: number;
  line: LyricLineModel;
  prevLine: LyricLineModel | null;
  nextLine: LyricLineModel | null;
  nextNextLine: LyricLineModel | null;
  words: WordSlot[];
  activeWordIndex: number;
  activeWord: WordSlot | null;
  lineProgress: number;
  elapsedMs: number;
  instrumental: boolean;
  beforeStart: boolean;
}

export function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value));
}

export function easeOutCubic(t: number): number {
  const x = 1 - clamp01(t);
  return 1 - x * x * x;
}

export function easeOutBack(t: number): number {
  const x = clamp01(t);
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
}

export function hash01(seed: number): number {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

export function parseHex(hex: string): [number, number, number] {
  const match = /^#([\da-f]{2})([\da-f]{2})([\da-f]{2})$/i.exec(hex);
  if (!match) return [255, 255, 255];
  return [
    parseInt(match[1], 16),
    parseInt(match[2], 16),
    parseInt(match[3], 16),
  ];
}

export function rgba(hex: string, alpha: number): string {
  const [r, g, b] = parseHex(hex);
  return `rgba(${r}, ${g}, ${b}, ${clamp01(alpha).toFixed(3)})`;
}

export function pickColor(frame: StylizedFrame, defaultHex: string): string {
  if (
    frame.useCustomColor &&
    frame.color &&
    frame.color.toLowerCase() !== "#ffffff"
  ) {
    return frame.color;
  }
  return defaultHex;
}

export function linePlainText(line: LyricLineModel | null): string {
  if (!line || line.instrumental) return "";
  return line.tokens
    .filter((token) => !token.background)
    .map((token) => token.text)
    .join("")
    .replace(/\s+/g, " ")
    .trim();
}

function buildWordSlots(
  tokens: LyricToken[],
  lineStartMs: number,
  lineEndMs: number,
  timeMs: number,
): WordSlot[] {
  // Group contiguous non-space tokens into full readable words (e.g. syllable splits)
  const grouped: {
    text: string;
    startMs: number;
    endMs: number;
    background: boolean;
  }[] = [];
  let current: {
    text: string;
    startMs: number;
    endMs: number;
    background: boolean;
  } | null = null;

  for (const token of tokens) {
    if (token.background) continue;
    if (token.space) {
      current = null;
      continue;
    }
    const tokenEnd =
      token.durationMs > 0 ? token.startMs + token.durationMs : token.startMs;
    if (!current) {
      current = {
        text: token.text,
        startMs: token.startMs,
        endMs: tokenEnd,
        background: token.background,
      };
      grouped.push(current);
    } else {
      current.text += token.text;
      current.endMs = Math.max(current.endMs, tokenEnd);
    }
  }

  // Fallback if all tokens were marked background
  if (grouped.length === 0) {
    for (const token of tokens) {
      if (token.space) {
        current = null;
        continue;
      }
      const tokenEnd =
        token.durationMs > 0 ? token.startMs + token.durationMs : token.startMs;
      if (!current) {
        current = {
          text: token.text,
          startMs: token.startMs,
          endMs: tokenEnd,
          background: token.background,
        };
        grouped.push(current);
      } else {
        current.text += token.text;
        current.endMs = Math.max(current.endMs, tokenEnd);
      }
    }
  }

  const totalCount = grouped.length;
  const fallbackSpan = Math.max(800, lineEndMs - lineStartMs);

  return grouped.map((word, index) => {
    const nextStart = grouped[index + 1]?.startMs;
    let startMs = word.startMs;
    let endMs = word.endMs;
    if (endMs <= startMs) {
      if (nextStart !== undefined && nextStart > startMs) {
        endMs = nextStart;
      } else if (lineEndMs > startMs) {
        endMs = lineEndMs;
      } else {
        const step = fallbackSpan / Math.max(1, totalCount);
        startMs = lineStartMs + step * index;
        endMs = startMs + Math.max(180, step);
      }
    }
    const durationMs = Math.max(120, endMs - startMs);
    const progress = clamp01((timeMs - startMs) / durationMs);
    const sung = timeMs >= startMs;
    const active =
      timeMs >= startMs &&
      (index === totalCount - 1
        ? timeMs <= endMs + 450
        : timeMs < (grouped[index + 1]?.startMs ?? endMs));

    return {
      text: word.text,
      startMs,
      endMs,
      durationMs,
      index,
      progress,
      active,
      sung,
      background: word.background,
    };
  });
}

export function resolveActiveLine(
  lines: LyricLineModel[],
  timeMs: number,
  timed: boolean,
): ActiveLineContext | null {
  if (lines.length === 0) return null;

  if (!timed) {
    const lineIndex = Math.floor(Math.max(0, timeMs) / 3600) % lines.length;
    const line = lines[lineIndex];
    const pseudoStart = lineIndex * 3600;
    const pseudoEnd = pseudoStart + 3600;
    const words = buildWordSlots(line.tokens, pseudoStart, pseudoEnd, timeMs);
    const activeWordIndex = Math.max(
      0,
      words.findIndex((w) => w.active),
    );
    return {
      lineIndex,
      line,
      prevLine: lines[lineIndex - 1] ?? null,
      nextLine: lines[lineIndex + 1] ?? null,
      nextNextLine: lines[lineIndex + 2] ?? null,
      words,
      activeWordIndex,
      activeWord: words[activeWordIndex] ?? words[0] ?? null,
      lineProgress: clamp01((timeMs - pseudoStart) / 3600),
      elapsedMs: Math.max(0, timeMs - pseudoStart),
      instrumental: line.instrumental,
      beforeStart: false,
    };
  }

  let activeIndex = -1;
  for (let i = 0; i < lines.length; i++) {
    if (timeMs >= lines[i].startMs - 80) {
      activeIndex = i;
    } else {
      break;
    }
  }

  const beforeStart = activeIndex === -1;
  const lineIndex = beforeStart ? 0 : activeIndex;
  const line = lines[lineIndex];
  const lineEnd =
    line.endMs > line.startMs
      ? line.endMs
      : Number.isFinite(line.nextStartMs)
        ? line.nextStartMs
        : line.startMs + 3200;

  const words = line.instrumental
    ? []
    : buildWordSlots(line.tokens, line.startMs, lineEnd, timeMs);

  let activeWordIndex = -1;
  for (let i = 0; i < words.length; i++) {
    if (words[i].sung) activeWordIndex = i;
  }
  if (activeWordIndex === -1 && words.length > 0) {
    activeWordIndex = 0;
  }

  const duration = Math.max(250, lineEnd - line.startMs);
  return {
    lineIndex,
    line,
    prevLine: lines[lineIndex - 1] ?? null,
    nextLine: lines[lineIndex + 1] ?? null,
    nextNextLine: lines[lineIndex + 2] ?? null,
    words,
    activeWordIndex,
    activeWord: words[activeWordIndex] ?? null,
    lineProgress: beforeStart ? 0 : clamp01((timeMs - line.startMs) / duration),
    elapsedMs: Math.max(0, timeMs - line.startMs),
    instrumental: line.instrumental,
    beforeStart,
  };
}

export interface WrappedRow {
  words: WordSlot[];
  text: string;
}

export function wrapWordsIntoRows(
  ctx: CanvasRenderingContext2D,
  words: WordSlot[],
  maxWidth: number,
  font: string,
  transform?: (text: string) => string,
  maxRows = 4,
): WrappedRow[] {
  if (words.length === 0) return [];
  ctx.font = font;
  const rows: WordSlot[][] = [];
  let current: WordSlot[] = [];

  for (const word of words) {
    const candidate = [...current, word];
    const text = candidate
      .map((item) => (transform ? transform(item.text) : item.text))
      .join(" ");
    if (current.length > 0 && ctx.measureText(text).width > maxWidth) {
      rows.push(current);
      current = [word];
    } else {
      current = candidate;
    }
  }
  if (current.length > 0) rows.push(current);

  // Merge tail if exceeds maxRows
  while (rows.length > maxRows) {
    const tail = rows.pop()!;
    rows[rows.length - 1].push(...tail);
  }

  return rows.map((rowWords) => ({
    words: rowWords,
    text: rowWords
      .map((item) => (transform ? transform(item.text) : item.text))
      .join(" "),
  }));
}

export function fitFontSize(
  ctx: CanvasRenderingContext2D,
  text: string,
  fontSpec: (size: number) => string,
  maxWidth: number,
  initialSize: number,
  minSize = 12,
): number {
  let size = initialSize;
  while (size > minSize) {
    ctx.font = fontSpec(size);
    if (ctx.measureText(text).width <= maxWidth) return size;
    size = Math.max(minSize, size * 0.9);
    if (size === minSize) return minSize;
  }
  return minSize;
}

export function drawInstrumentalPulse(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  unit: number,
  now: number,
  color: string,
) {
  const dotRadius = Math.max(3, unit * 0.16);
  const gap = dotRadius * 3.4;
  ctx.save();
  for (let i = -1; i <= 1; i++) {
    const phase = now * 0.0042 - (i + 1) * 0.65;
    const pulse = 0.5 + 0.5 * Math.sin(phase);
    const scale = 0.78 + pulse * 0.42;
    const alpha = 0.35 + pulse * 0.65;
    ctx.fillStyle = rgba(color, alpha);
    ctx.shadowColor = rgba(color, 0.75);
    ctx.shadowBlur = dotRadius * 2.4 * pulse;
    ctx.beginPath();
    ctx.arc(
      cx + i * gap,
      cy - pulse * dotRadius * 0.9,
      dotRadius * scale,
      0,
      Math.PI * 2,
    );
    ctx.fill();
  }
  ctx.restore();
}

export function drawSubtitleCaption(
  ctx: CanvasRenderingContext2D,
  subtitle: string | null,
  cx: number,
  y: number,
  maxWidth: number,
  size: number,
  color = "#ffffff",
  alpha = 0.58,
) {
  if (!subtitle) return;
  ctx.save();
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const fontSize = fitFontSize(
    ctx,
    subtitle,
    (s) => `500 ${s}px Montserrat, system-ui, sans-serif`,
    maxWidth,
    size,
    10,
  );
  ctx.font = `500 ${fontSize}px Montserrat, system-ui, sans-serif`;
  ctx.fillStyle = rgba(color, alpha);
  ctx.fillText(subtitle, cx, y, maxWidth);
  ctx.restore();
}

// Reusable scratch canvases for spherical / barrel fisheye lens distortion (Rain & Fisheye Tube)
let fisheyeSrcCanvas: HTMLCanvasElement | null = null;
let fisheyeMidCanvas: HTMLCanvasElement | null = null;

function ensureScratch(
  existing: HTMLCanvasElement | null,
  pixelW: number,
  pixelH: number,
): [HTMLCanvasElement, CanvasRenderingContext2D] | null {
  const canvas = existing ?? document.createElement("canvas");
  if (canvas.width !== pixelW || canvas.height !== pixelH) {
    canvas.width = pixelW;
    canvas.height = pixelH;
  }
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, pixelW, pixelH);
  return [canvas, ctx];
}

/**
 * Renders `drawSource` into an offscreen buffer and projects it onto `targetCtx`
 * through a smooth 2-pass spherical/barrel fisheye lens distortion.
 * Pass 1 bulges horizontal strips outward near the vertical center;
 * Pass 2 curves vertical columns into a dome/globe arc.
 */
export function drawFisheyeWarp(
  targetCtx: CanvasRenderingContext2D,
  width: number,
  height: number,
  dpr: number,
  strength: number,
  drawSource: (ctx: CanvasRenderingContext2D) => void,
) {
  const pixelW = Math.max(1, Math.round(width * dpr));
  const pixelH = Math.max(1, Math.round(height * dpr));
  const srcPair = ensureScratch(fisheyeSrcCanvas, pixelW, pixelH);
  const midPair = ensureScratch(fisheyeMidCanvas, pixelW, pixelH);
  if (!srcPair || !midPair) {
    drawSource(targetCtx);
    return;
  }
  fisheyeSrcCanvas = srcPair[0];
  fisheyeMidCanvas = midPair[0];
  const [srcCanvas, srcCtx] = srcPair;
  const [midCanvas, midCtx] = midPair;

  srcCtx.save();
  srcCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  drawSource(srcCtx);
  srcCtx.restore();

  // Pass 1: horizontal bulge (wider at center, pinched smoothly toward top/bottom)
  const hSlices = Math.min(96, Math.max(36, Math.round(height / 3)));
  const sliceH = pixelH / hSlices;
  midCtx.imageSmoothingEnabled = true;
  for (let i = 0; i < hSlices; i++) {
    const sy = i * sliceH;
    const ny = ((i + 0.5) / hSlices) * 2 - 1; // -1 .. 1
    const bulgeX = 1 - strength * 0.24 * ny * ny;
    const dstW = pixelW * bulgeX;
    const dx = (pixelW - dstW) / 2;
    midCtx.drawImage(
      srcCanvas,
      0,
      sy,
      pixelW,
      sliceH + 0.75,
      dx,
      sy,
      dstW,
      sliceH + 0.75,
    );
  }

  // Pass 2: vertical spherical arc (center bulges slightly taller, edges curve inward)
  const vSlices = Math.min(96, Math.max(36, Math.round(width / 3)));
  const sliceW = pixelW / vSlices;
  targetCtx.save();
  targetCtx.setTransform(1, 0, 0, 1, 0, 0);
  targetCtx.imageSmoothingEnabled = true;
  for (let i = 0; i < vSlices; i++) {
    const sx = i * sliceW;
    const nx = ((i + 0.5) / vSlices) * 2 - 1; // -1 .. 1
    const bulgeY = 1 - strength * 0.22 * nx * nx;
    const dstH = pixelH * bulgeY;
    const dy = (pixelH - dstH) / 2;
    targetCtx.drawImage(
      midCanvas,
      sx,
      0,
      sliceW + 0.75,
      pixelH,
      sx,
      dy,
      sliceW + 0.75,
      dstH,
    );
  }
  targetCtx.restore();
}
