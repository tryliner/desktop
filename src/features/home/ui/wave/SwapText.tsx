import { AnimatePresence, motion } from "framer-motion";
import { WAVE_EASE } from "./motion";

export default function SwapText({
  text,
  variants = [],
}: {
  text: string;
  variants?: readonly string[];
}) {
  return (
    <span className="relative grid overflow-hidden">
      {variants.map((variant, index) => (
        <span
          key={index}
          aria-hidden
          className="invisible col-start-1 row-start-1 whitespace-nowrap"
        >
          {variant}
        </span>
      ))}
      <AnimatePresence initial={false}>
        <motion.span
          key={text}
          className="col-start-1 row-start-1 whitespace-nowrap"
          initial={{ y: "100%", opacity: 0 }}
          animate={{ y: "0%", opacity: 1 }}
          exit={{ y: "-100%", opacity: 0 }}
          transition={WAVE_EASE}
        >
          {text}
        </motion.span>
      </AnimatePresence>
    </span>
  );
}
