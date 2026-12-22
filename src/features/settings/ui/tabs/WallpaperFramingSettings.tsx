import { useTranslation } from "@/languages";
import {
  useMainMenuAppearanceStore,
  defaultFraming,
} from "../../store/customizationStore";
import { SettingBlock } from "../controls";

const axes = ["focusX", "focusY", "zoom"] as const;

export function WallpaperFramingSettings({
  searchQuery,
}: {
  searchQuery?: string;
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
          <label
            key={axis}
            className="flex items-center gap-3 text-body text-text-secondary"
          >
            <span className="flex-1">{t("wallpaper_frame." + axis)}</span>
            <input
              type="range"
              min={axis === "zoom" ? 100 : 0}
              max={axis === "zoom" ? 200 : 100}
              value={framing[axis]}
              onChange={(event) =>
                framing.setFraming(axis, event.currentTarget.valueAsNumber)
              }
              className="w-[145px] accent-current"
            />
            <span className="w-[42px] text-right tabular-nums">
              {framing[axis]}%
            </span>
          </label>
        ))}
        <button
          type="button"
          className="self-end rounded-control bg-fill px-3 py-1 text-body hover:bg-fill-hover disabled:opacity-40"
          disabled={axes.every(
            (axis) => framing[axis] === defaultFraming[axis],
          )}
          onClick={framing.resetFraming}
        >
          {t("wallpaper_frame.reset")}
        </button>
      </div>
    </SettingBlock>
  );
}
