import {
  moveToColumnEnd,
  swapModules,
  type ModuleLayout,
} from "../../lib/moduleLayout";
import { boxOf, inside } from "./dragMotion";
import type { DragState } from "./dragState";

export interface DragTarget {
  id: string;
  layout: ModuleLayout;
  swappedWith: string | null;
}

interface PointerOver {
  dragged: string;
  x: number;
  y: number;
  start: ModuleLayout;
  current: ModuleLayout;
  swappedWith: string | null;
  cards: Map<string, HTMLElement>;
  width: number;
}

export function pointerOver(
  state: DragState,
  current: ModuleLayout,
  cards: Map<string, HTMLElement>,
  width: number,
): PointerOver {
  return {
    dragged: state.key,
    x: state.x,
    y: state.y,
    start: state.start,
    current,
    swappedWith: state.swappedWith,
    cards,
    width,
  };
}

function cardUnder(state: PointerOver): string | null {
  for (const [key, el] of state.cards) {
    if (key !== state.dragged && inside(boxOf(el), state.x, state.y)) {
      return key;
    }
  }
  return null;
}

function columnTailUnder(state: PointerOver): number | null {
  const column = Math.floor(state.x / (state.width / state.current.length));
  if (column < 0 || column >= state.current.length) return null;
  const bottom = state.current[column].reduce((max, key) => {
    const el = state.cards.get(key);
    return key === state.dragged || !el ? max : Math.max(max, boxOf(el).bottom);
  }, 0);
  return state.y > bottom ? column : null;
}

export function findDragTarget(state: PointerOver): DragTarget | null {
  const card = cardUnder(state);
  if (card) {
    const restoring = card === state.swappedWith;
    return {
      id: card,
      layout: restoring
        ? state.start
        : swapModules(state.start, state.dragged, card),
      swappedWith: restoring ? null : card,
    };
  }
  const column = columnTailUnder(state);
  if (column === null) return null;
  return {
    id: `column-${column}`,
    layout: moveToColumnEnd(state.start, state.dragged, column),
    swappedWith: null,
  };
}
