import type { RefObject } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Search3Line, CloseCircleFill } from "@mingcute/react";
import { useTranslation } from "@/languages";
import { SEARCH_CONTENT_IN, SEARCH_CONTENT_OUT } from "./searchMotion";

interface SearchInputRowProps {
  reduceMotion: boolean | null;
  searchLoading: boolean;
  searchQuery: string;
  setSearchQuery: (value: string) => void;
  inputRef: RefObject<HTMLInputElement | null>;
  onSubmit: () => void;
}

export function SearchInputRow({
  reduceMotion,
  searchLoading,
  searchQuery,
  setSearchQuery,
  inputRef,
  onSubmit,
}: SearchInputRowProps) {
  const { t } = useTranslation();

  return (
    <motion.div
      initial={reduceMotion ? false : { opacity: 0, filter: "blur(6px)" }}
      animate={SEARCH_CONTENT_IN}
      exit={reduceMotion ? undefined : SEARCH_CONTENT_OUT}
      className="relative h-full flex items-center px-[18px] gap-[14px]"
    >
      <span className="shrink-0 size-[19px] flex items-center justify-center text-text-tertiary">
        <AnimatePresence mode="wait" initial={false}>
          {searchLoading ? (
            <motion.span
              key="loader"
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.8 }}
              transition={{ duration: 0.1 }}
              className="inline-block h-[17px] w-[17px] rounded-full border-[1.5px] border-text-secondary border-t-transparent animate-spin"
              aria-hidden="true"
            />
          ) : (
            <motion.span
              key="icon"
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.8 }}
              transition={{ duration: 0.1 }}
              className="inline-flex text-text-tertiary"
            >
              <Search3Line size={19} />
            </motion.span>
          )}
        </AnimatePresence>
      </span>

      <input
        ref={inputRef}
        type="text"
        placeholder={t("common.search")}
        autoFocus
        value={searchQuery}
        onChange={(event) => setSearchQuery(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter") {
            event.preventDefault();
            onSubmit();
          }
        }}
        className="w-full flex-1 bg-transparent border-none outline-none text-text-primary text-[16px] placeholder:text-text-tertiary font-[400] tracking-tight"
        style={{
          lineHeight: "1.2",
        }}
      />

      <AnimatePresence>
        {searchQuery.length > 0 && (
          <motion.button
            key="clear-btn"
            initial={{ opacity: 0, scale: 0.85 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.85 }}
            transition={{ duration: 0.12 }}
            type="button"
            aria-label="Clear search"
            onClick={() => {
              setSearchQuery("");
              inputRef.current?.focus();
            }}
            className="shrink-0 text-text-tertiary hover:text-text-primary transition-colors border-none bg-transparent p-0 flex items-center justify-center cursor-pointer"
          >
            <CloseCircleFill size={18} />
          </motion.button>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
