import type { ReactNode } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { DeviceIcon, useRemoteOutput } from "./OutputDevice";

const SPRING = {
  type: "spring",
  stiffness: 520,
  damping: 34,
  mass: 0.8,
} as const;

const ICON = 17;
const CENTRE = 44;

// the icon's own outline plus a 3px gap on every side
const GAP = {
  phone: { width: 18, height: 21 },
  computer: { width: 21, height: 21 },
};

const ROUNDED =
  "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='21' height='21' preserveAspectRatio='none' viewBox='0 0 21 21'%3E%3Crect width='21' height='21' rx='7'/%3E%3C/svg%3E\")";

// the bar is see-through over a page backdrop, so the gap is really cut out of the 50px cover
// instead of being painted over it
function cutOut({ width, height }: { width: number; height: number }) {
  const start = (side: number) =>
    `calc(${CENTRE}px - var(--cut) * ${side / 2}px)`;
  return {
    maskImage: `${ROUNDED}, linear-gradient(#000 0 0)`,
    maskSize: `calc(var(--cut) * ${width}px) calc(var(--cut) * ${height}px), 100% 100%`,
    maskPosition: `${start(width)} ${start(height)}, 0 0`,
    maskRepeat: "no-repeat",
    maskComposite: "exclude",
  };
}

/** the cover of the player bar, with the icon of the device the sound is on when it is not this one */
export function CoverWithOutput({ children }: { children: ReactNode }) {
  const output = useRemoteOutput();

  return (
    <>
      <motion.div
        className="relative size-full overflow-hidden rounded-[8px]"
        style={{
          ...cutOut(output?.kind === "desktop" ? GAP.computer : GAP.phone),
          // this corner is cut away whole; its curve would leave a faint line under the icon
          borderBottomRightRadius: output ? 0 : 8,
        }}
        initial={false}
        animate={{ "--cut": output ? 1 : 0 }}
        transition={SPRING}
      >
        {children}
      </motion.div>
      <AnimatePresence initial={false}>
        {output && (
          <motion.span
            key={output.kind}
            role="img"
            aria-label={output.text}
            title={output.text}
            className="absolute text-accent-brand-text"
            style={{ left: CENTRE - ICON / 2, top: CENTRE - ICON / 2 }}
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            exit={{ scale: 0 }}
            transition={SPRING}
          >
            <DeviceIcon kind={output.kind} size={ICON} />
          </motion.span>
        )}
      </AnimatePresence>
    </>
  );
}
