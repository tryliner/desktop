import { useState } from "react";
import { Flag1Line } from "@mingcute/react";
import { usePlayerStore } from "@/features/player/store/playerStore";
import { useTranslation } from "@/languages";
import DropdownMenu from "@/shared/ui/DropdownMenu";
import { ReportLyricsDialog, type ReportedTrack } from "./ReportLyricsDialog";

interface LyricsReportMenuProps {
  position: { x: number; y: number } | null;
  onClose: () => void;
}

export function LyricsReportMenu({ position, onClose }: LyricsReportMenuProps) {
  const { t } = useTranslation();
  const [track, setTrack] = useState<ReportedTrack | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);

  const openDialog = () => {
    const current = usePlayerStore.getState().currentTrack;
    if (!current) return;
    setTrack({
      id: current.id,
      title: current.title,
      artist: current.artists,
      durationMs: current.durationMs,
    });
    setDialogOpen(true);
  };

  return (
    <>
      <DropdownMenu
        trigger={null}
        open={position !== null}
        onOpenChange={(open) => {
          if (!open) onClose();
        }}
        position={position}
        items={[
          {
            id: "report-lyrics",
            label: t("player.report_lyrics.menu"),
            icon: <Flag1Line size={16} />,
            onClick: openDialog,
          },
        ]}
      />
      <ReportLyricsDialog
        track={track}
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
      />
    </>
  );
}
