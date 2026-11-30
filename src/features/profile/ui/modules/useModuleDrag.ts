import {
  useCallback,
  useLayoutEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { sameLayout, type ModuleLayout } from "../../lib/moduleLayout";
import {
  HOVER_DELAY_MS,
  boxOf,
  glideMoved,
  landFrom,
  liftTo,
  swallowNextClick,
  type Box,
} from "./dragMotion";
import { createDragState, trackPointer, type DragState } from "./dragState";
import { findDragTarget, pointerOver, type DragTarget } from "./dragTarget";
import { useWindowPointer } from "./useWindowPointer";

export function useModuleDrag(
  layout: ModuleLayout,
  setLayout: (layout: ModuleLayout) => void,
  onCommit?: (layout: ModuleLayout) => void,
) {
  const containerRef = useRef<HTMLDivElement>(null);
  const cards = useRef(new Map<string, HTMLElement>());
  const drag = useRef<DragState | null>(null);
  const before = useRef<Map<string, Box> | null>(null);
  const landing = useRef<{ key: string; left: number; top: number } | null>(
    null,
  );
  const layoutRef = useRef(layout);
  layoutRef.current = layout;
  const [draggingKey, setDraggingKey] = useState<string | null>(null);

  const cardRef = useCallback(
    (key: string) => (el: HTMLElement | null) => {
      if (el) cards.current.set(key, el);
      else cards.current.delete(key);
    },
    [],
  );

  const followPointer = useCallback(() => {
    const state = drag.current;
    const el = state?.active && cards.current.get(state.key);
    if (el) liftTo(el, state.x - state.grabX, state.y - state.grabY);
  }, []);

  const land = useCallback(() => {
    const target = landing.current;
    landing.current = null;
    const el = target && cards.current.get(target.key);
    const release = () => setDraggingKey(null);
    if (el) void landFrom(el, target.left, target.top).then(release);
    else release();
  }, []);

  useLayoutEffect(() => {
    const previous = before.current;
    before.current = null;
    const held = drag.current?.key ?? landing.current?.key;
    if (previous) glideMoved(cards.current, previous, held);
    if (landing.current) land();
    else followPointer();
  }, [layout, followPointer, land]);

  const apply = useCallback(
    (state: DragState, target: DragTarget) => {
      state.pending = null;
      state.swappedWith = target.swappedWith;
      state.latest = target.layout;
      if (sameLayout(target.layout, layoutRef.current)) return;
      before.current = new Map(
        [...cards.current].map(([key, el]) => [key, boxOf(el)]),
      );
      setLayout(target.layout);
    },
    [setLayout],
  );

  const hover = useCallback(
    (state: DragState) => {
      const container = containerRef.current;
      const target = findDragTarget(
        pointerOver(state, layoutRef.current, cards.current, container),
      );
      if ((target?.id ?? null) === state.hovered) return;
      state.hovered = target?.id ?? null;
      if (state.pending) clearTimeout(state.pending.timer);
      state.pending = target && {
        target,
        timer: window.setTimeout(() => apply(state, target), HOVER_DELAY_MS),
      };
    },
    [apply],
  );

  const finish = useCallback(() => {
    const state = drag.current;
    if (state?.pending) {
      clearTimeout(state.pending.timer);
      apply(state, state.pending.target);
    }
    drag.current = null;
    if (!state?.active) return;
    swallowNextClick();
    landing.current = {
      key: state.key,
      left: state.x - state.grabX,
      top: state.y - state.grabY,
    };
    if (!before.current) land();
    if (!sameLayout(state.start, state.latest)) onCommit?.(state.latest);
  }, [apply, land, onCommit]);

  const move = useCallback(
    (state: DragState, event: PointerEvent) => {
      const container = containerRef.current;
      if (!container || !trackPointer(state, event, container)) return;
      setDraggingKey(state.key);
      event.preventDefault();
      followPointer();
      hover(state);
    },
    [followPointer, hover],
  );
  useWindowPointer(drag, move, finish);

  const onPointerDown = useCallback(
    (key: string) => (event: ReactPointerEvent<HTMLElement>) => {
      const el = cards.current.get(key);
      const container = containerRef.current;
      if (event.button !== 0 || drag.current || !el || !container) return;
      drag.current = createDragState(
        key,
        event,
        el,
        container,
        layoutRef.current,
      );
    },
    [],
  );

  return {
    containerRef,
    cardRef,
    cards: cards.current,
    onPointerDown,
    draggingKey,
    followPointer,
  };
}
