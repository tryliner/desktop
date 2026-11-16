import type { ReactNode } from "react";
import { PlusLine } from "@mingcute/react";
import { useTranslation } from "@/languages";
import { cn } from "@/shared/lib";
import type { ProfilePlaceholderType } from "../../model/types";
import { MODULE_TITLE_KEY } from "./PlaceholderModule";
import { useGlideHeight } from "./useGlideHeight";
import EyeSlashIcon from "~icons/ph/eye-slash";

/** a module type the profile can hold one more of */
export interface AddableModule {
  type: ProfilePlaceholderType;
  /** a Plus module, marked on its chip */
  plus: boolean;
}

interface HiddenModulesProps {
  columns: string[][];
  dragging: boolean;
  renderCard: (key: string) => ReactNode;
  /** module types to add; a new one lands here, hidden, until it is dragged onto the profile */
  addable?: AddableModule[];
  onAdd?: (type: ProfilePlaceholderType) => void;
}

export function HiddenModules({
  columns,
  dragging,
  renderCard,
  addable = [],
  onAdd,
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
      {onAdd && addable.length > 0 ? (
        <div className="flex flex-col gap-2">
          <span className="text-body font-[500] text-text-tertiary">
            {t("profile.add_module")}
          </span>
          <div className="flex flex-wrap gap-1.5">
            {addable.map(({ type, plus }) => (
              <button
                key={type}
                type="button"
                onClick={() => onAdd(type)}
                className="flex h-8 cursor-pointer items-center gap-1.5 rounded-control border-0 bg-fill px-2.5 text-body font-[500] text-text-secondary transition-colors duration-150 hover:bg-fill-hover hover:text-text-primary active:scale-[0.97]"
              >
                <PlusLine size={14} className="shrink-0" />
                {t(MODULE_TITLE_KEY[type])}
                {plus ? (
                  <span className="rounded-[5px] bg-btn-primary-bg px-1 text-[10px] leading-[14px] font-[700] tracking-[0.04em] text-btn-primary-text uppercase">
                    Plus
                  </span>
                ) : null}
              </button>
            ))}
          </div>
        </div>
      ) : null}
    </section>
  );
}
