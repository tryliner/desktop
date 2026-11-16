import { useState } from "react";
import { More1Line } from "@mingcute/react";
import { useTranslation } from "@/languages";
import { cn } from "@/shared/lib";
import DropdownMenu, { type DropdownMenuItem } from "@/shared/ui/DropdownMenu";

interface CardMenuProps {
  items: DropdownMenuItem[];
}

/**
 * The owner's "⋯" over a module card, shown on hover (and while open): its settings, hiding and
 * removing. A press on it never starts dragging the card.
 */
export function CardMenu({ items }: CardMenuProps) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  if (items.length === 0) return null;

  return (
    <div
      onPointerDown={(event) => event.stopPropagation()}
      className={cn(
        "absolute top-2.5 right-2.5 z-10 transition-opacity duration-150",
        open ? "opacity-100" : "opacity-0 group-hover/card:opacity-100",
      )}
    >
      <DropdownMenu
        open={open}
        onOpenChange={setOpen}
        align="end"
        items={items}
        trigger={
          <button
            type="button"
            aria-label={t("profile.module_menu")}
            className="flex size-7 cursor-pointer items-center justify-center rounded-control border-0 bg-bg-elevated text-text-secondary shadow-[0_2px_10px_rgba(0,0,0,0.25)] transition-colors duration-150 hover:text-text-primary active:scale-95"
          >
            <More1Line size={16} />
          </button>
        }
      />
    </div>
  );
}
