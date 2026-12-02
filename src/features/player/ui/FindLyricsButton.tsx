import { useState } from "react";
import { Search2Line } from "@mingcute/react";
import { useTranslation } from "@/languages";
import type { Track } from "@/shared/types";
import { usePlayerStore } from "../store/playerStore";
import { FindLyricsDialog } from "./FindLyricsDialog";

export function FindLyricsButton() {
  const { t } = useTranslation();
  const [target, setTarget] = useState<Track | null>(null);
  const [open, setOpen] = useState(false);
  const label = t("player.find_lyrics.title");

  return (
    <div className="flex">
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          e.currentTarget.blur();
          const current = usePlayerStore.getState().currentTrack;
          if (!current) return;
          setTarget(current);
          setOpen(true);
        }}
        aria-label={label}
        title={label}
        className="w-[26px] h-[26px] min-w-[26px] min-h-[26px] max-h-[26px] rounded-control flex items-center justify-center text-white/70 hover:text-white hover:bg-white/10 active:scale-95 transition-all border-none bg-transparent cursor-pointer"
      >
        <Search2Line size={14} />
      </button>
      {target && (
        <FindLyricsDialog
          target={target}
          open={open}
          onClose={() => setOpen(false)}
        />
      )}
    </div>
  );
}
