import type { useTranslation } from "@/languages";
import { showToast } from "@/shared/ui";
import type { LocalImportResult } from "@/shared/media/local";

type Translate = ReturnType<typeof useTranslation>["t"];

export function announceImport(result: LocalImportResult | null, t: Translate) {
  if (!result) return;
  const { added, duplicates, failed } = result;
  if (added.length > 0) {
    showToast(
      t("library.local.imported", { count: added.length }),
      "checkmark",
      {
        description:
          duplicates > 0
            ? t("library.local.skipped_duplicates", { count: duplicates })
            : added.length === 1
              ? added[0].title
              : undefined,
      },
    );
  } else if (duplicates > 0 && failed.length === 0) {
    showToast(t("library.local.already_added"), "info");
  }
  if (failed.length > 0) {
    showToast(
      t("library.local.import_failed", { count: failed.length }),
      "error",
      {
        description: failed.slice(0, 3).join(", "),
      },
    );
  }
}
