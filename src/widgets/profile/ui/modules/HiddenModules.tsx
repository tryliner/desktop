import type { ReactNode } from "react";
import { useTranslation } from "@/languages";
import { cn } from "@/shared/lib";
import { useGlideHeight } from "@/shared/hooks/useGlideHeight";
import EyeSlashIcon from "~icons/ph/eye-slash";

interface HiddenModulesProps {
  columns: string[][];
  dragging: boolean;
  renderCard: (key: string) => ReactNode;
}

/**
 * The owner's hidden section under the profile: every module that is not shown (a profile holds
 * each module once), in two columns. Dragging a card up shows it.
 */

export function HiddenModules({
  columns,
  dragging,
  renderCard,
}: HiddenModulesProps) {
  const { t } = useTranslation();
  const sectionRef = useGlideHeight<HTMLElement>();
  const empty = columns.every((column) => column.length === 0);

  return (
    <section
      ref={sectionRef}
      data-hidden-modules=""
      className={cn(
        "flex flex-col gap-3 rounded-item border border-dashed border-border-primary p-3 transition-colors duration-150",
        dragging && "border-text-tertiary",
      )}
    >
      <header className="flex min-w-0 items-baseline justify-between gap-3">
        <h3 className="m-0 flex items-center gap-2 text-xl font-[600] tracking-[-0.04em] text-text-primary/80">
          <EyeSlashIcon width={20} height={20} className="shrink-0" />
          {t("profile.hidden_title")}
        </h3>
        <span className="shrink-0 text-title text-text-tertiary">
          {t("profile.hidden_caption")}
        </span>
      </header>
      {empty ? (
        <p className="m-0 py-6 text-center text-body text-text-tertiary">
          {t("profile.hidden_empty")}
        </p>
      ) : (
        <div className="grid grid-cols-2 items-start gap-3">
          {columns.map((column, columnIndex) => (
            <div key={columnIndex} className="flex min-w-0 flex-col gap-3">
              {column.map(renderCard)}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
