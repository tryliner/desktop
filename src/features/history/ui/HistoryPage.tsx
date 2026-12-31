import { useMemo } from "react";
import { TimeLine } from "@mingcute/react";
import { useTranslation } from "@/languages";
import {
  Button,
  HERO_TITLE_CLASS,
  ListPanel,
  overlayScrollbar,
} from "@/shared/ui";
import { useListeningHistory } from "../hooks/useListeningHistory";
import {
  formatHistoryGroupLabel,
  groupHistoryByDate,
} from "../lib/groupHistoryByDate";
import { HistoryRow, HistorySkeleton } from "./HistoryRow";

export default function HistoryPage() {
  const { t, locale } = useTranslation();
  const {
    entries,
    isLoading,
    isLoadingMore,
    hasMore,
    error,
    loadMore,
    refresh,
  } = useListeningHistory();

  const groups = useMemo(() => groupHistoryByDate(entries), [entries]);
  const allTracks = useMemo(
    () => entries.map((entry) => entry.track),
    [entries],
  );
  const indexById = useMemo(
    () => new Map(entries.map((entry, index) => [entry.id, index])),
    [entries],
  );
  const dateLabels = useMemo(
    () => ({
      today: t("history.today"),
      yesterday: t("history.yesterday"),
    }),
    [t],
  );
  const contextLabel = t("history.title");

  return (
    <div className="relative h-full w-full overflow-hidden bg-transparent">
      <div
        data-no-window-drag
        {...overlayScrollbar(entries.length)}
        className="relative z-10 box-border flex h-full w-full min-h-0 flex-col overflow-x-hidden overflow-y-auto overscroll-contain pt-(--page-inset-top) pb-(--page-inset-bottom)"
      >
        <header className="shrink-0 px-[24px] pt-[16px] pb-[8px]">
          <h1 className={HERO_TITLE_CLASS}>{t("history.title")}</h1>
          <p className="m-0 mt-[4px] text-body text-text-secondary">
            {t("history.subtitle")}
          </p>
        </header>

        {isLoading && entries.length === 0 ? (
          <HistorySkeleton />
        ) : error && entries.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-[6px] px-[24px] text-center">
            <span className="text-title font-[600] text-text-primary">
              {t("history.load_failed")}
            </span>
            <span className="text-body text-text-secondary">
              {t("playlist.load_failed_desc")}
            </span>
            <Button
              variant="secondary"
              onClick={refresh}
              className="mt-[10px] !h-[36px] !rounded-[10px] !border-0 px-[16px]"
            >
              {t("offline.try_again")}
            </Button>
          </div>
        ) : groups.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-[14px] px-[24px] text-center">
            <TimeLine size={40} className="text-border-alpha-33" />
            <div className="flex flex-col gap-[4px]">
              <p className="m-0 text-title font-[500] text-text-primary">
                {t("history.empty_title")}
              </p>
              <p className="m-0 max-w-[360px] text-body text-text-tertiary">
                {t("history.empty_subtitle")}
              </p>
            </div>
          </div>
        ) : (
          <div className="pb-[24px]">
            {groups.map((group) => (
              <section key={group.key}>
                <h2 className="m-0 px-[24px] pt-[16px] pb-[8px] text-[15px] font-[500] text-text-secondary">
                  {formatHistoryGroupLabel(group, dateLabels, locale)}
                </h2>
                <ListPanel className="mt-0 mb-[4px]">
                  {group.entries.map((entry) => (
                    <HistoryRow
                      key={entry.id}
                      entry={entry}
                      entryIndex={indexById.get(entry.id) ?? 0}
                      allTracks={allTracks}
                      contextLabel={contextLabel}
                      locale={locale}
                    />
                  ))}
                </ListPanel>
              </section>
            ))}

            {hasMore && (
              <div className="flex justify-center px-[24px] pt-[16px]">
                <Button
                  variant="secondary"
                  onClick={() => void loadMore()}
                  disabled={isLoadingMore}
                  className="!h-[36px] !rounded-[10px] !border-0 px-[18px]"
                >
                  {isLoadingMore ? t("common.loading") : t("history.load_more")}
                </Button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
