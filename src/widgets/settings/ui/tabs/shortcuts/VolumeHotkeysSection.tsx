import { useTranslation } from "@/languages";
import { useShortcutsStore } from "@/shared/shortcuts/shortcutsStore";
import {
  VOLUME_STEP_OPTIONS,
  type VolumeStep,
} from "@/shared/shortcuts/volumeStep";
import { SegmentedControl } from "@/shared/ui/SegmentedControl";
import { SettingRow, SettingSection } from "../../controls";

type VolumeStepOption = `${number}`;

function toStepOption(step: VolumeStep): VolumeStepOption {
  return String(Math.round(step * 100)) as VolumeStepOption;
}

function fromStepOption(option: VolumeStepOption): VolumeStep {
  const step = Number(option) / 100;
  return (
    VOLUME_STEP_OPTIONS.find((candidate) => candidate === step) ??
    VOLUME_STEP_OPTIONS[2]
  );
}

export function VolumeHotkeysSection() {
  const { t } = useTranslation();
  const volumeStep = useShortcutsStore((state) => state.volumeStep);
  const setVolumeStep = useShortcutsStore((state) => state.setVolumeStep);
  const volumeHoldRepeats = useShortcutsStore(
    (state) => state.volumeHoldRepeats,
  );
  const setVolumeHoldRepeats = useShortcutsStore(
    (state) => state.setVolumeHoldRepeats,
  );

  return (
    <div className="mt-[18px]">
      <SettingSection
        label={t("settings.shortcuts.volume_section") || "Volume hotkeys"}
      >
        <SettingRow
          title={
            t("settings.shortcuts.volume_hold.title") || "When the key is held"
          }
          description={
            t("settings.shortcuts.volume_hold.description") ||
            "Keep changing the volume while a volume key is held, or change it once per press."
          }
          titleKey="settings.shortcuts.volume_hold.title"
          descKey="settings.shortcuts.volume_hold.description"
          control={
            <SegmentedControl
              ariaLabel={
                t("settings.shortcuts.volume_hold.title") ||
                "When the key is held"
              }
              value={volumeHoldRepeats ? "hold" : "press"}
              onChange={(next) => setVolumeHoldRepeats(next === "hold")}
              options={[
                {
                  value: "hold",
                  label:
                    t("settings.shortcuts.volume_hold.hold") || "Keep changing",
                },
                {
                  value: "press",
                  label:
                    t("settings.shortcuts.volume_hold.press") ||
                    "Once per press",
                },
              ]}
            />
          }
        />
        <SettingRow
          title={t("settings.shortcuts.volume_step.title") || "Volume step"}
          description={
            t("settings.shortcuts.volume_step.description") ||
            "How much one press of a volume key changes the volume."
          }
          titleKey="settings.shortcuts.volume_step.title"
          descKey="settings.shortcuts.volume_step.description"
          control={
            <SegmentedControl
              ariaLabel={
                t("settings.shortcuts.volume_step.title") || "Volume step"
              }
              value={toStepOption(volumeStep)}
              onChange={(next) => setVolumeStep(fromStepOption(next))}
              options={VOLUME_STEP_OPTIONS.map((step) => ({
                value: toStepOption(step),
                label: `${Math.round(step * 100)}%`,
              }))}
            />
          }
        />
      </SettingSection>
    </div>
  );
}
