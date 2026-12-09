import { motion, useReducedMotion } from "framer-motion";

// the eq / speed popup opens like the search popup: its background grows out of the
const POPUP_SPRING = {
  type: "spring",
  stiffness: 520,
  damping: 41,
  mass: 0.8,
} as const;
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
  children,
}: {
  placement: PopupPlacement;
  popupRef: React.Ref<HTMLDivElement>;
  children: React.ReactNode;
}) {
  const reduceMotion = useReducedMotion();
  const collapsed = { ...placement.from, borderRadius: 8, opacity: 0 };
  return (
    <motion.div
      ref={popupRef}
      initial={reduceMotion ? { opacity: 0 } : false}
      animate={reduceMotion ? { opacity: 1 } : undefined}
      exit={reduceMotion ? { opacity: 0 } : undefined}
      transition={{ duration: 0.16 }}
      className="absolute bottom-[76px] z-[92] prevent-seek"
      style={{ ...placement.style, width: POPUP_WIDTH }}
      onPointerDown={(e) => e.stopPropagation()}
    >
      <motion.div
        aria-hidden="true"
        initial={reduceMotion ? false : collapsed}
        animate={{
          left: 0,
          bottom: 0,
          width: "100%",
          height: "100%",
          borderRadius: 14,
          opacity: 1,
        }}
        exit={
          reduceMotion
            ? undefined
            : {
                ...collapsed,
                transition: {
                  ...POPUP_SPRING,
                  opacity: { duration: 0.1, delay: 0.12 },
                },
              }
        }
        transition={{ ...POPUP_SPRING, opacity: { duration: 0.08 } }}
        className="absolute bg-bg-panel border border-border-primary/50"
      />
      <motion.div
        initial={reduceMotion ? false : { opacity: 0, filter: "blur(6px)" }}
        animate={{
          opacity: 1,
          filter: "blur(0px)",
          transition: { duration: 0.16, ease: "easeOut", delay: 0.07 },
        }}
        exit={
          reduceMotion
            ? undefined
            : {
                opacity: 0,
                filter: "blur(6px)",
                transition: { duration: 0.08, ease: "easeIn" },
              }
        }
        className="relative p-[16px]"
      >
        {children}
      </motion.div>
    </motion.div>
  );
}
