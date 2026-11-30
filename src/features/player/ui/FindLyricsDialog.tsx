import { useEffect, useState } from "react";
import { DialogHeader, SegmentedControl } from "@/shared/ui";
import Dialog from "@/shared/ui/Dialog";
import { useTranslation } from "@/languages";
import type { Track } from "@/shared/types";
import { BorrowFromSong } from "./BorrowFromSong";
import { LyricsDatabaseSearch } from "./LyricsDatabaseSearch";
import { PasteLyrics } from "./PasteLyrics";

type Tab = "songs" | "databases" | "paste";

const TABS: readonly Tab[] = ["songs", "databases", "paste"];

interface FindLyricsDialogProps {
  target: Track;
  open: boolean;
  onClose: () => void;
}

export function FindLyricsDialog({
  target,
  open,
  onClose,
}: FindLyricsDialogProps) {
  const { t } = useTranslation();
  const [tab, setTab] = useState<Tab>("songs");

  useEffect(() => {
    if (open) setTab("songs");
  }, [open, target.id]);

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => (!next ? onClose() : undefined)}
      maxWidth={460}
      animateHeight
    >
      <div className="flex flex-col gap-[14px] px-[20px] pb-[20px]">
        <DialogHeader
          title={t("player.find_lyrics.title")}
          description={t(`player.find_lyrics.${tab}_hint`)}
        />
        <SegmentedControl
          ariaLabel={t("player.find_lyrics.title")}
          options={TABS.map((value) => ({
            value,
            label: t(`player.find_lyrics.tab_${value}`),
          }))}
          value={tab}
          onChange={setTab}
        />
        {tab === "songs" ? (
          <BorrowFromSong target={target} onDone={onClose} />
        ) : tab === "databases" ? (
          <LyricsDatabaseSearch target={target} onDone={onClose} />
        ) : (
          <PasteLyrics target={target} onDone={onClose} />
        )}
      </div>
    </Dialog>
  );
}
