import { useWrappedReport } from "@/features/wrapped/hooks/useWrappedReport";
import { useWrappedStore } from "@/features/wrapped/store/wrappedStore";
import { useTranslation } from "@/languages";
import { mediaUrl } from "@/shared/api";
import { usePlayerStore } from "@/shared/playback/store/playerStore";

export default function WrappedEntry({
  renderCover,
}: {
  renderCover: (coverUrl: string | undefined, year: number) => React.ReactNode;
}) {
  const { t } = useTranslation();
  const report = useWrappedReport();
  const show = useWrappedStore((state) => state.show);
  const inRoom = usePlayerStore((state) => Boolean(state.room));
  const cover = report?.tracks[0]?.track.cover?.url;

  if (!report || inRoom) return null;

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={() => show(report)}
      onKeyDown={(event) => {
        if (event.key !== "Enter" && event.key !== " ") return;
        event.preventDefault();
        show(report);
      }}
      className="group w-[175px] shrink-0 cursor-pointer select-none"
    >
      {renderCover(cover && mediaUrl(cover), report.year)}
      <div className="mt-[8px] flex flex-col">
        <span className="truncate text-label font-[500] text-text-primary">
          Liner Wrapped
        </span>
        <span className="truncate text-body text-text-tertiary">
          {t("home.wrapped", { year: report.year })}
        </span>
      </div>
    </div>
  );
}
