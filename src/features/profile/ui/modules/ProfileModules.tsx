import { useState } from "react";
import { cn } from "@/shared/lib";
import {
  hiddenColumns,
  reconcileLayout,
  visibleColumns,
  type ModuleLayout,
} from "../../lib/moduleLayout";
import type { ProfileModule } from "../../model/types";
import type { DropdownMenuItem } from "@/shared/ui/DropdownMenu";
import { CardMenu } from "./CardMenu";
import { HiddenModules, type AddableModule } from "./HiddenModules";
import { ProfileModuleView } from "./ProfileModuleView";
import { useFollowWhileDragging } from "./useFollowWhileDragging";
import { useGlideHeight } from "./useGlideHeight";
import { useModuleDrag } from "./useModuleDrag";

// api modules are keyed by their id, fixtures by their kind (numbered when repeated)
function keyModules(modules: ProfileModule[]) {
  const seen = new Map<string, number>();
  return modules.map((module) => {
    if (module.id) return { key: module.id, module };
    const count = (seen.get(module.kind) ?? 0) + 1;
    seen.set(module.kind, count);
    return { key: count > 1 ? `${module.kind}-${count}` : module.kind, module };
  });
}

interface ProfileModulesProps {
  modules: ProfileModule[];
  layout?: ModuleLayout;
  editable?: boolean;
  onLayoutChange?: (layout: ModuleLayout) => void;
  /** reads an api card again, for one that could not be read */
  onRetryModule?: (moduleId: string) => Promise<void> | void;
  /** module types the owner can add, offered under the hidden section */
  addable?: AddableModule[];
  onAddModule?: (type: AddableModule["type"]) => void;
  /** the owner's menu of a card (settings, hide, remove); empty for none */
  cardMenu?: (key: string) => DropdownMenuItem[];
  /** opens what fills an empty card (the lyric or playlist picker), when it has one */
  onConfigure?: (key: string) => (() => void) | undefined;
}

export function ProfileModules({
  modules,
  layout: savedLayout,
  editable,
  onLayoutChange,
  onRetryModule,
  addable,
  onAddModule,
  cardMenu,
  onConfigure,
}: ProfileModulesProps) {
  const keyed = keyModules(modules);
  const byKey = new Map(keyed.map(({ key, module }) => [key, module]));
  const [arranged, setArranged] = useState(savedLayout);
  // a new layout from outside (loaded from the api, or saved there) replaces the local one
  const [received, setReceived] = useState(savedLayout);
  if (savedLayout !== received) {
    setReceived(savedLayout);
    setArranged(savedLayout);
  }
  const layout = reconcileLayout(
    arranged,
    keyed.map(({ key }) => key),
  );
  const gridRef = useGlideHeight<HTMLDivElement>();
  const { containerRef, cardRef, onPointerDown, draggingKey, followPointer } =
    useModuleDrag(layout, setArranged, onLayoutChange);
  useFollowWhileDragging(draggingKey !== null, followPointer);
  const hidden = new Set(hiddenColumns(layout).flat());

  const renderCard = (key: string) => (
    <div
      key={key}
      ref={cardRef(key)}
      onPointerDown={editable ? onPointerDown(key) : undefined}
      className={cn(
        "group/card relative flex flex-col rounded-item",
        editable && "touch-none",
        draggingKey === key &&
          "relative z-20 bg-surface-glass bg-[linear-gradient(var(--surface-glass),var(--surface-glass))] shadow-[0_16px_40px_rgb(0_0_0/0.35)]",
      )}
    >
      <div
        className={cn(
          "flex flex-col transition-opacity duration-150",
          hidden.has(key) && draggingKey !== key && "opacity-60",
        )}
      >
        <ProfileModuleView
          module={byKey.get(key)!}
          onRetry={onRetryModule}
          onConfigure={editable ? onConfigure?.(key) : undefined}
        />
      </div>
      {editable && cardMenu && draggingKey === null ? (
        <CardMenu items={cardMenu(key)} />
      ) : null}
    </div>
  );

  return (
    <div
      ref={containerRef}
      className={cn(
        "relative flex flex-col gap-5",
        draggingKey && "cursor-grabbing select-none",
      )}
    >
      <div ref={gridRef} className="grid grid-cols-2 items-start gap-3">
        {visibleColumns(layout).map((column, columnIndex) => (
          <div key={columnIndex} className="flex min-w-0 flex-col gap-3">
            {column.map(renderCard)}
          </div>
        ))}
      </div>
      {editable ? (
        <HiddenModules
          columns={hiddenColumns(layout)}
          dragging={draggingKey !== null}
          renderCard={renderCard}
          addable={addable}
          onAdd={onAddModule}
        />
      ) : null}
    </div>
  );
}
