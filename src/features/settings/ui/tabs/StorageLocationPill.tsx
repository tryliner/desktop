import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { cn } from "@/shared/lib";
import { SMOOTH_EASE as EASE } from "@/shared/hooks/useTweenedNumber";

const SETTLED_SPEED_PX_PER_MS = 0.25;
const STOPPED_AFTER_MS = 50;

export function StorageLocationPill({
  label,
  actionLabel,
  title,
  onClick,
  busy = false,
}: {
  label: string;
  actionLabel: string;
  title?: string;
  onClick: () => void;
  busy?: boolean;
}) {
  const [hovered, setHovered] = useState(false);

  const stopTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastMove = useRef({ x: 0, y: 0, t: 0 });

  const cancelIntent = () => {
    if (stopTimer.current) clearTimeout(stopTimer.current);
    stopTimer.current = null;
  };

  const settle = () => {
    cancelIntent();
    setHovered(true);
  };

  const track = (x: number, y: number, t: number) => {
    lastMove.current = { x, y, t };
    cancelIntent();
    stopTimer.current = setTimeout(settle, STOPPED_AFTER_MS);
  };

  useEffect(() => cancelIntent, []);

  const active = hovered && !busy;
  const shown = active ? actionLabel : label;

  const [swap, setSwap] = useState({ shown, key: 0 });
  if (swap.shown !== shown) setSwap({ shown, key: swap.key + 1 });

  return (
    <button
      type="button"
      title={title}
      disabled={busy}
      aria-label={actionLabel}
      onPointerEnter={(event) =>
        track(event.clientX, event.clientY, event.timeStamp)
      }
      onPointerMove={(event) => {
        if (hovered) return;
        const last = lastMove.current;
        const speed =
          Math.hypot(event.clientX - last.x, event.clientY - last.y) /
          Math.max(event.timeStamp - last.t, 1);
        if (speed < SETTLED_SPEED_PX_PER_MS) {
          settle();
          return;
        }
        track(event.clientX, event.clientY, event.timeStamp);
      }}
      onPointerLeave={() => {
        cancelIntent();
        setHovered(false);
      }}
      onClick={() => {
        cancelIntent();
        setHovered(true);
        onClick();
      }}
      className={cn(
        "grid h-[30px] max-w-[220px] shrink-0 place-items-center overflow-hidden rounded-full border-0 px-[12px] text-body font-[500] tabular-nums whitespace-nowrap transition-colors duration-300",
        busy ? "cursor-default" : "cursor-pointer",
        active
          ? "bg-border-alpha-14 text-text-primary"
          : "bg-fill text-text-secondary",
      )}
    >
      {[label, actionLabel].map((text, index) => (
        <span
          key={index}
          aria-hidden
          className="invisible col-start-1 row-start-1 max-w-full truncate"
        >
          {text}
        </span>
      ))}
      <AnimatePresence initial={false}>
        <motion.span
          key={swap.key}
          className="col-start-1 row-start-1 max-w-full truncate"
          initial={{ y: "100%", opacity: 0 }}
          animate={{ y: "0%", opacity: 1 }}
          exit={{
            y: "-100%",
            opacity: 0,
            transition: {
              duration: 0.28,
              ease: EASE,
              opacity: { duration: 0.12 },
            },
          }}
          transition={{ duration: 0.28, ease: EASE }}
        >
          {shown}
        </motion.span>
      </AnimatePresence>
    </button>
  );
}
