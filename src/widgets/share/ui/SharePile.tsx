import { useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { useShallow } from "zustand/react/shallow";
import { formatAgo, personName } from "@/features/friends";
import { selectWaitingShares, useSharesStore } from "@/features/share";
import { useTranslation } from "@/languages";
import { cn } from "@/shared/lib";
import type { Share } from "@/shared/contracts";
import { usePlayerStore } from "@/shared/playback/engine/playerEngine";
import { useShareActions } from "../model/useShareActions";
import { ShareCover } from "./ShareCover";

const ROW_HEIGHT = 52;
const FOLDED_ROWS = 3;
const OPEN_ROWS = 6;
const GROW = { duration: 0.24, ease: [0.22, 1, 0.36, 1] } as const;
const FOOTER_BUTTON =
  "h-[34px] min-w-0 basis-0 cursor-pointer overflow-hidden rounded-[12px] border-0 bg-fill px-0 text-[13px] font-[600] whitespace-nowrap text-text-primary tabular-nums transition-[flex-grow,margin,opacity,background-color] duration-[240ms] ease-[cubic-bezier(0.22,1,0.36,1)] hover:bg-fill-strong";

function PileRow({ share }: { share: Share }) {
  const { t, locale } = useTranslation();
  const { open, keep } = useShareActions();
  const locked = usePlayerStore((state) => state.transportLocked);
  const isTrack = share.kind === "track";
  const saves = isTrack && locked;
  const details = [
    personName(share.actor) || t("notifications.someone"),
    t(`share.kind_${share.kind}`).toLocaleLowerCase(locale),
    formatAgo(share.createdAt, locale, t("friends.just_now")),
  ].join(" · ");

  return (
    <div className="flex h-[52px] items-center gap-[16px] pr-[4px] pl-[6px]">
      <ShareCover
        share={share}
        size={38}
        face={18}
        surface="bg-[#ececf0] dark:bg-[#1f1f21]"
      />
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="truncate text-[14px] leading-[18px] font-[600] text-text-primary">
          {share.title}
        </span>
        <span className="truncate text-[12.5px] leading-[17px] font-[500] text-text-secondary">
          {details}
        </span>
      </span>
      <button
        type="button"
        onClick={() => (saves ? keep(share) : open(share))}
        className={cn(
          "h-[32px] shrink-0 cursor-pointer rounded-[9px] border-0 px-[12px] text-[13px] font-[600] transition-[background-color,opacity,scale] duration-150 active:scale-[0.96]",
          isTrack && !saves
            ? "bg-btn-primary-bg text-btn-primary-text hover:opacity-90"
            : "bg-fill text-text-primary hover:bg-fill-strong",
        )}
      >
        {t(saves ? "share.keep" : isTrack ? "share.listen" : "share.open")}
      </button>
    </div>
  );
}

export function SharePile() {
  const { t } = useTranslation();
  const shares = useSharesStore(useShallow(selectWaitingShares));
  const closeAll = useSharesStore((state) => state.closeAll);
  const [all, setAll] = useState(false);
  const shown = all ? shares : shares.slice(0, FOLDED_ROWS);
  const rest = shares.length - shown.length;
  const lastRest = useRef(1);
  if (rest > 0) lastRest.current = rest;
  const visibleRows = Math.min(shown.length, all ? OPEN_ROWS : FOLDED_ROWS);

  return (
    <div className="w-[400px] max-w-[calc(100vw-32px)] p-[6px]">
      <motion.div
        initial={false}
        animate={{ height: visibleRows * ROW_HEIGHT }}
        transition={GROW}
        className={cn(
          "overscroll-contain",
          all ? "overflow-y-auto" : "overflow-hidden",
        )}
      >
        <AnimatePresence initial={false}>
          {shown.map((share, index) => (
            <motion.div
              key={share.id}
              initial={
                index < FOLDED_ROWS
                  ? { opacity: 0, height: 0 }
                  : { opacity: 0, height: ROW_HEIGHT }
              }
              animate={{ opacity: 1, height: ROW_HEIGHT }}
              exit={{ opacity: 0, height: 0 }}
              transition={GROW}
              className="overflow-hidden"
            >
              <PileRow share={share} />
            </motion.div>
          ))}
        </AnimatePresence>
      </motion.div>
      <div className="mt-[4px] flex">
        <button
          type="button"
          disabled={rest === 0}
          onClick={() => setAll(true)}
          className={cn(
            FOOTER_BUTTON,
            rest > 0 ? "mr-[6px] grow" : "mr-0 grow-0 opacity-0",
          )}
        >
          {t("share.more", { count: lastRest.current })}
        </button>
        <button
          type="button"
          onClick={closeAll}
          className={cn(FOOTER_BUTTON, "grow")}
        >
          {t("share.clear")}
        </button>
      </div>
    </div>
  );
}
