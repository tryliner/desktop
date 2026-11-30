import {
  MODULE_COLUMNS,
  insertBefore,
  isHidden,
  moveToColumnEnd,
  swapModules,
  type ModuleLayout,
} from "../../lib/moduleLayout";
import { boxOf, inside, type Box } from "./dragMotion";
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
  hiddenZone: Box | null;
}

const HIDDEN_ZONE_SELECTOR = "[data-hidden-modules]";

export function pointerOver(
  state: DragState,
  current: ModuleLayout,
  cards: Map<string, HTMLElement>,
  container: HTMLElement | null,
): PointerOver {
  const zone = container?.querySelector<HTMLElement>(HIDDEN_ZONE_SELECTOR);
  return {
    dragged: state.key,
    x: state.x,
    y: state.y,
    start: state.start,
    current,
    swappedWith: state.swappedWith,
    cards,
    width: container?.offsetWidth ?? 0,
    hiddenZone: zone ? boxOf(zone) : null,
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

function overOwnSlot(state: PointerOver): boolean {
  const own = state.cards.get(state.dragged);
  return own ? inside(boxOf(own), state.x, state.y) : false;
}

function columnUnder(state: PointerOver, first: number): number | null {
  const column = Math.floor(state.x / (state.width / MODULE_COLUMNS));
  if (column < 0 || column >= MODULE_COLUMNS) return null;
  return first + column;
}

function belowColumn(state: PointerOver, column: number): boolean {
  const bottom = state.current[column].reduce((max, key) => {
    const el = state.cards.get(key);
    return key === state.dragged || !el ? max : Math.max(max, boxOf(el).bottom);
  }, 0);
  return state.y > bottom;
}

function tailUnder(state: PointerOver): number | null {
  const zone = state.hiddenZone;
  if (zone && inside(zone, state.x, state.y)) {
    const column = columnUnder(state, MODULE_COLUMNS);
    if (column === null) return null;
    const entering = !isHidden(state.current, state.dragged);
    return entering || belowColumn(state, column) ? column : null;
  }
  if (zone && state.y >= zone.top) return null;
  const column = columnUnder(state, 0);
  return column !== null && belowColumn(state, column) ? column : null;
}

function cardTarget(state: PointerOver, card: string): DragTarget {
  if (isHidden(state.start, state.dragged) !== isHidden(state.start, card)) {
    return {
      id: card,
      layout: insertBefore(state.start, state.dragged, card),
      swappedWith: null,
    };
  }
  const restoring = card === state.swappedWith;
  return {
    id: card,
    layout: restoring
      ? state.start
      : swapModules(state.start, state.dragged, card),
    swappedWith: restoring ? null : card,
  };
}

export function findDragTarget(state: PointerOver): DragTarget | null {
  if (overOwnSlot(state)) return null;
  const card = cardUnder(state);
  if (card) return cardTarget(state, card);
  const column = tailUnder(state);
  if (column === null) return null;
  return {
    id: `column-${column}`,
    layout: moveToColumnEnd(state.start, state.dragged, column),
    swappedWith: null,
  };
}
