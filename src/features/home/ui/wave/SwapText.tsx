import { AnimatePresence, motion } from "framer-motion";
import { cn } from "@/shared/lib";
import { WAVE_EASE } from "./motion";

export default function SwapText({
  text,
  variants = [],
  capBox = false,
}: {
  text: string;
  variants?: readonly string[];
  /** the box is the letters alone, for text centred in a button */
  capBox?: boolean;
}) {
  return (
    <span
      className={cn(
        "relative grid overflow-hidden",
        capBox && "-my-[6px] py-[6px]",
      )}
    >
      {variants.map((variant, index) => (
        <span
          key={index}
          aria-hidden
          className={cn(
            "invisible col-start-1 row-start-1 whitespace-nowrap",
            capBox && "wave-cap-box",
          )}
        >
          {variant}
        </span>
      ))}
      <AnimatePresence initial={false}>
        <motion.span
          key={text}
          className={cn(
            "col-start-1 row-start-1 whitespace-nowrap",
            capBox && "wave-cap-box",
          )}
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
