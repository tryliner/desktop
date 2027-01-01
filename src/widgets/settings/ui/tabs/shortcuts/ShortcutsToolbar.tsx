import { useMemo, useState } from "react";
import { motion } from "framer-motion";
import { Search2Line, CloseLine } from "@mingcute/react";
import { UndoLeftRound } from "@solar-icons/react";
import { useTranslation } from "@/languages";
import { ConfirmPill } from "@/shared/ui";
import { useElementSize } from "@/shared/hooks/useElementSize";
import type { ScopeFilter } from "./shortcutTypes";

const TOOLBAR_GAP_PX = 12;
const TOOLS_GAP_PX = 8;
const SEARCH_MIN_WIDTH_PX = 170;

interface ScopeTab {
  value: ScopeFilter;
  label: string;
  count: number;
}

interface ShortcutsToolbarProps {
  tabs: ScopeTab[];
  activeScope: ScopeFilter;
  isSearching: boolean;
  query: string;
  onQueryChange: (query: string) => void;
  onScopeChange: (scope: ScopeFilter) => void;
  onResetAll: () => void;
}

export function ShortcutsToolbar({
  tabs,
  activeScope,
  isSearching,
  query,
  onQueryChange,
  onScopeChange,
  onResetAll,
}: ShortcutsToolbarProps) {
  const { t, locale } = useTranslation();
  const isRu = locale === "ru";
  const [resetSpins, setResetSpins] = useState(0);
  const resetRestLabel =
    t("settings.shortcuts.reset_all_button") || "Reset defaults";
  const resetActionLabel =
    t("settings.shortcuts.reset_all") || "Reset all shortcuts";

  const toolbarSize = useElementSize<HTMLDivElement>();
  const scopeTabsSize = useElementSize<HTMLDivElement>();
  const resetLabelSize = useElementSize<HTMLSpanElement>();
  const compactToolbar = useMemo(() => {
    if (!toolbarSize.size || !scopeTabsSize.size || !resetLabelSize.size) {
      return false;
    }
    const fullRowWidth =
      scopeTabsSize.size.width +
      TOOLBAR_GAP_PX +
      SEARCH_MIN_WIDTH_PX +
      TOOLS_GAP_PX +
      resetLabelSize.size.width;
    return fullRowWidth > toolbarSize.size.width;
  }, [toolbarSize.size, scopeTabsSize.size, resetLabelSize.size]);

  return (
    <div
      ref={toolbarSize.attach}
      className="relative flex flex-nowrap items-center justify-between gap-x-3 mt-[8px] mb-[6px] w-full min-w-0"
    >
      <span
        ref={resetLabelSize.attach}
        aria-hidden
        className="invisible pointer-events-none absolute left-0 top-0 grid px-[12px] text-body font-[500] whitespace-nowrap"
      >
        <span className="col-start-1 row-start-1">{resetRestLabel}</span>
        <span className="col-start-1 row-start-1">{resetActionLabel}</span>
      </span>
      <div
        ref={scopeTabsSize.attach}
        className="inline-flex h-[34px] items-center rounded-item bg-fill p-[3px] select-none shrink-0"
        role="tablist"
        aria-label="Shortcut filter scopes"
      >
        {tabs.map((tab) => {
          const isActive = !isSearching && tab.value === activeScope;
          return (
            <button
              key={tab.value}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => onScopeChange(tab.value)}
              className={`group relative inline-flex h-full items-center justify-center rounded-control ${
                isRu ? "px-[11px]" : "px-[12px]"
              } text-body leading-none transition-colors duration-150 border-0 bg-transparent cursor-pointer select-none ${
                isActive
                  ? "text-text-primary"
                  : "text-text-secondary hover:text-text-primary"
              }`}
              style={{
                fontWeight: 500,
              }}
            >
              {isActive && (
                <motion.div
                  layoutId="shortcutsScopeTab"
                  className="absolute inset-0 rounded-control bg-fill-hover"
                  transition={{
                    type: "spring",
                    stiffness: 500,
                    damping: 35,
                    mass: 0.7,
                  }}
                />
              )}
              <span className="relative z-10 leading-none flex items-center gap-1.5">
                <span className="leading-none">{tab.label}</span>
                <span
                  className={`text-caption font-normal tabular-nums leading-none transition-colors ${
                    isActive
                      ? "text-text-secondary"
                      : "text-text-tertiary group-hover:text-text-secondary"
                  }`}
                >
                  {tab.count}
                </span>
              </span>
            </button>
          );
        })}
      </div>

      <div className="relative ml-auto flex min-w-0 flex-1 items-center justify-end gap-2">
        <div
          className={`h-[34px] min-w-0 flex-1 overflow-hidden px-3 rounded-[10px] bg-fill flex items-center gap-2 transition-colors border-none outline-none ring-0 ${
            compactToolbar ? "max-w-[260px]" : "max-w-[220px]"
          }`}
        >
          <Search2Line size={15} className="text-text-tertiary shrink-0" />
          <input
            type="text"
            value={query}
            onChange={(e) => onQueryChange(e.target.value)}
            placeholder={
              t("settings.shortcuts.search_placeholder") ||
              "Search shortcuts..."
            }
            className="w-full bg-transparent border-none outline-none text-body text-text-primary placeholder:text-text-tertiary p-0 min-w-0 truncate"
          />
          {query && (
            <button
              type="button"
              onClick={() => onQueryChange("")}
              aria-label="Clear search"
              className="text-text-tertiary hover:text-text-primary transition-colors border-0 bg-transparent p-0 cursor-pointer flex items-center justify-center shrink-0"
            >
              <CloseLine size={14} />
            </button>
          )}
        </div>

        {compactToolbar ? (
          <button
            type="button"
            onClick={() => {
              setResetSpins((spins) => spins + 1);
              onResetAll();
            }}
            aria-label={resetActionLabel}
            title={resetActionLabel}
            className="grid size-[34px] shrink-0 cursor-pointer place-items-center rounded-full border-0 bg-fill p-0 text-text-secondary transition-colors duration-150 hover:bg-fill-hover hover:text-text-primary active:scale-95"
          >
            <motion.span
              className="grid place-items-center"
              initial={false}
              animate={{ rotate: resetSpins * -360 }}
              transition={{ duration: 0.45, ease: [0.32, 0.72, 0, 1] }}
            >
              <UndoLeftRound size={17} weight="Linear" />
            </motion.span>
          </button>
        ) : (
          <ConfirmPill
            className="h-[34px]"
            label={resetRestLabel}
            actionLabel={resetActionLabel}
            confirmLabel={t("common.confirm") || "Confirm"}
            onConfirm={onResetAll}
          />
        )}
      </div>
    </div>
  );
}
