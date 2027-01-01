import { useCallback, useLayoutEffect, useRef } from "react";
import { AnimatePresence, motion, useMotionValue } from "framer-motion";
import { cn } from "@/shared/lib";
import {
  MORPH_SPRING,
  MorphLayer,
  useMorphSize,
  type MorphSize,
} from "./Morph";
import { renderNotificationIcon, getNotificationIconColor } from "./toastIcons";
import { type Toast } from "./Toast";

const SWIPE_DISMISS_OFFSET_Y = -12;
const SWIPE_DISMISS_VELOCITY_Y = -120;

const DECK_OFFSETS = [0, 7, 14];
const DECK_SCALES = [1, 0.96, 0.92];
const DECK_SURFACES = [
  "bg-[#e6e6eb] dark:bg-[#1a1a1b]",
  "bg-[#dedee3] dark:bg-[#151516]",
  "bg-[#d6d6db] dark:bg-[#111112]",
];

function lookOf(item: Toast): string {
  if (item.panel) return "panel";
  const icon = typeof item.icon === "string" ? item.icon : item.variant;
  const labels = item.actions.map((action) => action.label).join("|");
  if (item.look) return [item.look, item.description, labels].join("\n");
  return [icon, item.message, item.description, labels]
    .join("\n")
    .replace(/\d/g, "#");
}

function ToastRow({
  item,
  onOpen,
  onDismiss,
}: {
  item: Toast;
  onOpen: () => void;
  onDismiss: () => void;
}) {
  const tall = Boolean(item.art);
  const actor = (
    <>
      {item.art ?? (
        <span
          className="flex shrink-0 items-center justify-center text-text-secondary"
          style={{ color: getNotificationIconColor(item.variant, item.icon) }}
        >
          {renderNotificationIcon(item.variant, item.icon)}
        </span>
      )}
      <span
        className={cn(
          "block min-w-0 shrink-0 truncate text-[13.5px] leading-[18px] font-[600] text-text-primary tabular-nums",
          item.description ? "max-w-[220px]" : "max-w-[380px]",
        )}
      >
        {item.message}
      </span>
    </>
  );

  return (
    <div
      className={cn(
        "flex items-center gap-[10px]",
        tall ? "h-[46px]" : "h-[40px]",
        item.onClick || tall ? "pl-[6px]" : "pl-[12px]",
        item.actions.length > 0 ? "pr-[5px]" : "pr-[14px]",
      )}
    >
      <div className="flex min-w-0 flex-1 items-center gap-[6px]">
        {item.onClick ? (
          <button
            type="button"
            onClick={onOpen}
            className="flex h-[30px] shrink-0 cursor-pointer items-center gap-[8px] rounded-[9px] border-0 bg-transparent pr-[8px] pl-[6px] text-left transition-[background-color,scale] duration-150 hover:bg-fill active:scale-[0.97]"
          >
            {actor}
          </button>
        ) : (
          <div
            className={cn(
              "flex shrink-0 items-center",
              tall ? "gap-[14px]" : "gap-[8px]",
            )}
          >
            {actor}
          </div>
        )}
        {item.description && (
          <span className="block max-w-[260px] min-w-0 truncate text-[13px] leading-[18px] font-[500] text-text-secondary tabular-nums">
            <span aria-hidden>· </span>
            {item.description}
          </span>
        )}
      </div>
      {item.actions.length > 0 && (
        <div className="flex shrink-0 items-center gap-[4px]">
          {item.actions.map((action) => (
            <button
              key={action.label}
              type="button"
              onClick={() => {
                action.onClick();
                if (!action.keep) onDismiss();
              }}
              className={cn(
                "inline-flex shrink-0 cursor-pointer items-center justify-center gap-[6px] rounded-[9px] border-0 px-[12px] text-[13px] font-[600] whitespace-nowrap transition-[background-color,opacity,scale] duration-150 active:scale-[0.96]",
                tall ? "h-[34px]" : "h-[30px]",
                action.primary
                  ? "bg-btn-primary-bg text-btn-primary-text hover:opacity-90"
                  : "bg-fill text-text-primary hover:bg-fill-strong",
              )}
            >
              {action.icon}
              <span>{action.label}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export function NotificationCard({
  item,
  index,
  offset,
  activeSize,
  onDeckHover,
  onMeasureActive,
  onDismiss,
}: {
  item: Toast;
  index: number;
  offset: number;
  activeSize: MorphSize | null;
  onDeckHover?: (hovered: boolean) => void;
  onMeasureActive: (size: MorphSize) => void;
  onDismiss: () => void;
}) {
  const cardRef = useRef<HTMLDivElement>(null);
  const didDragRef = useRef(false);
  const naturalRef = useRef<{ look: string; size: MorphSize } | null>(null);
  const y = useMotionValue(0);
  const { resize, isMorphing } = useMorphSize(cardRef);

  const isPanel = Boolean(item.panel);
  const isFront = index === 0 || isPanel;
  const look = lookOf(item);

  const handleSize = useCallback(
    (size: MorphSize) => {
      if (size.width === 0) return;
      const flows =
        isPanel && naturalRef.current?.look === look && !isMorphing();
      naturalRef.current = { look, size };
      if (!isFront) return;
      resize(size, flows);
      if (!isPanel) onMeasureActive(size);
    },
    [isFront, isPanel, isMorphing, look, onMeasureActive, resize],
  );

  useLayoutEffect(() => {
    const natural = naturalRef.current?.size;
    if (isFront) {
      if (!natural) return;
      resize(natural);
      if (!isPanel) onMeasureActive(natural);
    } else if (activeSize ?? natural) {
      resize((activeSize ?? natural)!);
    }
  }, [isFront, isPanel, activeSize, onMeasureActive, resize]);

  const dismiss = useCallback(() => {
    item.onDismiss?.();
    onDismiss();
  }, [item, onDismiss]);

  const shiftY = item.inSettings ? -19 : 0;
  const rank = isPanel ? 0 : index;
  const restY = DECK_OFFSETS[rank]! + offset + shiftY;
  const scale = DECK_SCALES[rank]!;

  return (
    <motion.div
      ref={cardRef}
      role="status"
      initial={
        isFront
          ? { opacity: 0, y: restY - 20, scale: 0.95 }
          : { opacity: 0, y: restY, scale }
      }
      animate={{ opacity: 1, y: restY, scale, transition: MORPH_SPRING }}
      exit={{
        opacity: 0,
        y: isFront ? restY - 48 : restY - 8,
        scale: scale - 0.08,
        transition: { duration: 0.18, ease: "easeIn" },
      }}
      drag={isFront && !isPanel ? "y" : false}
      dragConstraints={{ top: restY, bottom: restY }}
      dragElastic={{ top: 0.85, bottom: 0.08 }}
      onDragStart={() => {
        didDragRef.current = true;
        onDeckHover?.(true);
      }}
      onDragEnd={(_, info) => {
        onDeckHover?.(false);
        setTimeout(() => {
          didDragRef.current = false;
        }, 0);
        if (
          info.offset.y < SWIPE_DISMISS_OFFSET_Y ||
          info.velocity.y < SWIPE_DISMISS_VELOCITY_Y
        ) {
          y.stop();
          dismiss();
        }
      }}
      onMouseEnter={() => onDeckHover?.(true)}
      onMouseLeave={() => onDeckHover?.(false)}
      data-no-window-drag
      data-toast-panel={isPanel ? "" : undefined}
      className={cn(
        "relative box-border overflow-hidden transition-[background-color,border-radius] duration-200",
        isPanel
          ? "rounded-[18px] bg-[#ececf0] dark:bg-[#1f1f21]"
          : `rounded-[14px] ${DECK_SURFACES[rank]}`,
        isFront ? "pointer-events-auto" : "pointer-events-none select-none",
        isFront &&
          !isPanel &&
          (item.onClick ? "cursor-default" : "cursor-grab") +
            " active:cursor-grabbing",
      )}
      style={{
        y,
        gridArea: "1 / 1",
        zIndex: isPanel ? 5 : 30 - index * 10,
        transformOrigin: "bottom center",
      }}
    >
      <div
        className={cn(
          "transition-opacity duration-150",
          isFront ? "opacity-100" : "opacity-0",
        )}
      >
        <AnimatePresence initial={false}>
          <MorphLayer
            key={look}
            onSize={handleSize}
            className="w-max"
            style={{ maxWidth: "min(560px, calc(100vw - 32px))" }}
          >
            {item.panel ?? (
              <ToastRow
                item={item}
                onOpen={() => {
                  if (!didDragRef.current) item.onClick?.();
                }}
                onDismiss={dismiss}
              />
            )}
          </MorphLayer>
        </AnimatePresence>
      </div>
    </motion.div>
  );
}
