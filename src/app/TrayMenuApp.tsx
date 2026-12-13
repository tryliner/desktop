import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { ExitLine } from "@mingcute/react";
import { Widget5 } from "@solar-icons/react";
import logo from "@/assets/logo.svg";
import { useTranslation } from "@/languages";
import { applyStoredTheme } from "@/shared/utils/storedTheme";
import {
  sendTrayMenuAction,
  TrayMenuItem,
  TrayMenuNowPlaying,
  type TrayMenuPlayer,
} from "./TrayMenuParts";
import "./globals.css";

type TrayMenuState = { player: TrayMenuPlayer | null; overlayOpen: boolean };

export default function TrayMenuApp() {
  const { t } = useTranslation();
  const [opened, setOpened] = useState(0);
  const [state, setState] = useState<TrayMenuState>({
    player: null,
    overlayOpen: false,
  });

  useEffect(() => {
    const onFocus = () => {
      applyStoredTheme();
      setOpened((n) => n + 1);
    };
    const onState = (event: Event) => {
      const detail = (event as CustomEvent<TrayMenuState>).detail;
      if (detail) setState(detail);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") sendTrayMenuAction("close");
    };
    window.addEventListener("focus", onFocus);
    window.addEventListener("storage", applyStoredTheme);
    window.addEventListener("liner:tray-menu-state", onState);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("focus", onFocus);
      window.removeEventListener("storage", applyStoredTheme);
      window.removeEventListener("liner:tray-menu-state", onState);
      window.removeEventListener("keydown", onKey);
    };
  }, []);

  const { player, overlayOpen } = state;

  return (
    <motion.div
      key={opened}
      initial={{ opacity: 0, scale: 0.96, y: 2 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      transition={{ duration: 0.06, ease: "easeOut" }}
      className="h-screen w-screen overflow-hidden rounded-[11px] border-0 bg-bg-panel p-[4px] font-sans outline-none select-none"
    >
      <div className="flex flex-col gap-[1px]">
        {player ? (
          <>
            <TrayMenuNowPlaying
              player={player}
              labels={{
                prev: t("settings.minimize_to_tray.previous"),
                play: t("settings.minimize_to_tray.play"),
                pause: t("settings.minimize_to_tray.pause"),
                next: t("settings.minimize_to_tray.next"),
              }}
            />
            <div className="flex h-[9px] items-center px-[9px]">
              <div className="h-px w-full bg-fill" />
            </div>
            <TrayMenuItem
              icon={<Widget5 size={15} />}
              label={
                overlayOpen
                  ? t("settings.minimize_to_tray.overlay_hide")
                  : t("settings.minimize_to_tray.overlay_show")
              }
              onClick={() => sendTrayMenuAction("overlay")}
            />
          </>
        ) : null}
        <TrayMenuItem
          icon={
            <img src={logo} alt="" className="theme-logo h-[15px] w-[15px]" />
          }
          label={t("settings.minimize_to_tray.show")}
          onClick={() => sendTrayMenuAction("show")}
        />
        <TrayMenuItem
          icon={<ExitLine size={15} />}
          label={t("settings.minimize_to_tray.quit")}
          onClick={() => sendTrayMenuAction("quit")}
        />
      </div>
    </motion.div>
  );
}
