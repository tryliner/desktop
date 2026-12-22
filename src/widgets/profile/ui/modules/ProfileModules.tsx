import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { useTranslation } from "@/languages";
import { cn } from "@/shared/lib";
import {
  balanceColumns,
  hiddenColumns,
  reconcileLayout,
  sameLayout,
  visibleColumns,
  MODULE_COLUMNS,
  type ModuleLayout,
} from "../../lib/moduleLayout";
import { moduleHeight } from "../../lib/moduleHeight";
import { isModuleEmpty } from "../../api/profileModules";
import type { ProfileModule } from "../../model/types";
import type { DropdownMenuItem } from "@/shared/ui/DropdownMenu";
import { CardMenu } from "./CardMenu";
import { HiddenModules } from "./HiddenModules";
import { ProfileModuleView } from "./ProfileModuleView";
import { boxOf, glideAligned, type Box } from "./dragMotion";
import { useFollowWhileDragging } from "./useFollowWhileDragging";
import { useGlideHeight } from "@/shared/hooks/useGlideHeight";
import { useModuleDrag } from "./useModuleDrag";

// api modules are keyed by their id, fixtures by their kind (numbered when repeated)
function keyModules(modules: ProfileModule[]) {
  const seen = new Map<string, number>();
  return (modules ?? [])
    .filter((module): module is ProfileModule => Boolean(module))
    .map((module) => {
      if (module.id) return { key: module.id, module };
      const count = (seen.get(module.kind) ?? 0) + 1;
      seen.set(module.kind, count);
      return {
        key: count > 1 ? `${module.kind}-${count}` : module.kind,
        module,
      };
    });
}

interface ProfileModulesProps {
  modules: ProfileModule[];
  layout?: ModuleLayout;
  editable?: boolean;
  onLayoutChange?: (layout: ModuleLayout) => void;
  /** reads an api card again, for one that could not be read */
  onRetryModule?: (moduleId: string) => Promise<void> | void;
  /** the owner's menu of a card (settings, hide or show); empty for none */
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
  cardMenu,
  onConfigure,
}: ProfileModulesProps) {
  const { t } = useTranslation();
  const keyed = keyModules(modules);
  const byKey = new Map(keyed.map(({ key, module }) => [key, module]));
  const keys = keyed.map(({ key }) => key);
  const signature = keys.join("|");
  const heightOf = (key: string) => moduleHeight(byKey.get(key));
  const reconciled = (layout?: ModuleLayout) =>
    reconcileLayout(layout, keys, MODULE_COLUMNS, heightOf);
  const balanced = () =>
    balanceColumns(reconciled(savedLayout), MODULE_COLUMNS, heightOf);
  const [arranged, setArranged] = useState(balanced);
  // a new layout from outside (loaded from the api, or saved there) replaces the local one
  const [received, setReceived] = useState({ layout: savedLayout, signature });
  if (savedLayout !== received.layout || signature !== received.signature) {
    setReceived({ layout: savedLayout, signature });
    setArranged(balanced());
  }
  const layout = reconciled(arranged);
  const gridRef = useGlideHeight<HTMLDivElement>();
  const {
    containerRef,
    cardRef,
    cards,
    onPointerDown,
    draggingKey,
    followPointer,
  } = useModuleDrag(layout, setArranged, onLayoutChange);
  const settledBoxes = useRef(new Map<string, Box>());
  const settledLayout = useRef<ModuleLayout | null>(null);
  const shownKeys = useRef(new Set<string>());
  useLayoutEffect(() => {
    const previous = settledLayout.current;
    if (previous && draggingKey === null && !sameLayout(previous, layout)) {
      glideAligned(cards, settledBoxes.current);
    }
    settledLayout.current = layout;
    settledBoxes.current = new Map(
      [...cards].map(([key, el]) => [key, boxOf(el)]),
    );
  });
  useEffect(() => {
    shownKeys.current = new Set(signature ? signature.split("|") : []);
  }, [signature]);
  useFollowWhileDragging(draggingKey !== null, followPointer);
  const hidden = new Set(hiddenColumns(layout).flat());
  const [menu, setMenu] = useState<{
    key: string;
    position: { x: number; y: number };
  } | null>(null);
  const menuItems = menu && cardMenu ? cardMenu(menu.key) : [];
  // a new profile shows nothing: the owner drags modules up from the hidden section
  const nothingShown = visibleColumns(layout).every(
    (column) => column.length === 0,
  );

  const renderCard = (key: string, entranceIndex = 0) => {
    const module = byKey.get(key);
    if (!module) return null;
    const empty = isModuleEmpty(module);
    const configurable = Boolean(onConfigure?.(key));
    const canDrag = editable && (!empty || configurable);

    return (
      <div
        key={key}
        ref={cardRef(key)}
        onPointerDown={canDrag ? onPointerDown(key) : undefined}
        onContextMenu={
          editable && cardMenu
            ? (event) => {
                event.preventDefault();
                if (draggingKey !== null) return;
                setMenu({
                  key,
                  position: { x: event.clientX, y: event.clientY },
                });
              }
            : undefined
        }
        className={cn(
          // a card with nothing to show marks itself; its slot folds to zero, the negative margin
          // takes the column gap with it, and both ease back out when the card turns up late
          "group/card relative grid grid-rows-[1fr] rounded-item transition-[grid-template-rows,margin,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] has-[[data-module-empty]]:-mt-5 has-[[data-module-empty]]:grid-rows-[0fr] has-[[data-module-empty]]:opacity-0",
          canDrag && "touch-none cursor-grab active:cursor-grabbing",
          empty && "cursor-default",
          draggingKey === key &&
            "relative z-20 bg-white dark:bg-[#161618] shadow-[0_16px_40px_rgb(0_0_0/0.35)]",
        )}
      >
        <motion.div
          initial={shownKeys.current.has(key) ? false : { opacity: 0, y: 8 }}
          animate={{
            opacity: hidden.has(key) && draggingKey !== key ? 0.6 : 1,
            y: 0,
          }}
          transition={{
            duration: 0.26,
            delay: Math.min(entranceIndex * 0.035, 0.18),
            ease: [0.22, 1, 0.36, 1],
          }}
          className="flex min-h-0 flex-col overflow-hidden"
        >
          <ProfileModuleView
            module={module!}
            onRetry={onRetryModule}
            onConfigure={editable ? onConfigure?.(key) : undefined}
            // the hidden section and a card in the owner's hand keep it, to be moved
            hideWhenIdle={!hidden.has(key) && draggingKey !== key}
          />
        </motion.div>
      </div>
    );
  };

  return (
    <div
      ref={containerRef}
      className={cn(
        "relative flex flex-col gap-5",
        draggingKey && "cursor-grabbing select-none",
      )}
    >
      <div className="absolute top-0 left-0 size-0">
        <CardMenu
          items={menuItems}
          position={menu?.position ?? null}
          onClose={() => setMenu(null)}
        />
      </div>
      <div ref={gridRef} className="grid grid-cols-2 items-start gap-3">
        {visibleColumns(layout).map((column, columnIndex) => (
          <div key={columnIndex} className="flex min-w-0 flex-col gap-3">
            {column.map((key, rowIndex) =>
              renderCard(key, rowIndex * 2 + columnIndex),
            )}
          </div>
        ))}
        {/* no exit animation: the grid's height glide (useGlideHeight) is the only thing that
            animates the layout, so the zone leaving can't desync it from the hidden section */}
        {editable && nothingShown ? (
          <p
            className={cn(
              "col-span-2 m-0 flex min-h-24 items-center justify-center rounded-item border border-dashed border-border-primary px-6 text-center text-body text-text-tertiary transition-colors duration-150",
              draggingKey && "border-text-tertiary text-text-secondary",
            )}
          >
            {t("profile.shown_empty")}
          </p>
        ) : null}
      </div>
      {editable ? (
        <HiddenModules
          columns={hiddenColumns(layout)}
          dragging={draggingKey !== null}
          renderCard={renderCard}
        />
      ) : null}
    </div>
  );
}
