import { useState } from "react";
import type { Lyric } from "@braccato/parsers";
import { Copy2Line, CopyLine, Flag1Line } from "@mingcute/react";
import { usePlayerStore } from "@/features/player/store/playerStore";
import { useTranslation } from "@/languages";
import DropdownMenu from "@/shared/ui/DropdownMenu";
import { showToast } from "@/shared/ui/Toast";
import { lyricsText } from "../engine/lyricsText";
import { ReportLyricsDialog, type ReportedTrack } from "./ReportLyricsDialog";

interface LyricsReportMenuProps {
  position: { x: number; y: number } | null;
  line: string;
  lyrics: Lyric[];
  onClose: () => void;
}

export function LyricsReportMenu({
  position,
  line,
  lyrics,
  onClose,
}: LyricsReportMenuProps) {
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

  const copy = (text: string, message: string) => {
    void navigator.clipboard.writeText(text).then(() => {
      showToast(message, "checkmark");
    });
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
            id: "copy-line",
            label: t("player.copy_lyrics.line"),
            icon: <CopyLine size={16} />,
            disabled: !line,
            onClick: () => copy(line, t("player.copy_lyrics.line_copied")),
          },
          {
            id: "copy-lyrics",
            label: t("player.copy_lyrics.all"),
            icon: <Copy2Line size={16} />,
            onClick: () =>
              copy(lyricsText(lyrics), t("player.copy_lyrics.all_copied")),
          },
          {
            id: "report-lyrics",
            label: t("player.report_lyrics.title"),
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
