export interface StickerBox {
  width: number;
  height: number;
}

export interface ScatterLayout {
  positions: { x: number; y: number }[];
  origin: { x: number; y: number };
  width: number;
  height: number;
}

interface Rect extends StickerBox {
  x: number;
  y: number;
}

export const STICKER_GAP = 6;
const BOARD_PADDING = 20;
const SPIRAL_STEP = 0.3;
const SPIRAL_SPREAD = 2;
const SPIRAL_STRETCH = 2.2;
const GOLDEN_ANGLE = 2.39996;
const MAX_STEPS = 4000;

function overlaps(a: Rect, b: Rect) {
  return (
    a.x < b.x + b.width + STICKER_GAP &&
    b.x < a.x + a.width + STICKER_GAP &&
    a.y < b.y + b.height + STICKER_GAP &&
    b.y < a.y + a.height + STICKER_GAP
  );
}

function spiralPoint(step: number, turn: number) {
  const angle = step * SPIRAL_STEP;
  const radius = angle * SPIRAL_SPREAD;
  return {
    x: Math.cos(angle + turn) * radius * SPIRAL_STRETCH,
    y: Math.sin(angle + turn) * radius,
  };
}

function place(box: StickerBox, index: number, placed: Rect[]): Rect {
  for (let step = 0; step < MAX_STEPS; step++) {
    const point = spiralPoint(step, index * GOLDEN_ANGLE);
    const rect = {
      ...box,
      x: Math.round(point.x - box.width / 2),
      y: Math.round(point.y - box.height / 2),
    };
    if (!placed.some((other) => overlaps(other, rect))) return rect;
  }
  const bottom = Math.max(...placed.map((rect) => rect.y + rect.height));
  return { ...box, x: 0, y: bottom + STICKER_GAP };
}

export function scatterStickers(boxes: StickerBox[]): ScatterLayout {
  const placed: Rect[] = [];
  for (const [index, box] of boxes.entries()) {
    placed.push(place(box, index, placed));
  }
  if (placed.length === 0) {
    return { positions: [], origin: { x: 0, y: 0 }, width: 0, height: 0 };
  }
  const left = Math.min(...placed.map((rect) => rect.x)) - BOARD_PADDING;
  const top = Math.min(...placed.map((rect) => rect.y)) - BOARD_PADDING;
  const right = Math.max(...placed.map((rect) => rect.x + rect.width));
  const bottom = Math.max(...placed.map((rect) => rect.y + rect.height));
  return {
    positions: placed.map((rect) => ({ x: rect.x - left, y: rect.y - top })),
    origin: { x: -left, y: -top },
    width: right - left + BOARD_PADDING,
    height: bottom - top + BOARD_PADDING,
  };
}
