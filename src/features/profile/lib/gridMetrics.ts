import type { ModuleSize } from "../model/types";

export const DESIGN_CELL = 221;
export const DESIGN_GAP = 8;
export const CARD_RADIUS = 14;
export const DESIGN_GRID_WIDTH = 4 * DESIGN_CELL + 3 * DESIGN_GAP;

export const MODULE_SIZES: readonly ModuleSize[] = [
  { w: 1, h: 1 },
  { w: 2, h: 1 },
];

function span(cells: number): number {
  return cells * DESIGN_CELL + (cells - 1) * DESIGN_GAP;
}

export function sizeOf(card: { w: number; h: number }): ModuleSize {
  return { w: card.w >= 2 ? 2 : 1, h: card.h >= 2 ? 2 : 1 };
}

export function sizeKey(size: { w: number; h: number }): string {
  return `${size.w}x${size.h}`;
}

export function designWidth(w: number): number {
  return span(w >= 2 ? 2 : 1);
}

export function designHeight(h: number): number {
  return span(h >= 2 ? 2 : 1);
}

export function gridScale(gridWidth: number): number {
  return Math.max(0.1, gridWidth / DESIGN_GRID_WIDTH);
}
