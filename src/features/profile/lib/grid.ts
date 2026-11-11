import type { GridBox } from "../model/types";

export const GRID_COLUMNS = 2;
export const COLUMN_LANES = 2;
export const GRID_LANES = GRID_COLUMNS * COLUMN_LANES;

export function overlaps(a: GridBox, b: GridBox): boolean {
  return (
    a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h
  );
}

const topToBottom = (a: GridBox, b: GridBox) => a.y - b.y || a.x - b.x;

export function pack<T extends GridBox>(cards: T[]): T[] {
  const placed: T[] = [];
  for (const card of [...cards].sort(topToBottom)) {
    let y = card.y;
    while (
      y > 0 &&
      !placed.some((other) => overlaps({ ...card, y: y - 1 }, other))
    ) {
      y -= 1;
    }
    placed.push({ ...card, y });
  }
  return placed.sort(topToBottom);
}

export function columnOf(x: number): number {
  return Math.floor(x / COLUMN_LANES);
}

export function fitLane(x: number, w: number): number {
  const lane = Math.min(Math.max(0, x), GRID_LANES - 1);
  const start = columnOf(lane) * COLUMN_LANES;
  return Math.min(lane, start + COLUMN_LANES - w);
}

export function placeAt<T extends GridBox & { key: string }>(
  cards: T[],
  moving: T,
  x: number,
  y: number,
): T[] {
  const anchor = { ...moving, x: fitLane(x, moving.w), y: Math.max(0, y) };
  const placed: T[] = [anchor];
  const others = cards
    .filter((card) => card.key !== moving.key)
    .sort(topToBottom);
  for (const card of others) {
    const next = { ...card };
    let blocker = placed.find((other) => overlaps(next, other));
    while (blocker) {
      next.y = blocker.y + blocker.h;
      blocker = placed.find((other) => overlaps(next, other));
    }
    placed.push(next);
  }
  return pack(placed);
}

export function resized<T extends GridBox & { key: string }>(
  cards: T[],
  key: string,
  w: number,
  h: number,
): T[] {
  const card = cards.find((candidate) => candidate.key === key);
  if (!card || (card.w === w && card.h === h)) return cards;
  return placeAt(cards, { ...card, w, h }, card.x, card.y);
}

export function gridRows(cards: GridBox[]): number {
  return cards.reduce((rows, card) => Math.max(rows, card.y + card.h), 0);
}
