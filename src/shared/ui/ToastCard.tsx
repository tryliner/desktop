import { useCallback, useLayoutEffect, useRef } from "react";
import { motion, useMotionValue } from "framer-motion";
import { renderNotificationIcon, getNotificationIconColor } from "./toastIcons";
import { type Toast } from "./Toast";

const SWIPE_DISMISS_OFFSET_Y = -12;
const SWIPE_DISMISS_VELOCITY_Y = -120;

export function NotificationCard({
  item,
  index,
  isTop,
  activeCardWidth,
  activeCardHeight,
  onDeckHover,
  onMeasureActive,
  onDismiss,
}: {
  item: Toast;
  index: number;
  isTop: boolean;
  activeCardWidth: number | null;
  activeCardHeight: number | null;
  onDeckHover?: (hovered: boolean) => void;
  onMeasureActive: (w: number, h: number) => void;
  onDismiss: () => void;
}) {
  const cardRef = useRef<HTMLDivElement>(null);
  const didDragRef = useRef(false);
  const y = useMotionValue(0);

  useLayoutEffect(() => {
    if (!isTop || !cardRef.current) return;
    const el = cardRef.current;
    if (el.offsetWidth > 0 || el.offsetHeight > 0) {
      onMeasureActive(el.offsetWidth, el.offsetHeight);
    }
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => {
      if (
        cardRef.current &&
        (cardRef.current.offsetWidth > 0 || cardRef.current.offsetHeight > 0)
      ) {
        onMeasureActive(
          cardRef.current.offsetWidth,
          cardRef.current.offsetHeight,
        );
      }
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [isTop, onMeasureActive]);

  const dismiss = useCallback(() => {
    item.onDismiss?.();
    onDismiss();
  }, [item, onDismiss]);

  const shiftY = item.inSettings ? -19 : 0;
  const yOffset = (index === 0 ? 0 : index === 1 ? 8 : 15) + shiftY;
  const scale = index === 0 ? 1 : index === 1 ? 0.96 : 0.92;
  const opacity = index === 0 ? 1 : index === 1 ? 0.95 : 0.75;
  const zIndex = 30 - index * 10;
  const resolvedAction = item.action ?? item.button;
  const actorContent = (
    <>
      <span
        className="flex shrink-0 items-center justify-center text-text-tertiary"
        style={{ color: getNotificationIconColor(item.variant, item.icon) }}
      >
        {renderNotificationIcon(item.variant, item.icon)}
      </span>
      <span
        className={`block min-w-0 ${
          item.description ? "max-w-[220px]" : "max-w-[380px]"
        } shrink-0 truncate text-text-primary text-body font-[600] leading-tight`}
      >
        {item.message}
      </span>
    </>
  );

  return (
    <motion.div
      ref={cardRef}
      layout
      initial={
        index === 0
          ? { opacity: 0, y: -20 + shiftY, scale: 0.95 }
          : { opacity: 0, y: yOffset, scale }
      }
      animate={{
        opacity,
        y: yOffset,
        scale,
        transition: {
          type: "spring",
          stiffness: 480,
          damping: 38,
          mass: 0.8,
        },
      }}
      exit={{
        opacity: 0,
        y: -48 + shiftY,
        scale: 0.92,
        transition: { duration: 0.18, ease: "easeIn" },
      }}
      drag={index === 0 ? "y" : false}
      dragConstraints={{ top: 0, bottom: 0 }}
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
      className={`relative flex items-center gap-[8px] rounded-item bg-bg-elevated ${
        item.onClick ? "pl-[5px]" : "pl-[12px]"
      } ${resolvedAction ? "pr-[5px]" : "pr-[12px]"} py-[5px] min-h-[38px] box-border ${
        index === 0
          ? `pointer-events-auto ${
              item.onClick ? "cursor-default" : "cursor-grab"
            } active:cursor-grabbing`
          : "pointer-events-none select-none"
      }`}
      style={{
        y,
        gridArea: "1 / 1",
        zIndex,
        transformOrigin: "bottom center",
        maxWidth: "min(520px, calc(100vw - 32px))",
        minHeight: "38px",
        width:
          index > 0 && activeCardWidth ? `${activeCardWidth}px` : undefined,
        height:
          index > 0 && activeCardHeight ? `${activeCardHeight}px` : undefined,
      }}
    >
      <div className="flex min-w-0 flex-1 items-center gap-[6px]">
        {item.onClick ? (
          <button
            type="button"
            onClick={() => {
              if (didDragRef.current) return;
              item.onClick?.();
            }}
            className="flex h-[28px] min-w-0 shrink items-center gap-[8px] rounded-lg pl-[6px] pr-[10px] border-0 bg-transparent text-left cursor-pointer transition-all hover:bg-border-alpha-14 active:scale-[0.96]"
          >
            {actorContent}
          </button>
        ) : (
          <div className="flex min-w-0 shrink items-center gap-[8px]">
            {actorContent}
          </div>
        )}
        {item.description && (
          <>
            <span
              aria-hidden
              className="shrink-0 text-text-tertiary text-[12.5px] leading-tight translate-y-[1px]"
            >
              ·
            </span>
            <span className="block min-w-0 max-w-[260px] truncate text-text-tertiary text-[12.5px] leading-tight translate-y-[1px]">
              {item.description}
            </span>
          </>
        )}
      </div>
      {resolvedAction && (
        <button
          type="button"
          onClick={() => {
            resolvedAction.onClick?.();
            dismiss();
          }}
          className="inline-flex shrink-0 items-center justify-center gap-[4px] px-[10px] h-[28px] rounded-lg text-[12.5px] font-[600] bg-border-alpha-14 hover:bg-border-alpha-33 text-text-primary active:scale-[0.96] transition-all border-0 cursor-pointer"
        >
          {resolvedAction.icon && <span>{resolvedAction.icon}</span>}
          <span>{resolvedAction.label}</span>
        </button>
      )}
    </motion.div>
  );
}
