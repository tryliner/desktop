import { useState } from "react";
import { MenuSelect } from "@/shared/ui";
import { useTranslation } from "@/languages";
import { useVisualModeStore } from "@/features/player/store/visualModeStore";
import {
  getLyricsStyleById,
  LyricsStylePickerModal,
  LyricsStylePreviewCanvas,
  useLyricsStylePreferencesStore,
  type LyricsMotionMode,
} from "@/features/lyrics";
import { SettingRow, SettingSection } from "../controls";

function RangeControl({
  value,
  onChange,
}: {
  value: number;
  onChange: (value: number) => void;
}) {
  return (
    <label className="flex w-[190px] items-center gap-2">
      <input
        type="range"
        min={35}
        max={100}
        step={1}
        value={value}
        onChange={(event) => onChange(Number(event.currentTarget.value))}
        className="w-full accent-white"
      />
      <span className="w-[38px] shrink-0 text-right text-caption tabular-nums text-text-tertiary">
        {value}%
      </span>
    </label>
  );
}

export function LyricsAppearanceSection({
  searchQuery,
}: {
  searchQuery?: string;
}) {
  const { t } = useTranslation();
  const [stylePickerOpen, setStylePickerOpen] = useState(false);
  const lyricsStyle = useLyricsStylePreferencesStore(
    (state) => state.lyricsStyle,
  );
  const lyricsColor = useLyricsStylePreferencesStore(
    (state) => state.lyricsColor,
  );
  const useCustomLyricsColor = useLyricsStylePreferencesStore(
    (state) => state.useCustomLyricsColor,
  );
  const lyricsScale = useLyricsStylePreferencesStore(
    (state) => state.lyricsScale,
  );
  const textGlow = useLyricsStylePreferencesStore((state) => state.textGlow);
  const glowSize = useLyricsStylePreferencesStore((state) => state.glowSize);
  const textShadow = useLyricsStylePreferencesStore(
    (state) => state.textShadow,
  );
  const shadowSize = useLyricsStylePreferencesStore(
    (state) => state.shadowSize,
  );
  const currentStyle = getLyricsStyleById(lyricsStyle);
  const lyricsMotion = useVisualModeStore((state) => state.lyricsMotion);
  const setLyricsMotion = useVisualModeStore((state) => state.setLyricsMotion);
  const lyricsOpacity = useVisualModeStore((state) => state.lyricsOpacity);
  const setLyricsOpacity = useVisualModeStore(
    (state) => state.setLyricsOpacity,
  );

  return (
    <SettingSection label={t("settings.lyrics_appearance.section")}>
      <SettingRow
        title={t("settings.lyrics_appearance.style")}
        description={t("settings.lyrics_appearance.style_desc")}
        titleKey="settings.lyrics_appearance.style"
        descKey="settings.lyrics_appearance.style_desc"
        searchQuery={searchQuery}
        control={
          <button
            type="button"
            onClick={() => setStylePickerOpen(true)}
            className="flex cursor-pointer items-center gap-[10px] rounded-item border-0 bg-fill p-[5px] pr-[12px] text-left transition-colors duration-150 hover:bg-fill-hover active:scale-[0.98]"
          >
            <div className="relative h-[30px] w-[52px] shrink-0 overflow-hidden rounded-control bg-[#050507]">
              <LyricsStylePreviewCanvas
                styleId={lyricsStyle}
                width={96}
                height={56}
                previewOptions={{
                  color: lyricsColor,
                  useCustomColor: useCustomLyricsColor,
                  scale: lyricsScale,
                  textGlow,
                  glowSize,
                  textShadow,
                  shadowSize,
                  opacity: lyricsOpacity,
                }}
              />
              <span
                aria-hidden
                className="pointer-events-none absolute inset-0 rounded-[inherit] ring-1 ring-inset ring-black/[0.06] dark:ring-white/[0.08]"
              />
            </div>
            <div className="flex flex-col gap-[2px]">
              <span className="text-body font-[500] text-text-primary leading-none">
                {currentStyle.name}
              </span>
              <span className="text-caption text-text-tertiary leading-none">
                {t("settings.lyrics_appearance.choose_style")}
              </span>
            </div>
          </button>
        }
      />
      <SettingRow
        title={t("settings.lyrics_appearance.motion")}
        description={t("settings.lyrics_appearance.motion_desc")}
        titleKey="settings.lyrics_appearance.motion"
        descKey="settings.lyrics_appearance.motion_desc"
        searchQuery={searchQuery}
        control={
          <MenuSelect<LyricsMotionMode>
            options={[
              {
                value: "smooth",
                label: t("settings.lyrics_appearance.smooth"),
              },
              {
                value: "bounce",
                label: t("settings.lyrics_appearance.bounce"),
              },
              { value: "fade", label: t("settings.lyrics_appearance.fade") },
            ]}
            value={lyricsMotion}
            onChange={setLyricsMotion}
            className="min-w-[130px]"
            aria-label={t("settings.lyrics_appearance.motion")}
          />
        }
      />
      <SettingRow
        title={t("settings.lyrics_appearance.opacity")}
        description={t("settings.lyrics_appearance.opacity_desc")}
        titleKey="settings.lyrics_appearance.opacity"
        descKey="settings.lyrics_appearance.opacity_desc"
        searchQuery={searchQuery}
        control={
          <RangeControl
            value={Math.round(lyricsOpacity * 100)}
            onChange={(value) => setLyricsOpacity(value / 100)}
          />
        }
      />
      <LyricsStylePickerModal
        open={stylePickerOpen}
        onClose={() => setStylePickerOpen(false)}
      />
    </SettingSection>
  );
}
