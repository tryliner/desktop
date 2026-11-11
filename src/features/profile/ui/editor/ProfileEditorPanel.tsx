import type { Ref } from "react";
import { useTranslation } from "@/languages";
import { cn } from "@/shared/lib";
import type { ProfileEditor } from "../../hooks/useProfileEditor";
import { CARD_RADIUS, designHeight, designWidth } from "../../lib/gridMetrics";
import type { ProfileModule } from "../../model/modules";
import { ProfileModuleView } from "../modules/ProfileModuleView";

const PREVIEW_WIDTH = 308;
const PREVIEW_SIZE = { w: 2, h: 1 } as const;

interface ProfileEditorPanelProps {
  editor: ProfileEditor;
  ref?: Ref<HTMLDivElement>;
  removeTarget: boolean;
  draggingType: string | null;
  onPreviewPointerDown: (
    event: React.PointerEvent<HTMLDivElement>,
    preview: ProfileModule,
  ) => void;
}

function AllPlaced() {
  const { t } = useTranslation();
  return (
    <div className="flex flex-col items-center gap-4 px-6 pt-16 text-center">
      <svg
        width="132"
        height="104"
        viewBox="0 0 132 104"
        fill="none"
        aria-hidden="true"
        className="overflow-visible"
      >
        <rect
          x="6"
          y="20"
          width="58"
          height="58"
          rx="14"
          fill="white"
          fillOpacity="0.06"
        />
        <rect
          x="70"
          y="20"
          width="58"
          height="27"
          rx="10"
          fill="white"
          fillOpacity="0.09"
        />
        <rect
          x="70"
          y="51"
          width="27"
          height="27"
          rx="8"
          fill="white"
          fillOpacity="0.06"
        />
        <rect
          x="101"
          y="51"
          width="27"
          height="27"
          rx="8"
          fill="white"
          fillOpacity="0.12"
        />
        <rect
          x="16"
          y="32"
          width="22"
          height="4"
          rx="2"
          fill="white"
          fillOpacity="0.22"
        />
        <rect
          x="16"
          y="41"
          width="34"
          height="4"
          rx="2"
          fill="white"
          fillOpacity="0.12"
        />
        <rect
          x="80"
          y="30"
          width="26"
          height="4"
          rx="2"
          fill="white"
          fillOpacity="0.22"
        />
        <circle cx="104" cy="82" r="15" fill="#10b981" />
        <path
          d="M97.5 82.2l4.6 4.5 8.4-9"
          stroke="black"
          strokeWidth="2.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      <div className="flex flex-col gap-1.5">
        <p className="m-0 text-[15px] font-[650] tracking-[-0.01em] text-text-primary">
          {t("profile.catalog_empty_title")}
        </p>
        <p className="m-0 text-[13px] leading-[18px] text-text-tertiary">
          {t("profile.catalog_empty_hint")}
        </p>
      </div>
    </div>
  );
}

export function ProfileEditorPanel({
  editor,
  ref,
  removeTarget,
  draggingType,
  onPreviewPointerDown,
}: ProfileEditorPanelProps) {
  const { t } = useTranslation();
  const placedTypes = new Set(editor.draft.map((card) => card.type));
  const previews = editor.previews.filter(
    (preview) => !placedTypes.has(preview.type),
  );

  return (
    <div
      ref={ref}
      className={cn(
        "relative flex h-full min-h-0 w-[308px] shrink-0 flex-col gap-3 rounded-[18px] transition-colors duration-300",
        removeTarget && "bg-red-500/10",
      )}
    >
      <header className="flex flex-col gap-0.5 px-1 pt-1">
        <h3 className="m-0 text-[17px] font-[650] tracking-[-0.01em] text-text-primary">
          {t("profile.modules_title")}
        </h3>
        <p className="m-0 text-[12px] text-text-tertiary">
          {removeTarget
            ? t("profile.drop_to_remove")
            : previews.length > 0
              ? t("profile.storage_hint")
              : ""}
        </p>
      </header>

      {!editor.ready ? (
        <div className="flex flex-col gap-3" aria-busy>
          <div className="h-[151px] w-full animate-pulse rounded-[16px] bg-white/5" />
          <div className="h-[151px] w-full animate-pulse rounded-[16px] bg-white/5" />
        </div>
      ) : previews.length === 0 ? (
        <AllPlaced />
      ) : (
        <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto pb-2 [scrollbar-width:none]">
          {previews.map((preview) => (
            <div
              key={preview.type}
              onPointerDown={(event) => onPreviewPointerDown(event, preview)}
              style={{
                borderRadius: (CARD_RADIUS * PREVIEW_WIDTH) / designWidth(2),
              }}
              className={cn(
                "shrink-0 cursor-grab touch-none overflow-hidden shadow-[0_18px_40px_rgb(0_0_0/0.35)] transition-[opacity,transform] duration-200 ease-out select-none hover:scale-[1.015] active:scale-[0.985]",
                draggingType === preview.type && "opacity-30",
              )}
            >
              <div
                style={{
                  width: designWidth(2),
                  height: designHeight(1),
                  zoom: PREVIEW_WIDTH / designWidth(2),
                }}
              >
                <ProfileModuleView module={preview} size={PREVIEW_SIZE} />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
