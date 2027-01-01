import { motion, useReducedMotion } from "framer-motion";
import { cn } from "@/shared/lib";
import { useMotionPrefsStore } from "@/shared/preferences/motionPrefsStore";

const POPUP_SPRING = {
  type: "spring",
  stiffness: 520,
  damping: 41,
  mass: 0.8,
} as const;
const POPUP_SLIDE_HIDDEN = { opacity: 0, y: 10, scale: 0.985 } as const;
const POPUP_SLIDE_SHOWN = { opacity: 1, y: 0, scale: 1 } as const;
export const POPUP_WIDTH = 300;
export const POPUP_BOTTOM = 76;

export interface PopupPlacement {
  style: React.CSSProperties;
  from: { left: number; bottom: number; width: number; height: number };
}

export const NO_PLACEMENT: PopupPlacement = {
  style: {},
  from: { left: 0, bottom: 0, width: 0, height: 0 },
};

export function PlayerPopup({
  placement,
  popupRef,
  glass = false,
  children,
}: {
  placement: PopupPlacement;
  popupRef?: React.Ref<HTMLDivElement>;
  glass?: boolean;
  children: React.ReactNode;
}) {
  const reduceMotion = useReducedMotion();
  const popupMorph = useMotionPrefsStore((state) => state.popupMorph);
  const morph = popupMorph && !reduceMotion;
  const collapsed = { ...placement.from, borderRadius: 8, opacity: 0 };
  const hidden = reduceMotion
    ? { opacity: 0 }
    : morph
      ? undefined
      : POPUP_SLIDE_HIDDEN;
  return (
    <motion.div
      ref={popupRef}
      initial={hidden ?? false}
      animate={hidden && (reduceMotion ? { opacity: 1 } : POPUP_SLIDE_SHOWN)}
      exit={hidden}
      transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
      className="absolute bottom-[76px] z-[92] prevent-seek"
      style={{ ...placement.style, width: POPUP_WIDTH }}
      onPointerDown={(e) => e.stopPropagation()}
    >
      <motion.div
        aria-hidden="true"
        initial={morph ? collapsed : false}
        animate={{
          left: 0,
          bottom: 0,
          width: "100%",
          height: "100%",
          borderRadius: 14,
          opacity: 1,
        }}
        exit={
          morph
            ? {
                ...collapsed,
                transition: {
                  ...POPUP_SPRING,
                  opacity: { duration: 0.1, delay: 0.12 },
                },
              }
            : undefined
        }
        transition={{ ...POPUP_SPRING, opacity: { duration: 0.08 } }}
        className={cn(
          "absolute",
          glass
            ? "bg-white/[0.14] backdrop-blur-[40px] backdrop-brightness-[0.75] backdrop-saturate-[1.8]"
            : "border border-border-primary/50 bg-bg-panel",
        )}
      />
      <motion.div
        initial={morph ? { opacity: 0, filter: "blur(6px)" } : false}
        animate={{
          opacity: 1,
          filter: "blur(0px)",
          transition: { duration: 0.16, ease: "easeOut", delay: 0.07 },
        }}
        exit={
          morph
            ? {
                opacity: 0,
                filter: "blur(6px)",
                transition: { duration: 0.08, ease: "easeIn" },
              }
            : undefined
        }
        className="relative p-[16px]"
      >
        {children}
      </motion.div>
    </motion.div>
  );
}
