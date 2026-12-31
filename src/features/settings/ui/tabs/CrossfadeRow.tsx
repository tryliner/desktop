import { AnimatePresence, motion } from "framer-motion";
import { useTranslation } from "@/languages";
import {
  CROSSFADE_MAX_SECONDS,
  CROSSFADE_MIN_SECONDS,
  useCrossfadeStore,
} from "@/features/player";
import { ToggleSwitch } from "@/shared/ui";
import { matchesSearch, SettingRow } from "../controls";
import { CrossfadeSlider } from "./CrossfadeSlider";

export function CrossfadeRow({ searchQuery }: { searchQuery?: string }) {
  const { t } = useTranslation();
  const enabled = useCrossfadeStore((state) => state.enabled);
  const seconds = useCrossfadeStore((state) => state.seconds);
  const setEnabled = useCrossfadeStore((state) => state.setEnabled);
  const setSeconds = useCrossfadeStore((state) => state.setSeconds);
  const text = {
    title: t("settings.crossfade.title"),
    description: t("settings.crossfade.description"),
    titleKey: "settings.crossfade.title",
    descKey: "settings.crossfade.description",
    searchQuery,
  };

  return (
    <>
      <SettingRow
        {...text}
        control={
          <ToggleSwitch
            checked={enabled}
            onChange={setEnabled}
            ariaLabel={t("settings.crossfade.title")}
          />
        }
      />
      <AnimatePresence initial={false}>
        {enabled && matchesSearch(text) ? (
          <motion.div
            key="crossfade-duration"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            className="overflow-hidden"
          >
            <div className="px-[16px] pb-[10px]">
              <CrossfadeSlider
                value={seconds}
                onChange={setSeconds}
                min={CROSSFADE_MIN_SECONDS}
                max={CROSSFADE_MAX_SECONDS}
                formatValue={(value) =>
                  t("settings.crossfade.seconds", { count: value })
                }
                ariaLabel={t("settings.crossfade.duration")}
              />
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </>
  );
}
