import { AnimatePresence, motion } from "framer-motion";
import {
  AddLine,
  ArrowDownLine,
  ArrowUpLine,
  CheckLine,
  CloseLine,
  Delete2Line,
  PlaylistFill,
} from "@mingcute/react";
import { useTranslation } from "@/languages";
import { cn } from "@/shared/lib";
import { PANEL_GLASS_CLASS } from "@/shared/ui";

export interface SelectionActionBarProps {
  visible: boolean;
  selectedCount: number;
  totalCount: number;
  busy?: boolean;
  progressLabel?: string | null;
  canReorder?: boolean;
  canMoveUp?: boolean;
  canMoveDown?: boolean;
  onSelectAll: () => void;
  onClear: () => void;
  onAddToPlaylist?: () => void;
  onAddToQueue?: () => void;
  onMoveTop?: () => void;
  onMoveUp?: () => void;
  onMoveDown?: () => void;
  onMoveBottom?: () => void;
  onRemove?: () => void;
  removeLabel?: string;
}

const BAR_EASE = [0.22, 1, 0.36, 1] as const;

export default function SelectionActionBar({
  visible,
  selectedCount,
  totalCount,
  busy = false,
  progressLabel,
  canReorder = false,
  canMoveUp = false,
  canMoveDown = false,
  onSelectAll,
  onClear,
  onAddToPlaylist,
  onAddToQueue,
  onMoveTop,
  onMoveUp,
  onMoveDown,
  onMoveBottom,
  onRemove,
  removeLabel,
}: SelectionActionBarProps) {
  const { t } = useTranslation();
  const allSelected = totalCount > 0 && selectedCount >= totalCount;

  const btnClass =
    "inline-flex h-[32px] cursor-pointer items-center gap-[6px] rounded-control border-0 bg-fill px-[11px] text-caption font-[500] text-text-primary transition-colors hover:bg-fill-hover active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40";
  const iconBtnClass =
    "inline-flex h-[32px] w-[32px] cursor-pointer items-center justify-center rounded-control border-0 bg-fill text-text-primary transition-colors hover:bg-fill-hover active:scale-[0.96] disabled:cursor-not-allowed disabled:opacity-35";

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          initial={{ opacity: 0, y: 14, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 12, scale: 0.98 }}
          transition={{ duration: 0.18, ease: BAR_EASE }}
          className="pointer-events-none sticky bottom-[12px] z-30 mx-auto mt-[12px] flex w-full max-w-[820px] justify-center px-[12px]"
        >
          <div
            data-no-window-drag
            className={cn(
              "pointer-events-auto flex w-fit max-w-full flex-wrap items-center justify-center gap-x-[14px] gap-y-[8px] rounded-panel border border-border-alpha-14 px-[14px] py-[10px] shadow-[0_14px_40px_rgba(0,0,0,0.38)] backdrop-blur-2xl",
              PANEL_GLASS_CLASS,
            )}
          >
            <div className="flex items-center justify-center gap-[8px]">
              <span className="inline-flex h-[24px] min-w-[24px] items-center justify-center rounded-full bg-text-primary px-[8px] text-[12px] font-[600] text-bg-canvas tabular-nums">
                {selectedCount}
              </span>
              <span className="text-body font-[500] text-text-primary">
                {progressLabel
                  ? progressLabel
                  : t("playlist.selection.selected_count", {
                      count: selectedCount,
                    })}
              </span>
              <button
                type="button"
                disabled={busy || totalCount === 0}
                onClick={allSelected ? onClear : onSelectAll}
                className="cursor-pointer border-0 bg-transparent px-[6px] py-[4px] text-caption font-[500] text-text-secondary transition-colors hover:text-text-primary disabled:opacity-40"
              >
                {allSelected
                  ? t("playlist.selection.deselect_all")
                  : t("playlist.selection.select_all")}
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-[6px]">
              {canReorder && (
                <div className="flex items-center justify-center gap-[4px]">
                  {onMoveTop && (
                    <button
                      type="button"
                      disabled={busy || !canMoveUp || selectedCount === 0}
                      onClick={onMoveTop}
                      title={t("playlist.selection.move_top")}
                      aria-label={t("playlist.selection.move_top")}
                      className={btnClass}
                    >
                      <ArrowUpLine size={14} />
                      <span className="hidden sm:inline">
                        {t("playlist.selection.top")}
                      </span>
                    </button>
                  )}
                  {onMoveUp && (
                    <button
                      type="button"
                      disabled={busy || !canMoveUp || selectedCount === 0}
                      onClick={onMoveUp}
                      title={t("playlist.selection.move_up")}
                      aria-label={t("playlist.selection.move_up")}
                      className={iconBtnClass}
                    >
                      <ArrowUpLine size={15} />
                    </button>
                  )}
                  {onMoveDown && (
                    <button
                      type="button"
                      disabled={busy || !canMoveDown || selectedCount === 0}
                      onClick={onMoveDown}
                      title={t("playlist.selection.move_down")}
                      aria-label={t("playlist.selection.move_down")}
                      className={iconBtnClass}
                    >
                      <ArrowDownLine size={15} />
                    </button>
                  )}
                  {onMoveBottom && (
                    <button
                      type="button"
                      disabled={busy || !canMoveDown || selectedCount === 0}
                      onClick={onMoveBottom}
                      title={t("playlist.selection.move_bottom")}
                      aria-label={t("playlist.selection.move_bottom")}
                      className={btnClass}
                    >
                      <ArrowDownLine size={14} />
                      <span className="hidden sm:inline">
                        {t("playlist.selection.bottom")}
                      </span>
                    </button>
                  )}
                </div>
              )}

              {onAddToQueue && (
                <button
                  type="button"
                  disabled={busy || selectedCount === 0}
                  onClick={onAddToQueue}
                  className={btnClass}
                >
                  <AddLine size={15} />
                  <span>{t("common.add_to_queue")}</span>
                </button>
              )}

              {onAddToPlaylist && (
                <button
                  type="button"
                  disabled={busy || selectedCount === 0}
                  onClick={onAddToPlaylist}
                  className={btnClass}
                >
                  <PlaylistFill size={14} />
                  <span>{t("common.add_to_playlist")}</span>
                </button>
              )}

              {onRemove && (
                <button
                  type="button"
                  disabled={busy || selectedCount === 0}
                  onClick={onRemove}
                  className="inline-flex h-[32px] cursor-pointer items-center gap-[6px] rounded-control border-0 bg-red-500/15 px-[11px] text-caption font-[500] text-red-400 transition-colors hover:bg-red-500/25 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <Delete2Line size={14} />
                  <span>{removeLabel ?? t("common.remove")}</span>
                </button>
              )}

              <button
                type="button"
                disabled={busy}
                onClick={onClear}
                title={t("common.done")}
                aria-label={t("common.done")}
                className={iconBtnClass}
              >
                {selectedCount === 0 ? (
                  <CloseLine size={16} />
                ) : (
                  <CheckLine size={16} />
                )}
              </button>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
