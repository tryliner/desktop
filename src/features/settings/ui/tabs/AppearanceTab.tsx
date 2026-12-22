import { useState, useEffect, useRef } from "react";
import { useTheme } from "next-themes";
import { useTranslation, LOCALE_OPTIONS } from "@/languages";
import { MenuSelect, ToggleSwitch } from "@/shared/ui";
import { revealThemeChange } from "@/shared/lib";
import { SettingBlock, SettingRow, SettingSection } from "../controls";
import { AccentPicker } from "./AccentPicker";
import { ThemePicker, type ThemeMode } from "./ThemePicker";
import { useAccentStore } from "../../store/accentStore";
import { useMotionPrefsStore } from "../../store/motionPrefsStore";
import { useSidebarPrefsStore } from "@/features/library";

function SidebarSection({ searchQuery }: { searchQuery?: string }) {
  const { t } = useTranslation();
  const showCached = useSidebarPrefsStore((state) => state.showCached);
  const showLocal = useSidebarPrefsStore((state) => state.showLocal);
  const pinnedOnly = useSidebarPrefsStore((state) => state.pinnedOnly);
  const setShowCached = useSidebarPrefsStore((state) => state.setShowCached);
  const setShowLocal = useSidebarPrefsStore((state) => state.setShowLocal);
  const setPinnedOnly = useSidebarPrefsStore((state) => state.setPinnedOnly);

  return (
    <SettingSection label={t("settings.sidebar.title")}>
      <SettingRow
        title={t("settings.sidebar.show_cached.title")}
        description={t("settings.sidebar.show_cached.description")}
        titleKey="settings.sidebar.show_cached.title"
        descKey="settings.sidebar.show_cached.description"
        searchQuery={searchQuery}
        control={<ToggleSwitch checked={showCached} onChange={setShowCached} />}
      />
      <SettingRow
        title={t("settings.sidebar.show_local.title")}
        description={t("settings.sidebar.show_local.description")}
        titleKey="settings.sidebar.show_local.title"
        descKey="settings.sidebar.show_local.description"
        searchQuery={searchQuery}
        control={<ToggleSwitch checked={showLocal} onChange={setShowLocal} />}
      />
      <SettingRow
        title={t("settings.sidebar.pinned_only.title")}
        description={t("settings.sidebar.pinned_only.description")}
        titleKey="settings.sidebar.pinned_only.title"
        descKey="settings.sidebar.pinned_only.description"
        searchQuery={searchQuery}
        control={<ToggleSwitch checked={pinnedOnly} onChange={setPinnedOnly} />}
      />
    </SettingSection>
  );
}

let rememberBoundsCache: boolean | null = null;

export function AppearanceTab({ searchQuery }: { searchQuery?: string }) {
  const { t, locale, setLocale } = useTranslation();
  const { theme, setTheme } = useTheme();
  const electron = typeof window !== "undefined" ? window.linerElectron : null;
  const [rememberWindowBounds, setRememberWindowBoundsState] = useState(
    rememberBoundsCache ?? false,
  );
  const [boundsLoaded, setBoundsLoaded] = useState(
    rememberBoundsCache !== null,
  );
  const [minimizeToTray, setMinimizeToTray] = useState(false);
  const [closeToTray, setCloseToTray] = useState(false);
  const setRememberWindowBounds = (enabled: boolean) => {
    rememberBoundsCache = enabled;
    setRememberWindowBoundsState(enabled);
  };
  const accent = useAccentStore((state) => state.accent);
  const setAccent = useAccentStore((state) => state.setAccent);
  const popupMorph = useMotionPrefsStore((state) => state.popupMorph);
  const setPopupMorph = useMotionPrefsStore((state) => state.setPopupMorph);

  const themeOptions = [
    { value: "system", label: t("settings.theme.system") },
    { value: "light", label: t("settings.theme.light") },
    { value: "dark", label: t("settings.theme.dark") },
  ] as const satisfies readonly { value: ThemeMode; label: string }[];

  const pointer = useRef({
    x: window.innerWidth / 2,
    y: window.innerHeight / 2,
  });

  const changeTheme = (next: ThemeMode) =>
    revealThemeChange(() => setTheme(next), pointer.current);

  useEffect(() => {
    const track = (event: PointerEvent) => {
      pointer.current = { x: event.clientX, y: event.clientY };
    };
    window.addEventListener("pointerdown", track, true);
    return () => window.removeEventListener("pointerdown", track, true);
  }, []);

  useEffect(() => {
    let cancelled = false;
    electron
      ?.getRememberWindowBounds?.()
      .then((enabled) => {
        if (cancelled) return;
        rememberBoundsCache = enabled;
        setRememberWindowBoundsState(enabled);
        setBoundsLoaded(true);
      })
      .catch(() => setBoundsLoaded(true));
    electron
      ?.getTraySettings?.()
      .then((settings) => {
        if (!cancelled && settings) {
          setMinimizeToTray(settings.minimizeToTray);
          setCloseToTray(settings.closeToTray);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [electron]);

  const changeRememberWindowBounds = (enabled: boolean) => {
    setRememberWindowBounds(enabled);
    electron
      ?.setRememberWindowBounds?.(enabled)
      .then(setRememberWindowBounds)
      .catch(() => setRememberWindowBounds(!enabled));
  };

  const changeMinimizeToTray = (enabled: boolean) => {
    setMinimizeToTray(enabled);
    electron
      ?.setTraySettings?.({ minimizeToTray: enabled })
      .then((saved) => {
        if (saved) {
          setMinimizeToTray(saved.minimizeToTray);
          setCloseToTray(saved.closeToTray);
        }
      })
      .catch(() => setMinimizeToTray(!enabled));
  };

  const changeCloseToTray = (enabled: boolean) => {
    setCloseToTray(enabled);
    electron
      ?.setTraySettings?.({ closeToTray: enabled })
      .then((saved) => {
        if (saved) {
          setMinimizeToTray(saved.minimizeToTray);
          setCloseToTray(saved.closeToTray);
        }
      })
      .catch(() => setCloseToTray(!enabled));
  };

  return (
    <div className="flex flex-col gap-[28px]">
      <SettingSection>
        <SettingRow
          title={t("settings.language.label")}
          description={t("settings.language.description")}
          titleKey="settings.language.label"
          descKey="settings.language.description"
          searchQuery={searchQuery}
          control={
            <MenuSelect
              options={LOCALE_OPTIONS}
              value={locale}
              onChange={setLocale}
              className="min-w-[130px]"
              aria-label={t("settings.language.label")}
            />
          }
        />

        <SettingBlock
          title={t("settings.theme.title")}
          description={t("settings.theme.description")}
          titleKey="settings.theme.title"
          descKey="settings.theme.description"
          searchQuery={searchQuery}
        >
          <ThemePicker
            options={themeOptions}
            value={(theme as ThemeMode | undefined) ?? "system"}
            onChange={changeTheme}
            label={t("settings.theme.title")}
          />
        </SettingBlock>

        <SettingRow
          title={t("settings.accent.title")}
          description={t("settings.accent.description")}
          titleKey="settings.accent.title"
          descKey="settings.accent.description"
          searchQuery={searchQuery}
          control={
            <AccentPicker
              value={accent}
              onChange={setAccent}
              label={t("settings.accent.title")}
            />
          }
        />

        <SettingRow
          title={t("settings.popup_morph.title")}
          description={t("settings.popup_morph.description")}
          titleKey="settings.popup_morph.title"
          descKey="settings.popup_morph.description"
          searchQuery={searchQuery}
          control={
            <ToggleSwitch checked={popupMorph} onChange={setPopupMorph} />
          }
        />

        {electron?.setRememberWindowBounds ? (
          <SettingRow
            title={t("settings.remember_window_bounds.title")}
            description={t("settings.remember_window_bounds.description")}
            titleKey="settings.remember_window_bounds.title"
            descKey="settings.remember_window_bounds.description"
            searchQuery={searchQuery}
            control={
              boundsLoaded ? (
                <ToggleSwitch
                  checked={rememberWindowBounds}
                  onChange={changeRememberWindowBounds}
                />
              ) : (
                <span aria-hidden className="block h-[22px] w-[38px]" />
              )
            }
          />
        ) : null}
      </SettingSection>
      <SidebarSection searchQuery={searchQuery} />
      {electron?.setTraySettings ? (
        <SettingSection label={t("settings.tray.section")}>
          <SettingRow
            title={t("settings.tray.minimize_to_tray.title")}
            description={t("settings.tray.minimize_to_tray.description")}
            titleKey="settings.tray.minimize_to_tray.title"
            descKey="settings.tray.minimize_to_tray.description"
            searchQuery={searchQuery}
            control={
              <ToggleSwitch
                checked={minimizeToTray}
                onChange={changeMinimizeToTray}
              />
            }
          />
          <SettingRow
            title={t("settings.tray.close_to_tray.title")}
            description={t("settings.tray.close_to_tray.description")}
            titleKey="settings.tray.close_to_tray.title"
            descKey="settings.tray.close_to_tray.description"
            searchQuery={searchQuery}
            control={
              <ToggleSwitch
                checked={closeToTray}
                onChange={changeCloseToTray}
              />
            }
          />
        </SettingSection>
      ) : null}
    </div>
  );
}
