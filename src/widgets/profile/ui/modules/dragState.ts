import type { PointerEvent as ReactPointerEvent } from "react";
import type { ModuleLayout } from "../../lib/moduleLayout";
import { DRAG_THRESHOLD } from "./dragMotion";
import type { DragTarget } from "./dragTarget";

export interface DragState {
  key: string;
  pointerId: number;
  startX: number;
  startY: number;
  grabX: number;
  grabY: number;
  x: number;
  y: number;
  active: boolean;
  start: ModuleLayout;
  latest: ModuleLayout;
  swappedWith: string | null;
  hovered: string | null;
  pending: { target: DragTarget; timer: number } | null;
}

export function createDragState(
  key: string,
  event: ReactPointerEvent<HTMLElement>,
  card: HTMLElement,
  container: HTMLElement,
  layout: ModuleLayout,
): DragState {
  const rect = container.getBoundingClientRect();
  const x = event.clientX - rect.left;
  const y = event.clientY - rect.top;
  return {
    key,
    pointerId: event.pointerId,
    startX: event.clientX,
    startY: event.clientY,
    grabX: x - card.offsetLeft,
    grabY: y - card.offsetTop,
    x,
    y,
    active: false,
    start: layout,
    latest: layout,
    swappedWith: null,
    hovered: null,
    pending: null,
  };
}

export function trackPointer(
  state: DragState,
  event: PointerEvent,
  container: HTMLElement,
): boolean {
  const rect = container.getBoundingClientRect();
  state.x = event.clientX - rect.left;
  state.y = event.clientY - rect.top;
  if (!state.active) {
    const travel = Math.hypot(
      event.clientX - state.startX,
      event.clientY - state.startY,
    );
    state.active = travel >= DRAG_THRESHOLD;
  }
  return state.active;
}
