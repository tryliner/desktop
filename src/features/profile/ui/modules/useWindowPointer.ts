import { useEffect, type RefObject } from "react";
import type { DragState } from "./dragState";

export function useWindowPointer(
  drag: RefObject<DragState | null>,
  onMove: (state: DragState, event: PointerEvent) => void,
  onUp: () => void,
) {
  useEffect(() => {
    const move = (event: PointerEvent) => {
      const state = drag.current;
      if (state && event.pointerId === state.pointerId) onMove(state, event);
    };
    const up = (event: PointerEvent) => {
      if (event.pointerId === drag.current?.pointerId) onUp();
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
    return () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
    };
  }, [drag, onMove, onUp]);
}
