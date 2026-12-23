import { useTranslation } from "@/languages";
import { usePlayerStore } from "../../store/playerStore";
import { useSectionLoopStore } from "../../store/sectionLoopStore";
import { formatPlaybackTime } from "../TimelineSlider";

export function SectionLoopRow() {
  const { t } = useTranslation();
  const section = useSectionLoopStore((state) => state.section);
  const hasTrack = usePlayerStore((state) => state.currentTrack !== null);

  let hint = t("player.section_loop_hint");
  let action = t("player.section_loop_set_start");
  if (section) {
    const start = formatPlaybackTime(section.startMs);
    if (section.endMs === null) {
      hint = t("player.section_loop_started", { time: start });
      action = t("player.section_loop_set_end");
    } else {
      hint = `${start} – ${formatPlaybackTime(section.endMs)}`;
      action = t("player.section_loop_clear");
    }
  }

  return (
    <div
      className={`flex items-center justify-between gap-[12px] ${hasTrack ? "" : "opacity-50"}`}
    >
      <div className="flex min-w-0 flex-col gap-[2px]">
        <span className="text-body font-[500] text-text-primary">
          {t("player.section_loop")}
        </span>
        <span className="text-[11px] leading-[1.35] tabular-nums text-text-tertiary">
          {hint}
        </span>
      </div>
      <button
        type="button"
        disabled={!hasTrack}
        onClick={() =>
          useSectionLoopStore
            .getState()
            .markNext(usePlayerStore.getState().positionMs)
        }
        className="flex h-[28px] shrink-0 cursor-pointer items-center justify-center rounded-[6px] border-0 bg-fill-hover px-[10px] text-body font-[600] text-text-primary transition-colors hover:bg-black/[0.1] disabled:cursor-default dark:hover:bg-white/[0.16]"
      >
        {action}
      </button>
    </div>
  );
}
