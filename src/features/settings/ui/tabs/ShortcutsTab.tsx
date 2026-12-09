import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useTranslation } from "@/languages";
import { ShortcutRow } from "./shortcuts/ShortcutRow";
import { ShortcutsToolbar } from "./shortcuts/ShortcutsToolbar";
import { VolumeHotkeysSection } from "./shortcuts/VolumeHotkeysSection";
import type { ScopeFilter } from "./shortcuts/shortcutTypes";
import { useRecordingRow } from "./shortcuts/useRecordingRow";
import { useShortcutFeedback } from "./shortcuts/useShortcutFeedback";
import { useShortcutLabels } from "./shortcuts/useShortcutLabels";
import { useShortcutRows } from "./shortcuts/useShortcutRows";
import { useElementSize } from "@/shared/hooks/useElementSize";

const LIST_RESIZE_TRANSITION = "height 260ms cubic-bezier(0.32, 0.72, 0, 1)";

export function ShortcutsTab({
  searchQuery: externalQuery,
}: {
  searchQuery?: string;
}) {
  const { t } = useTranslation();
  const [activeScope, setActiveScope] = useState<ScopeFilter>("mainApp");
  const [localSearchQuery, setLocalSearchQuery] = useState("");
  const [recordingId, setRecordingId] = useRecordingRow();
  const listSize = useElementSize<HTMLDivElement>();
  const listHeight = listSize.size?.height;
  const [listResizing, setListResizing] = useState(false);
  const previousListHeight = useRef(listHeight);

  useEffect(() => {
    const previous = previousListHeight.current;
    previousListHeight.current = listHeight;
    if (
      previous !== undefined &&
      listHeight !== undefined &&
      previous !== listHeight
    ) {
      setListResizing(true);
    }
  }, [listHeight]);

  const handleConfirmResetAll = useShortcutFeedback();
  const labels = useShortcutLabels();
  const { scopeTagLabels } = labels;
  const allItems = useShortcutRows(labels);

  const effectiveQuery = (localSearchQuery || externalQuery || "").trim();
  const isSearching = Boolean(effectiveQuery);

  const filteredItems = useMemo(() => {
    if (isSearching) {
      const q = effectiveQuery.toLowerCase();
      return allItems.filter(
        (item) =>
          item.title.toLowerCase().includes(q) ||
          item.desc.toLowerCase().includes(q) ||
          scopeTagLabels[item.scope].toLowerCase().includes(q) ||
          item.value.toLowerCase().includes(q),
      );
    }
    return allItems.filter((item) => item.scope === activeScope);
  }, [allItems, isSearching, effectiveQuery, activeScope, scopeTagLabels]);

  const tabs = useMemo(
    () => [
      {
        value: "mainApp" as ScopeFilter,
        label: t("settings.shortcuts.tab_main_app") || "Main App",
        count: allItems.filter((i) => i.scope === "mainApp").length,
      },
      {
        value: "miniplayer" as ScopeFilter,
        label: t("settings.shortcuts.tab_overlay") || "Overlay",
        count: allItems.filter((i) => i.scope === "miniplayer").length,
      },
      {
        value: "global" as ScopeFilter,
        label: t("settings.shortcuts.tab_global") || "Global",
        count: allItems.filter((i) => i.scope === "global").length,
      },
    ],
    [t, allItems],
  );

  const handleScopeChange = useCallback((scope: ScopeFilter) => {
    setLocalSearchQuery("");
    setActiveScope(scope);
  }, []);

  return (
    <div className="flex flex-col">
      <ShortcutsToolbar
        tabs={tabs}
        activeScope={activeScope}
        isSearching={isSearching}
        query={localSearchQuery}
        onQueryChange={setLocalSearchQuery}
        onScopeChange={handleScopeChange}
        onResetAll={handleConfirmResetAll}
      />

      <div
        onTransitionEnd={(e) => {
          if (e.target === e.currentTarget && e.propertyName === "height") {
            setListResizing(false);
          }
        }}
        style={{
          height: listHeight,
          transition: LIST_RESIZE_TRANSITION,
          overflow: listResizing ? "hidden" : "visible",
        }}
      >
        <div ref={listSize.attach} className="relative">
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.div
              key={isSearching ? `search:${effectiveQuery}` : activeScope}
              initial={{ opacity: 0, y: 7 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.12, ease: "easeOut" }}
              className="flex flex-wrap gap-[8px] pt-[10px]"
            >
              {filteredItems.length === 0 ? (
                <div className="w-full py-8 text-center text-text-tertiary text-body">
                  {t("search.no_results") || "No matching shortcuts found"}
                </div>
              ) : (
                filteredItems.map((item) => (
                  <ShortcutRow
                    key={item.id}
                    item={item}
                    scopeLabel={scopeTagLabels[item.scope]}
                    isRecording={recordingId === item.id}
                    onToggleRecording={() =>
                      setRecordingId((prev) =>
                        prev === item.id ? null : item.id,
                      )
                    }
                    onStopRecording={() => setRecordingId(null)}
                    onRecordingChange={(rec) =>
                      setRecordingId(rec ? item.id : null)
                    }
                  />
                ))
              )}
            </motion.div>
          </AnimatePresence>
        </div>
      </div>

      {isSearching ? null : <VolumeHotkeysSection />}
    </div>
  );
}

export default ShortcutsTab;
