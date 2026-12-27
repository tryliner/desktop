import { useEffect, useRef } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { CloseCircleFill, SearchLine } from "@mingcute/react";
import { useTranslation } from "@/languages";
import { cn } from "@/shared/lib";
import { WAVE_EASE } from "./motion";

export default function WaveSearchField({
  value,
  onChange,
  placeholder,
  className,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  className?: string;
}) {
  const { t } = useTranslation();
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const timer = window.setTimeout(
      () => inputRef.current?.focus({ preventScroll: true }),
      120,
    );
    return () => window.clearTimeout(timer);
  }, []);

  return (
    <motion.label
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={WAVE_EASE}
      className={cn(
        "absolute bottom-[11.5px] left-[18.5px] flex h-[48px] cursor-text items-center rounded-full bg-wave-fill-raised pr-[14.5px] pl-[18.5px] transition-colors duration-200 focus-within:bg-wave-fill-hover",
        className,
      )}
    >
      <SearchLine size={17} className="shrink-0 text-wave-subtle" />
      <input
        ref={inputRef}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
        spellCheck={false}
        className="ml-[11px] h-full min-w-0 flex-1 border-0 bg-transparent p-0 text-body font-[500] text-white outline-none placeholder:text-wave-subtle"
      />
      <AnimatePresence>
        {value ? (
          <motion.button
            type="button"
            aria-label={t("common.close")}
            onClick={() => {
              onChange("");
              inputRef.current?.focus({ preventScroll: true });
            }}
            initial={{ opacity: 0, scale: 0.85 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.85 }}
            transition={WAVE_EASE}
            className="flex cursor-pointer border-0 bg-transparent p-0 text-wave-subtle hover:text-wave-text"
          >
            <CloseCircleFill size={17.5} />
          </motion.button>
        ) : null}
      </AnimatePresence>
    </motion.label>
  );
}
