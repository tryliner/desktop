import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "framer-motion";
import { acquireEscapeGuard } from "@/shared/utils/escapeGuard";
import { CARD_RADIUS, designHeight, designWidth } from "../../lib/gridMetrics";
import { flipTransform, springCurve } from "../../lib/spring";
import type { DraftCard } from "../../model/types";

const SHEET_WIDTH = 320;
const STAGE_GAP = 48;
const WIDE_LIMIT = 640;
const SQUARE_BOOST = 1.18;
const EASE = "cubic-bezier(0.22, 1, 0.36, 1)";
const RESIZE = `460ms ${EASE}`;
const CROSSFADE = { duration: 0.4, ease: [0.22, 1, 0.36, 1] } as const;
const SHADOW_OPEN = "0 40px 120px rgba(0,0,0,0.5), 0 12px 32px rgba(0,0,0,0.3)";
const SHADOW_CLOSED = "0 0 0 rgba(0,0,0,0), 0 0 0 rgba(0,0,0,0)";

function focusScale(card: DraftCard, viewport: number): number {
  const room = viewport - SHEET_WIDTH - STAGE_GAP - 160;
  const wide = Math.min(WIDE_LIMIT, Math.max(320, room));
  const base = wide / designWidth(2);
  return card.w >= 2 ? base : base * SQUARE_BOOST;
}

function slotOf(key: string): DOMRect | null {
  const slot = document.querySelector(`[data-card-key="${CSS.escape(key)}"]`);
  return slot ? slot.getBoundingClientRect() : null;
}

function useViewportWidth(): number {
  const [width, setWidth] = useState(() => window.innerWidth);
  useEffect(() => {
    const update = () => setWidth(window.innerWidth);
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, []);
  return width;
}

interface ModuleFocusProps {
  card: DraftCard;
  content: ReactNode;
  sheet: ReactNode;
  origin: DOMRect | null;
  closing: boolean;
  onDismiss: () => void;
  onClosed: () => void;
}

export function ModuleFocus({
  card,
  content,
  sheet,
  origin,
  closing,
  onDismiss,
  onClosed,
}: ModuleFocusProps) {
  const cardRef = useRef<HTMLDivElement>(null);
  const sheetRef = useRef<HTMLDivElement>(null);
  const backdropRef = useRef<HTMLDivElement>(null);
  const [shown, setShown] = useState(false);
  const viewport = useViewportWidth();
  const scale = focusScale(card, viewport);
  const width = designWidth(card.w) * scale;
  const height = designHeight(card.h) * scale;

  useEffect(() => acquireEscapeGuard(), []);

  useLayoutEffect(() => {
    const element = cardRef.current;
    if (element && origin) {
      const target = element.getBoundingClientRect();
      const curve = springCurve(200, 25);
      element.animate(
        [
          {
            transform: flipTransform(origin, target),
            boxShadow: SHADOW_CLOSED,
          },
          { transform: "none", boxShadow: SHADOW_OPEN },
        ],
        { duration: curve.duration, easing: curve.easing },
      );
    }
    sheetRef.current?.animate(
      [
        { opacity: 0, transform: "translateX(40px) scale(0.98)" },
        { opacity: 1, transform: "none" },
      ],
      { duration: 520, delay: 70, easing: EASE, fill: "backwards" },
    );
  }, []);

  useEffect(() => {
    const frame = requestAnimationFrame(() => setShown(true));
    return () => cancelAnimationFrame(frame);
  }, []);

  useEffect(() => {
    if (!closing) return;
    const element = cardRef.current;
    const slot = slotOf(card.key);
    const curve = springCurve(190, 27.5);
    const timing = {
      duration: curve.duration,
      easing: curve.easing,
      fill: "forwards" as const,
    };
    backdropRef.current?.animate([{ opacity: 1 }, { opacity: 0 }], {
      duration: Math.round(curve.duration * 0.8),
      easing: EASE,
      fill: "forwards",
    });
    sheetRef.current?.animate(
      [
        { opacity: 1, transform: "none", filter: "blur(0px)" },
        {
          opacity: 0,
          transform: "translateX(32px) scale(0.98)",
          filter: "blur(4px)",
        },
      ],
      { duration: 300, easing: EASE, fill: "forwards" },
    );
    if (!element || !slot) {
      onClosed();
      return;
    }
    const from = element.getBoundingClientRect();
    const flight = element.animate(
      [
        { transform: "none", boxShadow: SHADOW_OPEN },
        { transform: flipTransform(slot, from), boxShadow: SHADOW_CLOSED },
      ],
      timing,
    );
    flight.onfinish = onClosed;
    return () => {
      flight.onfinish = null;
    };
  }, [closing]);

  return createPortal(
    <div
      className="fixed inset-0 z-[220]"
      style={{ pointerEvents: closing ? "none" : "auto" }}
    >
      <div
        ref={backdropRef}
        aria-hidden
        className="absolute inset-0"
        style={{
          opacity: shown ? 1 : 0,
          backgroundColor: "rgba(6,6,8,0.32)",
          backdropFilter: "blur(22px) saturate(1.25)",
          WebkitBackdropFilter: "blur(22px) saturate(1.25)",
          transition: `opacity 520ms ${EASE}`,
        }}
        onPointerDown={onDismiss}
      />
      <div
        className="pointer-events-none absolute inset-0 flex items-center justify-center"
        style={{ gap: STAGE_GAP }}
      >
        <div
          ref={cardRef}
          className="pointer-events-auto relative shrink-0 overflow-hidden will-change-transform"
          style={{
            width,
            height,
            borderRadius: CARD_RADIUS * scale,
            transformOrigin: "0 0",
            boxShadow: SHADOW_OPEN,
            isolation: "isolate",
            transition: `width ${RESIZE}, height ${RESIZE}, border-radius ${RESIZE}`,
          }}
        >
          <AnimatePresence initial={false}>
            <motion.div
              key={`${card.w}x${card.h}`}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={CROSSFADE}
              className="absolute top-0 left-0"
              style={{
                width: designWidth(card.w),
                height: designHeight(card.h),
                zoom: scale,
              }}
            >
              {content}
            </motion.div>
          </AnimatePresence>
        </div>
        <div
          ref={sheetRef}
          className="pointer-events-auto flex max-h-[78vh] shrink-0 flex-col"
          style={{ width: SHEET_WIDTH }}
        >
          {sheet}
        </div>
      </div>
    </div>,
    document.body,
  );
}
