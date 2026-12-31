import { motion } from "framer-motion";
import { CopyLine, Search2Line } from "@mingcute/react";
import { useTranslation } from "@/languages";
import { cn } from "@/shared/lib";
import type { ImportReviewFilter } from "../../lib/importMissingTracks";

interface ImportReviewFilterBarProps {
  filter: ImportReviewFilter;
  onFilterChange: (next: ImportReviewFilter) => void;
  totalCount: number;
  needsReviewCount: number;
  missingCount: number;
  onCopyMissing: () => void;
}

export function ImportReviewFilterBar({
  filter,
  onFilterChange,
  totalCount,
  needsReviewCount,
  missingCount,
  onCopyMissing,
}: ImportReviewFilterBarProps) {
  const { t } = useTranslation();

  if (missingCount === 0) return null;

  const showFilterPills = needsReviewCount > 0;
  const options: { value: ImportReviewFilter; label: string }[] = [
    { value: "all", label: t("import.filter_all", { count: totalCount }) },
    {
      value: "needs_review",
      label: t("import.filter_needs_review", { count: needsReviewCount }),
    },
    {
      value: "missing",
      label: t("import.filter_not_found", { count: missingCount }),
    },
  ];

  return (
    <div className="flex flex-wrap items-center justify-between gap-[8px]">
      {showFilterPills ? (
        <div
          role="tablist"
          className="inline-flex h-[30px] items-center rounded-item bg-fill p-[3px]"
        >
          {options.map((option) => {
            const active = filter === option.value;
            return (
              <button
                key={option.value}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => onFilterChange(option.value)}
                className={cn(
                  "relative inline-flex h-full cursor-pointer items-center whitespace-nowrap rounded-control border-0 bg-transparent px-[10px] text-caption font-[500] tabular-nums transition-colors",
                  active
                    ? "text-text-primary"
                    : "text-text-tertiary hover:text-text-primary",
                )}
              >
                {active ? (
                  <motion.span
                    layoutId="import-review-filter"
                    transition={{ type: "spring", stiffness: 500, damping: 38 }}
                    className="absolute inset-0 rounded-control bg-fill-hover"
                  />
                ) : null}
                <span className="relative">{option.label}</span>
              </button>
            );
          })}
        </div>
      ) : (
        <span className="inline-flex h-[30px] items-center rounded-item bg-fill px-[10px] text-caption font-[500] tabular-nums text-text-secondary">
          {t("import.filter_not_found", { count: missingCount })}
        </span>
      )}

      <button
        type="button"
        onClick={onCopyMissing}
        className="inline-flex h-[30px] shrink-0 cursor-pointer items-center gap-[5px] whitespace-nowrap rounded-item border-0 bg-fill px-[10px] text-caption font-[500] text-text-secondary transition-colors hover:bg-fill-hover hover:text-text-primary"
      >
        <CopyLine size={13} />
        <span>{t("import.copy_missing")}</span>
      </button>
    </div>
  );
}

interface MissingTrackRowFooterProps {
  canCopy: boolean;
  canSearch: boolean;
  onCopy: () => void;
  onSearch: () => void;
}

export function MissingTrackRowFooter({
  canCopy,
  canSearch,
  onCopy,
  onSearch,
}: MissingTrackRowFooterProps) {
  const { t } = useTranslation();

  return (
    <div className="flex flex-wrap items-center justify-between gap-[8px] rounded-control bg-fill-subtle p-[8px] text-caption text-text-tertiary">
      <span className="min-w-0 flex-1 truncate">
        {t("import.no_candidate_found")}
      </span>

      <div className="flex shrink-0 items-center gap-[6px]">
        {canCopy ? (
          <button
            type="button"
            onClick={onCopy}
            className="inline-flex h-[26px] cursor-pointer items-center gap-[4px] whitespace-nowrap rounded-control border-0 bg-fill px-[8px] text-[11px] font-[500] text-text-secondary transition-colors hover:bg-fill-hover hover:text-text-primary"
          >
            <CopyLine size={12} />
            <span>{t("import.copy_track_name")}</span>
          </button>
        ) : null}

        {canSearch ? (
          <button
            type="button"
            onClick={onSearch}
            className="inline-flex h-[26px] cursor-pointer items-center gap-[4px] whitespace-nowrap rounded-control border-0 bg-fill px-[8px] text-[11px] font-[500] text-text-secondary transition-colors hover:bg-fill-hover hover:text-text-primary"
          >
            <Search2Line size={12} />
            <span>{t("import.search_in_liner")}</span>
          </button>
        ) : null}
      </div>
    </div>
  );
}
