import { useCallback, useEffect } from "react";
import { useToast } from "@/shared/ui";
import { useTranslation } from "@/languages";
import {
  useShortcutsStore,
  subscribeToGlobalShortcutStatus,
} from "@/shared/shortcuts/shortcutsStore";
import { formatAcceleratorForDisplay } from "@/shared/shortcuts/shortcutMatching";

export function useShortcutFeedback() {
  const { t, locale } = useTranslation();
  const { toast } = useToast();
  const isRu = locale === "ru";
  const resetAll = useShortcutsStore((state) => state.resetAll);
  const restoreAll = useShortcutsStore((state) => state.restoreAll);
  const rejectedGlobal = useShortcutsStore((state) => state.rejectedGlobal);
  const clearRejectedGlobal = useShortcutsStore(
    (state) => state.clearRejectedGlobal,
  );

  useEffect(() => subscribeToGlobalShortcutStatus(), []);

  useEffect(() => {
    if (!rejectedGlobal) return;
    const keys = formatAcceleratorForDisplay(rejectedGlobal.shortcut);
    const message =
      rejectedGlobal.reason === "taken"
        ? t("settings.shortcuts.taken_not_saved", { shortcut: keys }) ||
          `${keys} is taken by the system or another app. Pick another one.`
        : t("settings.shortcuts.invalid_not_saved", { shortcut: keys }) ||
          `${keys} can't be used as a global shortcut. Pick another one.`;
    toast(message, "error");
    clearRejectedGlobal();
  }, [rejectedGlobal, clearRejectedGlobal, t, toast]);

  const handleConfirmResetAll = useCallback(() => {
    const { global, mainApp, miniplayer } = useShortcutsStore.getState();
    const previous = { global, mainApp, miniplayer };
    resetAll();
    toast(
      isRu ? "Все горячие клавиши сброшены" : "All shortcuts have been reset",
      "info",
      {
        action: {
          label: t("common.undo") || "Undo",
          onClick: () => restoreAll(previous),
        },
      },
    );
  }, [resetAll, restoreAll, toast, isRu, t]);

  return handleConfirmResetAll;
}
