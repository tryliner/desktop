import { useCallback, useLayoutEffect, useRef, useState } from "react";

interface Point {
  x: number;
  y: number;
}

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

export function useBoardPan(focus: Point | null) {
  const viewportRef = useRef<HTMLDivElement>(null);
  const boardRef = useRef<HTMLUListElement>(null);
  const offset = useRef<Point>({ x: 0, y: 0 });
  const [pannable, setPannable] = useState(false);
  const [panning, setPanning] = useState(false);

  const moveTo = useCallback((x: number, y: number) => {
    const viewport = viewportRef.current;
    const board = boardRef.current;
    if (!viewport || !board) return;
    const spareX = viewport.clientWidth - board.offsetWidth;
    const spareY = viewport.clientHeight - board.offsetHeight;
    offset.current = {
      x: spareX >= 0 ? spareX / 2 : clamp(x, spareX, 0),
      y: spareY >= 0 ? spareY / 2 : clamp(y, spareY, 0),
    };
    board.style.transform = `translate3d(${offset.current.x}px, ${offset.current.y}px, 0)`;
    setPannable(spareX < 0 || spareY < 0);
  }, []);

  const focusX = focus?.x;
  const focusY = focus?.y;

  useLayoutEffect(() => {
    const viewport = viewportRef.current;
    if (!viewport || focusX === undefined || focusY === undefined) return;
    moveTo(
      viewport.clientWidth / 2 - focusX,
      viewport.clientHeight / 2 - focusY,
    );
    const observer = new ResizeObserver(() =>
      moveTo(offset.current.x, offset.current.y),
    );
    observer.observe(viewport);
    return () => observer.disconnect();
  }, [focusX, focusY, moveTo]);

  const onPointerDown = useCallback(
    (event: React.PointerEvent<HTMLDivElement>) => {
      const viewport = viewportRef.current;
      if (event.button !== 0 || !pannable || !viewport) return;
      event.stopPropagation();
      event.preventDefault();
      const pointer = { x: event.clientX, y: event.clientY };
      const origin = { ...offset.current };
      viewport.setPointerCapture(event.pointerId);
      setPanning(true);
      const move = (next: PointerEvent) =>
        moveTo(
          origin.x + next.clientX - pointer.x,
          origin.y + next.clientY - pointer.y,
        );
      const stop = () => {
        viewport.removeEventListener("pointermove", move);
        viewport.removeEventListener("pointerup", stop);
        viewport.removeEventListener("pointercancel", stop);
        setPanning(false);
      };
      viewport.addEventListener("pointermove", move);
      viewport.addEventListener("pointerup", stop);
      viewport.addEventListener("pointercancel", stop);
    },
    [pannable, moveTo],
  );

  return { viewportRef, boardRef, pannable, panning, onPointerDown };
}
