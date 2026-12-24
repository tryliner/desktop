import { AnimatePresence, motion } from "framer-motion";
import { UsersGroupRounded } from "@solar-icons/react";
import { useTranslation } from "@/languages";
import { usePlayerStore } from "@/shared/playback/store/playerStore";

const EASE = [0.22, 1, 0.36, 1] as const;

export function RoomMark({ onOpen }: { onOpen?: () => void }) {
  const { t } = useTranslation();
  const room = usePlayerStore((state) => state.room);
  const text =
    room &&
    [
      room.muted ? t("player.room.muted") : null,
      room.host
        ? t("player.room.you_host")
        : t("player.room.title", { name: room.name }),
      room.muted
        ? null
        : room.others > 0 && room.host
          ? t("player.room.listening", { count: room.others })
          : room.control && !room.host
            ? t("player.room.you_control")
            : null,
    ]
      .filter(Boolean)
      .join(" · ");
  return (
    <AnimatePresence initial={false}>
      {text ? (
        <motion.button
          key="room"
          type="button"
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: 16 }}
          exit={{ opacity: 0, height: 0 }}
          transition={{ duration: 0.28, ease: EASE }}
          onPointerDown={(event) => event.stopPropagation()}
          onClick={onOpen}
          className="pointer-events-auto flex min-w-0 max-w-full cursor-pointer items-end gap-[4px] justify-self-start overflow-hidden border-0 bg-transparent p-0 text-[11px] font-[500] leading-[13px] tabular-nums text-accent-brand-text prevent-seek"
        >
          <UsersGroupRounded size={12} weight="Bold" className="shrink-0" />
          <span className="truncate">{text}</span>
        </motion.button>
      ) : null}
    </AnimatePresence>
  );
}
