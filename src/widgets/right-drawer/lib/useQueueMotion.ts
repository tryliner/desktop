import { useLayoutEffect, useRef, type RefObject } from "react";

export const QUEUE_MOVE_MS = 220;
const QUEUE_MOVE_EASE = "cubic-bezier(0.22, 1, 0.36, 1)";
const MAX_TRAVEL_ROWS = 4;

interface QueueMotion {
  listRef: RefObject<HTMLElement | null>;
  scrollRef: RefObject<HTMLElement | null>;
  rowKeys: string[];
  rowHeight: number;
  disabled: boolean;
}

export function useQueueMotion({
  listRef,
  scrollRef,
  rowKeys,
  rowHeight,
  disabled,
}: QueueMotion) {
  const previous = useRef(rowKeys);
  const skipped = useRef(false);

  useLayoutEffect(() => {
    const before = previous.current;
    if (before === rowKeys) return;
    previous.current = rowKeys;
    const skip = skipped.current;
    skipped.current = false;
    const list = listRef.current;
    const moved = rowKeys.some(
      (key, index) => index < before.length && before[index] !== key,
    );
    if (skip || disabled || !moved || !list) return;

    const scroll = scrollRef.current;
    const top = scroll ? scroll.scrollTop - rowHeight : 0;
    const bottom = scroll?.clientHeight
      ? scroll.scrollTop + scroll.clientHeight
      : Infinity;
    const onScreen = (index: number) =>
      index * rowHeight >= top && index * rowHeight <= bottom;
    const was = new Map(before.map((key, index) => [key, index]));
    const limit = MAX_TRAVEL_ROWS * rowHeight;

    list
      .querySelectorAll<HTMLElement>("[data-queue-row]")
      .forEach((row, index) => {
        const from = was.get(rowKeys[index]!);
        if (from === index) return;
        if (!onScreen(index) && (from === undefined || !onScreen(from))) return;
        const travel =
          from === undefined
            ? 0
            : Math.max(-limit, Math.min(limit, (from - index) * rowHeight));
        row.animate?.(
          from === undefined
            ? [{ opacity: 0 }, { opacity: 1 }]
            : [
                { transform: `translateY(${travel}px)` },
                { transform: "translateY(0)" },
              ],
          { duration: QUEUE_MOVE_MS, easing: QUEUE_MOVE_EASE },
        );
      });
  }, [rowKeys, rowHeight, disabled, listRef, scrollRef]);

  return skipped;
}
