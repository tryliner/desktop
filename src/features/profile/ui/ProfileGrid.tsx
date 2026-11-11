import { memo, type ReactNode, type Ref } from "react";
import ResizeIcon from "~icons/ph/arrows-horizontal";
import SlidersIcon from "~icons/ph/sliders-horizontal-bold";
import { AnimatePresence, LayoutGroup, motion } from "framer-motion";
import { cn } from "@/shared/lib";
import { GRID_LANES } from "../lib/grid";
import {
  CARD_RADIUS,
  DESIGN_CELL,
  DESIGN_GAP,
  designHeight,
  designWidth,
} from "../lib/gridMetrics";
import type { GridBox } from "../model/types";

export interface GridItem extends GridBox {
  key: string;
  content: ReactNode;
}

type CardPointerDown = (
  event: React.PointerEvent<HTMLDivElement>,
  key: string,
) => void;

type CardResize = (key: string, w: number, h: number) => void;

function spanFor(distance: number, stride: number): 1 | 2 {
  return distance > stride * 1.5 ? 2 : 1;
}

interface ProfileGridProps {
  items: GridItem[];
  scale: number;
  ref?: Ref<HTMLDivElement>;
  editable?: boolean;
  ghostKey?: string | null;
  liftedKey?: string | null;
  onCardPointerDown?: CardPointerDown;
  onCardResize?: CardResize;
  onCardEdit?: (key: string) => void;
  resizeLabel?: string;
  editLabel?: string;
}

const SPRING = {
  type: "spring",
  stiffness: 340,
  damping: 36,
  mass: 0.9,
} as const;
const CROSSFADE = { duration: 0.42, ease: [0.22, 1, 0.36, 1] } as const;

interface GridCellProps extends GridBox {
  cardKey: string;
  content: ReactNode;
  scale: number;
  editable: boolean;
  ghost: boolean;
  lifted: boolean;
  onCardPointerDown?: CardPointerDown;
  onCardResize?: CardResize;
  onCardEdit?: (key: string) => void;
  resizeLabel?: string;
  editLabel?: string;
}

const GridCell = memo(function GridCell({
  cardKey,
  x,
  y,
  w,
  h,
  content,
  scale,
  editable,
  ghost,
  lifted,
  onCardPointerDown,
  onCardResize,
  onCardEdit,
  resizeLabel,
  editLabel,
}: GridCellProps) {
  const startResize = (event: React.PointerEvent<HTMLButtonElement>) => {
    if (!onCardResize || event.button !== 0) return;
    event.stopPropagation();
    event.preventDefault();
    const cell = event.currentTarget.parentElement?.getBoundingClientRect();
    if (!cell) return;
    const stride = (DESIGN_CELL + DESIGN_GAP) * scale;
    const handle = event.currentTarget;
    handle.setPointerCapture(event.pointerId);
    let current = { w, h };
    const move = (next: PointerEvent) => {
      const size = {
        w: spanFor(next.clientX - cell.left, stride),
        h: 1,
      };
      if (size.w === current.w && size.h === current.h) return;
      current = size;
      onCardResize(cardKey, size.w, size.h);
    };
    const stop = () => {
      handle.removeEventListener("pointermove", move);
      handle.removeEventListener("pointerup", stop);
      handle.removeEventListener("pointercancel", stop);
    };
    handle.addEventListener("pointermove", move);
    handle.addEventListener("pointerup", stop);
    handle.addEventListener("pointercancel", stop);
  };

  const placement = {
    gridColumn: `${x + 1} / span ${w}`,
    gridRow: `${y + 1} / span ${h}`,
    borderRadius: CARD_RADIUS * scale,
  };

  return (
    <motion.div
      layout
      transition={SPRING}
      data-card-key={cardKey}
      onPointerDown={
        editable && onCardPointerDown
          ? (event) => onCardPointerDown(event, cardKey)
          : undefined
      }
      style={{
        ...placement,
        backgroundColor: lifted ? "rgb(255 255 255 / 0.035)" : undefined,
        isolation: "isolate",
        WebkitMaskImage: "-webkit-radial-gradient(white, black)",
      }}
      className={cn(
        "group relative min-w-0 overflow-hidden",
        editable && "cursor-grab touch-none select-none",
        ghost &&
          "bg-[repeating-linear-gradient(135deg,var(--fill)_0_6px,transparent_6px_12px)]",
      )}
    >
      <AnimatePresence initial={false}>
        {ghost ? null : (
          <motion.div
            key={`${w}x${h}`}
            data-lifted={lifted ? "" : undefined}
            layout="position"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ opacity: CROSSFADE, layout: SPRING }}
            className="absolute top-0 left-0"
            style={{
              width: designWidth(w),
              height: designHeight(h),
              zoom: scale,
              visibility: lifted ? "hidden" : "visible",
            }}
          >
            {content}
          </motion.div>
        )}
      </AnimatePresence>
      {editable && onCardEdit && !ghost && !lifted ? (
        <button
          type="button"
          aria-label={editLabel}
          onPointerDown={(event) => event.stopPropagation()}
          onClick={() => onCardEdit(cardKey)}
          className="absolute top-2 right-2 z-20 flex h-7 cursor-pointer items-center gap-1.5 rounded-full border-0 bg-black/40 px-2.5 text-[12px] font-[600] text-white opacity-0 shadow-[0_6px_20px_rgb(0_0_0/0.25)] backdrop-blur-[10px] transition-[opacity,transform,background-color] duration-200 ease-out group-hover:opacity-100 hover:bg-black/55 active:scale-95 [transform:translateY(-3px)_scale(0.94)] group-hover:[transform:translateY(0)_scale(1)]"
        >
          <SlidersIcon width={12} height={12} />
          {editLabel}
        </button>
      ) : null}
      {editable && onCardResize && !ghost && !lifted ? (
        <button
          type="button"
          aria-label={resizeLabel}
          onPointerDown={startResize}
          className="absolute right-1.5 bottom-1.5 z-20 flex size-6 cursor-ew-resize touch-none items-center justify-center rounded-full border-0 bg-black/45 p-0 text-white/85 opacity-0 backdrop-blur-[6px] transition-opacity duration-150 group-hover:opacity-100"
        >
          <ResizeIcon width={12} height={12} />
        </button>
      ) : null}
    </motion.div>
  );
});

export function ProfileGrid({
  items,
  scale,
  ref,
  editable = false,
  ghostKey,
  liftedKey,
  onCardPointerDown,
  onCardResize,
  onCardEdit,
  resizeLabel,
  editLabel,
}: ProfileGridProps) {
  return (
    <LayoutGroup>
      <div
        ref={ref}
        className="relative grid min-h-[140px]"
        style={{
          gridTemplateColumns: `repeat(${GRID_LANES}, minmax(0, 1fr))`,
          gridAutoRows: DESIGN_CELL * scale,
          gap: DESIGN_GAP * scale,
        }}
      >
        {items.map((item) => (
          <GridCell
            key={item.key}
            cardKey={item.key}
            x={item.x}
            y={item.y}
            w={item.w}
            h={item.h}
            content={item.content}
            scale={scale}
            editable={editable}
            ghost={ghostKey === item.key}
            lifted={liftedKey === item.key}
            onCardPointerDown={onCardPointerDown}
            onCardResize={onCardResize}
            onCardEdit={onCardEdit}
            resizeLabel={resizeLabel}
            editLabel={editLabel}
          />
        ))}
      </div>
    </LayoutGroup>
  );
}
