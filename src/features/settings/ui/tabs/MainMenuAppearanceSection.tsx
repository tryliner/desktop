import { useRef } from "react";
import { useTranslation } from "@/languages";
import { useMainMenuAppearanceStore } from "../../store/customizationStore";
import { useWallpaperStore } from "../../store/wallpaperStore";
import { WallpaperFramingSettings } from "./WallpaperFramingSettings";
import { SettingRow, SettingSection } from "../controls";

function RangeControl({
  value,
  min,
  max,
  unit,
  onChange,
}: {
  value: number;
  min: number;
  max: number;
  unit: string;
  onChange: (value: number) => void;
}) {
  return (
    <label className="flex w-[190px] items-center gap-2">
      <input
        type="range"
        min={min}
        max={max}
        step={1}
        value={value}
        onChange={(event) => onChange(Number(event.currentTarget.value))}
        className="w-full accent-white"
      />
      <span className="w-[38px] shrink-0 text-right text-caption tabular-nums text-text-tertiary">
        {value}
        {unit}
      </span>
    </label>
  );
}

export function MainMenuAppearanceSection({
  searchQuery,
}: {
  searchQuery?: string;
}) {
  const { t } = useTranslation();
  const inputRef = useRef<HTMLInputElement>(null);
  const blur = useMainMenuAppearanceStore((state) => state.blur);
  const dim = useMainMenuAppearanceStore((state) => state.dim);
  const setBlur = useMainMenuAppearanceStore((state) => state.setBlur);
  const setDim = useMainMenuAppearanceStore((state) => state.setDim);
  const wallpaper = useWallpaperStore();

  return (
    <SettingSection label={t("settings.main_menu_appearance.section")}>
      <SettingRow
        title={t("settings.main_menu_appearance.wallpaper")}
        description={t("settings.main_menu_appearance.wallpaper_desc")}
        titleKey="settings.main_menu_appearance.wallpaper"
        descKey="settings.main_menu_appearance.wallpaper_desc"
        searchQuery={searchQuery}
        control={
          <div className="flex max-w-[210px] items-center gap-2">
            {wallpaper.name && (
              <span className="max-w-[95px] truncate text-caption text-text-tertiary">
                {wallpaper.name}
              </span>
            )}
            <input
              ref={inputRef}
              type="file"
              accept=".jpg,.jpeg,.png,.gif,.mp4,image/jpeg,image/png,image/gif,video/mp4"
              className="hidden"
              onChange={(event) => {
                const file = event.currentTarget.files?.[0];
                if (file) void wallpaper.setFile(file);
                event.currentTarget.value = "";
              }}
            />
            <button
              type="button"
              disabled={wallpaper.loading}
              onClick={() => inputRef.current?.click()}
              className="h-[34px] shrink-0 cursor-pointer rounded-[11px] border-0 bg-fill px-3 text-body font-[500] text-text-primary transition-colors hover:bg-fill-hover disabled:opacity-50"
            >
              {wallpaper.loading
                ? t("settings.main_menu_appearance.loading")
                : wallpaper.name
                  ? t("settings.main_menu_appearance.change")
                  : t("settings.main_menu_appearance.choose")}
            </button>
            {wallpaper.name && (
              <button
                type="button"
                disabled={wallpaper.loading}
                onClick={() => void wallpaper.clear()}
                className="h-[34px] cursor-pointer rounded-[11px] border-0 bg-fill px-3 text-body font-[500] text-text-primary transition-colors hover:bg-fill-hover disabled:opacity-50"
              >
                {t("settings.main_menu_appearance.remove")}
              </button>
            )}
          </div>
        }
      />
      {wallpaper.url && <WallpaperFramingSettings searchQuery={searchQuery} />}
      {wallpaper.error && (
        <p className="m-0 px-4 pb-2 text-caption text-red-400">
          {wallpaper.error}
        </p>
      )}
      <SettingRow
        title={t("settings.main_menu_appearance.blur")}
        description={t("settings.main_menu_appearance.blur_desc")}
        titleKey="settings.main_menu_appearance.blur"
        descKey="settings.main_menu_appearance.blur_desc"
        searchQuery={searchQuery}
        control={
          <RangeControl
            value={blur}
            min={0}
            max={100}
            unit="px"
            onChange={setBlur}
          />
        }
      />
      <SettingRow
        title={t("settings.main_menu_appearance.dim")}
        description={t("settings.main_menu_appearance.dim_desc")}
        titleKey="settings.main_menu_appearance.dim"
        descKey="settings.main_menu_appearance.dim_desc"
        searchQuery={searchQuery}
        control={
          <RangeControl
            value={Math.round(dim * 100)}
            min={0}
            max={80}
            unit="%"
            onChange={(value) => setDim(value / 100)}
          />
        }
      />
    </SettingSection>
  );
}
