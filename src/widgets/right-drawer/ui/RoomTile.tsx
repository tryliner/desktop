import { useEffect, useState, type ReactNode } from "react";
import { AnimatePresence, motion } from "framer-motion";
import LinkIcon from "~icons/ph/link-bold";
import CheckIcon from "~icons/ph/check-bold";
import { useTranslation } from "@/languages";
import { cn } from "@/shared/lib";
import { showToast } from "@/shared/ui";
import { ROOM_POP_MOTION } from "../lib/roomMotion";

const COPIED_MS = 1800;

interface RoomTileProps {
  icon: ReactNode;
  label: string;
  tall?: boolean;
  on?: boolean;
  face?: string;
  onClick: () => void;
}

export function RoomTile({
  icon,
  label,
  tall = false,
  on,
  face = "tile",
  onClick,
}: RoomTileProps) {
  return (
    <motion.button
      type="button"
      whileTap={{ scale: 0.96 }}
      onClick={onClick}
      aria-pressed={on}
      className={cn(
        "flex min-w-0 flex-1 basis-0 cursor-pointer border-0 text-left font-[600] transition-colors duration-200 ease-out",
        tall
          ? "h-[72px] flex-col items-start justify-between rounded-[16px] p-[12px] text-label"
          : "h-[40px] items-center gap-[8px] rounded-[12px] px-[12px] text-body",
        on
          ? "bg-text-primary text-bg-primary"
          : "bg-fill text-text-primary hover:bg-fill-hover",
      )}
    >
      <span className="grid h-[18px] w-[18px] shrink-0 place-items-center">
        {icon}
      </span>
      <span className="grid w-full min-w-0 grid-cols-[minmax(0,1fr)]">
        <AnimatePresence initial={false}>
          <motion.span
            key={face}
            {...ROOM_POP_MOTION}
            className="col-start-1 row-start-1 origin-left truncate"
          >
            {label}
          </motion.span>
        </AnimatePresence>
      </span>
    </motion.button>
  );
}

export function RoomLinkTile({
  tall,
  onCopy,
}: {
  tall?: boolean;
  onCopy: () => Promise<void>;
}) {
  const { t } = useTranslation();
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), COPIED_MS);
    return () => clearTimeout(timer);
  }, [copied]);
  const Icon = copied ? CheckIcon : LinkIcon;
  return (
    <RoomTile
      tall={tall}
      face={copied ? "copied" : "link"}
      icon={
        <motion.span
          key={copied ? "copied" : "link"}
          {...ROOM_POP_MOTION}
          className="inline-flex"
        >
          <Icon width={17} height={17} />
        </motion.span>
      }
      label={t(copied ? "player.room.link_copied" : "player.room.link")}
      onClick={() =>
        void onCopy().then(
          () => setCopied(true),
          () => showToast(t("friends.action_failed"), "error"),
        )
      }
    />
  );
}
