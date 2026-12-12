import { useEffect, useState } from "react";
import { useTranslation } from "@/languages";
import { ToggleSwitch } from "@/shared/ui";
import { SettingRow } from "../controls";

let minimizeToTrayCache: boolean | null = null;

export function MinimizeToTrayRow({ searchQuery }: { searchQuery?: string }) {
  const { t } = useTranslation();
  const electron = typeof window !== "undefined" ? window.linerElectron : null;
  const [enabled, setEnabledState] = useState(minimizeToTrayCache ?? false);
  const [loaded, setLoaded] = useState(minimizeToTrayCache !== null);
  const setEnabled = (next: boolean) => {
    minimizeToTrayCache = next;
    setEnabledState(next);
  };

  useEffect(() => {
    let cancelled = false;
    electron
      ?.getMinimizeToTray?.()
      .then((next) => {
        if (cancelled) return;
        minimizeToTrayCache = next;
        setEnabledState(next);
        setLoaded(true);
      })
      .catch(() => setLoaded(true));
    return () => {
      cancelled = true;
    };
  }, [electron]);

  const change = (next: boolean) => {
    setEnabled(next);
    electron
      ?.setMinimizeToTray?.(next)
      .then(setEnabled)
      .catch(() => setEnabled(!next));
  };

  return (
    <SettingRow
      title={t("settings.minimize_to_tray.title")}
      description={t("settings.minimize_to_tray.description")}
      titleKey="settings.minimize_to_tray.title"
      descKey="settings.minimize_to_tray.description"
      searchQuery={searchQuery}
      control={
        loaded ? (
          <ToggleSwitch
            checked={enabled}
            onChange={change}
            ariaLabel={t("settings.minimize_to_tray.title")}
          />
        ) : (
          <span aria-hidden className="block h-[22px] w-[38px]" />
        )
      }
    />
  );
}
