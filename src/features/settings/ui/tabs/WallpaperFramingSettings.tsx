import { useTranslation } from "@/languages";
import { Slider } from "@/shared/ui";
import {
  useMainMenuAppearanceStore,
  defaultFraming,
} from "../../store/customizationStore";
import { SettingBlock } from "../controls";

const axes = ["focusX", "focusY", "zoom"] as const;

export function WallpaperFramingSettings({
  searchQuery,
  onOpenCrop,
}: {
  searchQuery?: string;
  onOpenCrop?: () => void;
}) {
  const framing = useMainMenuAppearanceStore();
  const { t } = useTranslation();
  return (
    <SettingBlock
      title={t("wallpaper_frame.title")}
      description={t("wallpaper_frame.description")}
      titleKey="wallpaper_frame.title"
      descKey="wallpaper_frame.description"
      searchQuery={searchQuery}
    >
      <div className="flex flex-col gap-3">
        {axes.map((axis) => (
          <div
            key={axis}
            className="flex items-center gap-3 text-body text-text-secondary"
          >
            <span className="flex-1">{t("wallpaper_frame." + axis)}</span>
            <div className="w-[155px]">
              <Slider
                value={framing[axis]}
                min={axis === "zoom" ? 100 : 0}
                max={axis === "zoom" ? 250 : 100}
                step={1}
                showValue={false}
                ariaLabel={t("wallpaper_frame." + axis)}
                onChange={(val) => framing.setFraming(axis, val)}
              />
            </div>
            <span className="w-[44px] text-right font-mono text-caption tabular-nums text-text-tertiary">
              {framing[axis]}%
            </span>
          </div>
        ))}
        <div className="flex items-center justify-end gap-2">
          {onOpenCrop ? (
            <button
              type="button"
              onClick={onOpenCrop}
              className="h-[30px] cursor-pointer rounded-control border-0 bg-fill px-3 text-caption font-[500] text-text-primary transition-colors hover:bg-fill-hover"
            >
              {t("wallpaper_crop.open_editor")}
            </button>
          ) : null}
          <button
            type="button"
            className="h-[30px] cursor-pointer rounded-control border-0 bg-fill px-3 text-caption font-[500] text-text-secondary transition-colors hover:bg-fill-hover hover:text-text-primary disabled:cursor-default disabled:opacity-40"
            disabled={axes.every(
              (axis) => framing[axis] === defaultFraming[axis],
            )}
            onClick={framing.resetFraming}
          >
            {t("wallpaper_frame.reset")}
          </button>
        </div>
      </div>
    </SettingBlock>
  );
}
