import { useCallback, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { LuListPlus } from "react-icons/lu";
import { CheckLine } from "@mingcute/react";
import { useToast } from "@/shared/ui";
import Button from "@/shared/ui/Button";
import { playerEngine } from "@/shared/playback/engine/playerEngine";
import { useTranslation } from "@/languages";
import type { Track } from "@/shared/types";

interface AddToQueueButtonProps {
  tracks: Track[];
  title: string;
  disabled: boolean;
  className: string;
}

export function AddToQueueButton({
  tracks,
  title,
  disabled,
  className,
}: AddToQueueButtonProps) {
  const { t } = useTranslation();
  const { toast } = useToast();
  const [addedToQueue, setAddedToQueue] = useState(false);

  const handleAddToQueue = useCallback(() => {
    if (!tracks.length) return;
    for (const track of tracks) {
      playerEngine.addToQueue(track);
    }
    toast(t("playlist.added_to_queue"), "info", {
      description: title || t("playlist.untitled_playlist"),
    });
    setAddedToQueue(true);
    setTimeout(() => {
      setAddedToQueue(false);
    }, 1200);
  }, [tracks, title, toast, t]);

  return (
    <Button
      variant="secondary"
      onClick={handleAddToQueue}
      disabled={disabled}
      title={t("common.add_to_queue")}
      className={className}
    >
      <AnimatePresence mode="wait">
        {addedToQueue ? (
          <motion.span
            key="check"
            initial={{ opacity: 0, scale: 0.5 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.5 }}
            transition={{ duration: 0.08 }}
            className="flex items-center justify-center text-accent-brand-text shrink-0"
          >
            <CheckLine size={16} />
          </motion.span>
        ) : (
          <motion.span
            key="add"
            initial={{ opacity: 0, scale: 0.5 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.5 }}
            transition={{ duration: 0.08 }}
            className="flex items-center justify-center shrink-0"
          >
            <LuListPlus size={18} />
          </motion.span>
        )}
      </AnimatePresence>
      <span className="truncate @max-[940px]:sr-only">
        {t("common.add_to_queue")}
      </span>
    </Button>
  );
}
