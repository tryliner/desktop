import { useLayoutEffect, useRef, type ReactNode } from "react";
import { AnimatePresence, motion } from "framer-motion";
import type { FriendEntry } from "@/features/friends";
import { MORPH_FADE } from "@/shared/ui";

const SLIDE = { duration: 260, easing: "cubic-bezier(0.22, 1, 0.36, 1)" };

export function FriendGrid({
  entries,
  renderTile,
}: {
  entries: FriendEntry[];
  renderTile: (entry: FriendEntry) => ReactNode;
}) {
  const gridRef = useRef<HTMLDivElement>(null);
  const places = useRef(new Map<string, { x: number; y: number }>());

  useLayoutEffect(() => {
    const next = new Map<string, { x: number; y: number }>();
    const present = new Set(entries.map((entry) => entry.user.id));
    const cells =
      gridRef.current?.querySelectorAll<HTMLElement>("[data-friend]") ?? [];
    for (const cell of cells) {
      const id = cell.dataset.friend!;
      if (!present.has(id)) continue;
      const place = { x: cell.offsetLeft, y: cell.offsetTop };
      const before = places.current.get(id);
      next.set(id, place);
      const slider = cell.firstElementChild;
      if (!before || !slider?.animate) continue;
      if (before.x === place.x && before.y === place.y) continue;
      const shift = new DOMMatrix(getComputedStyle(slider).transform);
      slider.getAnimations().forEach((animation) => animation.cancel());
      slider.animate(
        [
          {
            transform: `translate(${before.x + shift.e - place.x}px, ${before.y + shift.f - place.y}px)`,
          },
          { transform: "none" },
        ],
        SLIDE,
      );
    }
    places.current = next;
  }, [entries]);

  return (
    <div
      ref={gridRef}
      className="relative grid grid-cols-5 gap-x-[8px] gap-y-[16px] py-[18px]"
    >
      <AnimatePresence initial={false} mode="popLayout">
        {entries.map((entry) => (
          <motion.div
            key={entry.user.id}
            data-friend={entry.user.id}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={MORPH_FADE}
            className="min-w-0"
          >
            <div>{renderTile(entry)}</div>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
