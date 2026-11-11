import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type RefObject,
} from "react";
import { fitLane, GRID_LANES } from "../lib/grid";
import {
  DESIGN_CELL,
  DESIGN_GAP,
  designHeight,
  designWidth,
} from "../lib/gridMetrics";
import type { DraftCard } from "../model/types";

const DRAG_THRESHOLD = 5;
const DROP_BELOW_GRID = 160;

export type DragSource = "grid" | "inventory";

export interface DragItem {
  card: DraftCard;
  source: DragSource;
}

export interface DragCell {
  x: number;
  y: number;
}

export interface LiveDrag {
  item: DragItem;
  width: number;
  height: number;
  over: "grid" | "panel" | null;
  cell: DragCell | null;
}

interface Pointer {
  item: DragItem;
  pointerId: number;
  startX: number;
  startY: number;
  x: number;
  y: number;
  offsetX: number;
  offsetY: number;
  width: number;
  height: number;
  active: boolean;
  over: LiveDrag["over"];
  cell: DragCell | null;
}

interface CardDragOptions {
  gridRef: RefObject<HTMLElement | null>;
  scale: () => number;
  panelRef: RefObject<HTMLElement | null>;
  onDrop: (item: DragItem, cell: DragCell) => void;
  onRemove: (item: DragItem) => void;
  onTap: (item: DragItem) => void;
}

function inside(rect: DOMRect, x: number, y: number, below = 0): boolean {
  return (
    x >= rect.left &&
    x <= rect.right &&
    y >= rect.top &&
    y <= rect.bottom + below
  );
}

function sameTarget(a: Pointer, b: LiveDrag | null): boolean {
  return (
    b !== null &&
    a.over === b.over &&
    a.width === b.width &&
    a.cell?.x === b.cell?.x &&
    a.cell?.y === b.cell?.y
  );
}

export function useCardDrag({
  gridRef,
  scale,
  panelRef,
  onDrop,
  onRemove,
  onTap,
}: CardDragOptions) {
  const [live, setLive] = useState<LiveDrag | null>(null);
  const pointer = useRef<Pointer | null>(null);
  const liveRef = useRef<LiveDrag | null>(null);
  const floating = useRef<HTMLDivElement | null>(null);
  const frame = useRef(0);
  const handlers = useRef({ scale, onDrop, onRemove, onTap });
  handlers.current = { scale, onDrop, onRemove, onTap };

  const place = useCallback(() => {
    frame.current = 0;
    const drag = pointer.current;
    const element = floating.current;
    if (!drag || !element) return;
    element.style.transform = `translate3d(${drag.x - drag.offsetX}px, ${drag.y - drag.offsetY}px, 0) scale(1.02)`;
  }, []);

  const floatingRef = useCallback(
    (element: HTMLDivElement | null) => {
      floating.current = element;
      if (element) place();
    },
    [place],
  );

  const begin = useCallback(
    (event: React.PointerEvent, item: DragItem, element: HTMLElement) => {
      if (event.button !== 0) return;
      const rect = element.getBoundingClientRect();
      pointer.current = {
        item,
        pointerId: event.pointerId,
        startX: event.clientX,
        startY: event.clientY,
        x: event.clientX,
        y: event.clientY,
        offsetX: event.clientX - rect.left,
        offsetY: event.clientY - rect.top,
        width: rect.width,
        height: rect.height,
        active: false,
        over: null,
        cell: null,
      };
    },
    [],
  );

  useEffect(() => {
    const publish = (drag: Pointer | null) => {
      if (drag && sameTarget(drag, liveRef.current)) return;
      if (!drag && !liveRef.current) return;
      const next: LiveDrag | null = drag
        ? {
            item: drag.item,
            width: drag.width,
            height: drag.height,
            over: drag.over,
            cell: drag.cell,
          }
        : null;
      liveRef.current = next;
      setLive(next);
    };
    const move = (event: PointerEvent) => {
      const drag = pointer.current;
      if (!drag || event.pointerId !== drag.pointerId) return;
      const moved = Math.hypot(
        event.clientX - drag.startX,
        event.clientY - drag.startY,
      );
      if (!drag.active && moved < DRAG_THRESHOLD) return;
      drag.active = true;
      drag.x = event.clientX;
      drag.y = event.clientY;
      drag.over = null;
      drag.cell = null;
      const gridElement = gridRef.current;
      const grid = gridElement?.getBoundingClientRect();
      const panel = panelRef.current?.getBoundingClientRect();
      if (
        gridElement &&
        grid &&
        inside(grid, event.clientX, event.clientY, DROP_BELOW_GRID)
      ) {
        const scale = handlers.current.scale();
        const { w, h } = drag.item.card;
        const width = designWidth(w) * scale;
        const height = designHeight(h) * scale;
        if (
          Math.abs(drag.width - width) > 0.5 ||
          Math.abs(drag.height - height) > 0.5
        ) {
          drag.offsetX = Math.min(drag.offsetX, width / 2);
          drag.offsetY = Math.min(drag.offsetY, height / 2);
          drag.width = width;
          drag.height = height;
        }
        const gap = DESIGN_GAP * scale;
        const laneStride = (grid.width + gap) / GRID_LANES;
        const rowStride = DESIGN_CELL * scale + gap;
        const left = event.clientX - drag.offsetX - grid.left;
        const top = event.clientY - drag.offsetY - grid.top;
        drag.over = "grid";
        drag.cell = {
          x: fitLane(Math.round(left / laneStride), w),
          y: Math.max(0, Math.round(top / rowStride)),
        };
      } else if (panel && inside(panel, event.clientX, event.clientY)) {
        drag.over = "panel";
      }
      publish(drag);
      if (!frame.current) frame.current = requestAnimationFrame(place);
    };
    const finish = (event: PointerEvent, cancelled: boolean) => {
      const drag = pointer.current;
      if (!drag || event.pointerId !== drag.pointerId) return;
      pointer.current = null;
      publish(null);
      if (cancelled) return;
      if (!drag.active) {
        handlers.current.onTap(drag.item);
        return;
      }
      if (drag.over === "grid" && drag.cell) {
        handlers.current.onDrop(drag.item, drag.cell);
      } else if (drag.over === "panel" && drag.item.source === "grid") {
        handlers.current.onRemove(drag.item);
      }
    };
    const up = (event: PointerEvent) => finish(event, false);
    const cancel = (event: PointerEvent) => finish(event, true);
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", cancel);
    return () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", cancel);
      if (frame.current) cancelAnimationFrame(frame.current);
    };
  }, [gridRef, panelRef, place]);

  return { live, begin, floatingRef };
}
