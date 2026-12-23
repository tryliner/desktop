import { useState, useRef, useEffect, useMemo } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Refresh1Line } from "@mingcute/react";
import { useTranslation } from "@/languages";
import { usePlayerStore } from "@/features/player/store/playerStore";
import {
  PixelMascot,
  useOverlaySettingsStore,
  type OverlayPosition,
  getEnglishKeyFromEvent,
  normalizeShortcutToEnglish,
} from "@/features/overlay";
import { useShortcutsStore } from "@/features/shortcuts";
import { acquireEscapeGuard } from "@/shared/utils/escapeGuard";
import { ToggleSwitch, Tooltip } from "@/shared/ui";
import { SettingRow, SettingSection, SegmentedControl } from "../controls";

const POSITION_CONFIG = [
  {
    value: "top-left" as const,
    key: "settings.overlay.position.top_left",
    fallback: "Top Left",
  },
  {
    value: "top-center" as const,
    key: "settings.overlay.position.top_center",
    fallback: "Top Middle",
  },
  {
    value: "top-right" as const,
    key: "settings.overlay.position.top_right",
    fallback: "Top Right",
  },
] as const;

const DEFAULT_SHORTCUT = "Alt+Shift+O";

function formatAcceleratorForDisplay(accelerator: string): string {
  if (!accelerator) return "None";
  return accelerator
    .split("+")
    .map((p) => {
      if (p === "Control" || p === "CommandOrControl") return "Ctrl";
      if (p === "Command") return "Cmd";
      return p;
    })
    .join(" + ");
}

export function OverlayTab({ searchQuery }: { searchQuery?: string }) {
  const { t } = useTranslation();

  const enabled = useOverlaySettingsStore((s) => s.enabled);
  const setEnabled = useOverlaySettingsStore((s) => s.setEnabled);

  const position = useOverlaySettingsStore((s) => s.position);
  const setPosition = useOverlaySettingsStore((s) => s.setPosition);

  const positionOptions = useMemo(
    () =>
      POSITION_CONFIG.map((opt) => ({
        value: opt.value,
        label: t(opt.key) || opt.fallback,
      })),
    [t],
  );

  const shortcut = useOverlaySettingsStore((s) => s.shortcut);
  const setShortcut = useOverlaySettingsStore((s) => s.setShortcut);

  const autoShowOnMinimize = useOverlaySettingsStore(
    (s) => s.autoShowOnMinimize,
  );
  const setAutoShowOnMinimize = useOverlaySettingsStore(
    (s) => s.setAutoShowOnMinimize,
  );

  const mascotUnlocked = useOverlaySettingsStore((s) => s.mascotUnlocked);
  const autoShowOnBlur = useOverlaySettingsStore((s) => s.autoShowOnBlur);
  const setAutoShowOnBlur = useOverlaySettingsStore((s) => s.setAutoShowOnBlur);
  const rememberPosition = useOverlaySettingsStore((s) => s.rememberPosition);
  const setRememberPosition = useOverlaySettingsStore(
    (s) => s.setRememberPosition,
  );
  const showLyrics = useOverlaySettingsStore((s) => s.showLyrics);
  const setShowLyrics = useOverlaySettingsStore((s) => s.setShowLyrics);
  const openMainOnDoubleClick = useOverlaySettingsStore(
    (s) => s.openMainOnDoubleClick,
  );
  const setOpenMainOnDoubleClick = useOverlaySettingsStore(
    (s) => s.setOpenMainOnDoubleClick,
  );
  const alwaysOnTop = useOverlaySettingsStore((s) => s.alwaysOnTop);
  const setAlwaysOnTop = useOverlaySettingsStore((s) => s.setAlwaysOnTop);
  const clickThrough = useOverlaySettingsStore((s) => s.clickThrough);
  const setClickThrough = useOverlaySettingsStore((s) => s.setClickThrough);

  const [isRecording, setIsRecording] = useState(false);
  const [heldModifiers, setHeldModifiers] = useState<string[]>([]);
  const recordButtonRef = useRef<HTMLButtonElement>(null);

  // Suspend the registered global hotkeys while recording. Otherwise the OS
  // swallows the key combo that is already bound (e.g. pressing the current
  // shortcut again) and the recorder never receives it, so it can't be saved.
  useEffect(() => {
    useShortcutsStore.getState().setIsRecording(isRecording);
    // Esc cancels recording instead of closing the settings dialog
    const releaseEscape = isRecording ? acquireEscapeGuard() : null;
    return () => {
      releaseEscape?.();
      useShortcutsStore.getState().setIsRecording(false);
    };
  }, [isRecording]);

  useEffect(() => {
    if (!isRecording) {
      setHeldModifiers([]);
      return;
    }

    const updateModifiers = (e: KeyboardEvent) => {
      const parts: string[] = [];
      if (e.ctrlKey) parts.push("Ctrl");
      if (e.altKey) parts.push("Alt");
      if (e.shiftKey) parts.push("Shift");
      if (e.metaKey) parts.push("Cmd");
      setHeldModifiers(parts);
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();

      if (e.key === "Escape") {
        setHeldModifiers([]);
        setIsRecording(false);
        return;
      }

      updateModifiers(e);

      if (["Control", "Shift", "Alt", "Meta"].includes(e.key)) {
        return;
      }

      const englishKey = getEnglishKeyFromEvent(e);
      if (!englishKey) {
        return;
      }

      const hasModifier = e.ctrlKey || e.altKey || e.shiftKey || e.metaKey;
      const isFKey = /^F\d{1,2}$/i.test(englishKey);

      if (!hasModifier && !isFKey) {
        return;
      }

      const parts: string[] = [];
      if (e.ctrlKey) parts.push("Control");
      if (e.altKey) parts.push("Alt");
      if (e.shiftKey) parts.push("Shift");
      if (e.metaKey) parts.push("Command");
      parts.push(englishKey);

      const normalized = normalizeShortcutToEnglish(parts.join("+"));
      if (normalized) {
        setShortcut(normalized);
        useShortcutsStore
          .getState()
          .setGlobalShortcut("toggleOverlay", normalized);
        setHeldModifiers([]);
        setIsRecording(false);
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();
      updateModifiers(e);
    };

    const handleMouseDown = (e: MouseEvent) => {
      if (
        recordButtonRef.current &&
        !recordButtonRef.current.contains(e.target as Node)
      ) {
        setHeldModifiers([]);
        setIsRecording(false);
      }
    };

    const handleWindowBlur = () => {
      setHeldModifiers([]);
      setIsRecording(false);
    };

    window.addEventListener("keydown", handleKeyDown, true);
    window.addEventListener("keyup", handleKeyUp, true);
    window.addEventListener("mousedown", handleMouseDown, true);
    window.addEventListener("blur", handleWindowBlur);

    return () => {
      window.removeEventListener("keydown", handleKeyDown, true);
      window.removeEventListener("keyup", handleKeyUp, true);
      window.removeEventListener("mousedown", handleMouseDown, true);
      window.removeEventListener("blur", handleWindowBlur);
    };
  }, [isRecording, setShortcut]);

  return (
    <div className="flex flex-col gap-[28px]">
      <SettingSection>
        <SettingRow
          title={t("settings.overlay.enabled.title") || "Enable overlay"}
          description={
            t("settings.overlay.enabled.description") ||
            "Show a floating miniature player above other windows."
          }
          explained
          titleKey="settings.overlay.enabled.title"
          descKey="settings.overlay.enabled.description"
          searchQuery={searchQuery}
          control={<ToggleSwitch checked={enabled} onChange={setEnabled} />}
        />

        <div
          className={
            enabled
              ? "flex flex-col transition-all duration-200"
              : "flex flex-col opacity-40 grayscale pointer-events-none select-none transition-all duration-200"
          }
        >
          <SettingRow
            title={t("settings.overlay.position.title") || "Position"}
            description={
              t("settings.overlay.position.description") ||
              "Choose where the overlay appears on your desktop."
            }
            titleKey="settings.overlay.position.title"
            descKey="settings.overlay.position.description"
            searchQuery={searchQuery}
            control={
              <SegmentedControl<OverlayPosition>
                options={positionOptions}
                value={position}
                onChange={setPosition}
                disabled={!enabled}
                ariaLabel="Overlay Position"
              />
            }
          />

          <SettingRow
            title={t("settings.overlay.shortcut.title") || "Global shortcut"}
            description={
              t("settings.overlay.shortcut.description") ||
              "Toggle the desktop overlay from any application across the system."
            }
            titleKey="settings.overlay.shortcut.title"
            descKey="settings.overlay.shortcut.description"
            searchQuery={searchQuery}
            control={
              <div className="flex items-center gap-1.5">
                <AnimatePresence>
                  {shortcut !== DEFAULT_SHORTCUT && enabled && (
                    <Tooltip
                      content={
                        t("settings.overlay.shortcut.reset") ||
                        "Reset to Alt+Shift+O"
                      }
                      side="top"
                      sideOffset={6}
                    >
                      <motion.button
                        type="button"
                        initial={{ opacity: 0, scale: 0.9 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.9 }}
                        transition={{ duration: 0.1, ease: "easeOut" }}
                        aria-label={
                          t("settings.overlay.shortcut.reset") ||
                          "Reset shortcut"
                        }
                        onClick={() => {
                          setHeldModifiers([]);
                          setIsRecording(false);
                          setShortcut(DEFAULT_SHORTCUT);
                          useShortcutsStore
                            .getState()
                            .setGlobalShortcut(
                              "toggleOverlay",
                              DEFAULT_SHORTCUT,
                            );
                        }}
                        className="h-[28px] w-[28px] rounded-control border-0 outline-none flex items-center justify-center bg-border-alpha-14 hover:bg-border-alpha-20 text-text-secondary hover:text-text-primary transition-colors cursor-pointer select-none active:scale-[0.95]"
                      >
                        <Refresh1Line size={15} />
                      </motion.button>
                    </Tooltip>
                  )}
                </AnimatePresence>

                <button
                  ref={recordButtonRef}
                  type="button"
                  disabled={!enabled}
                  onClick={() => {
                    if (enabled) {
                      setHeldModifiers([]);
                      setIsRecording((prev) => !prev);
                    }
                  }}
                  className={`h-[28px] px-3 rounded-control text-caption font-medium transition-colors flex items-center justify-center border-0 outline-none select-none ${
                    !enabled
                      ? "bg-border-alpha-10 text-text-tertiary cursor-not-allowed opacity-50"
                      : isRecording
                        ? heldModifiers.length > 0
                          ? "bg-border-alpha-20 text-text-primary cursor-pointer"
                          : "bg-border-alpha-20 text-text-secondary cursor-pointer"
                        : "bg-border-alpha-14 hover:bg-border-alpha-20 text-text-primary cursor-pointer active:scale-[0.99]"
                  }`}
                >
                  <AnimatePresence mode="wait" initial={false}>
                    {isRecording ? (
                      <motion.span
                        key={
                          heldModifiers.length > 0
                            ? heldModifiers.join("+")
                            : "waiting"
                        }
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: 0.08, ease: "easeOut" }}
                        className={
                          heldModifiers.length > 0
                            ? "leading-none"
                            : "tracking-widest leading-none"
                        }
                      >
                        {heldModifiers.length > 0
                          ? `${heldModifiers.join(" + ")} + ...`
                          : "···"}
                      </motion.span>
                    ) : (
                      <motion.span
                        key="display"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: 0.1, ease: "easeOut" }}
                        className="leading-none"
                      >
                        {formatAcceleratorForDisplay(shortcut)}
                      </motion.span>
                    )}
                  </AnimatePresence>
                </button>
              </div>
            }
          />

          <SettingRow
            title={
              t("settings.overlay.auto_show_on_minimize.title") ||
              "Auto-show on minimize"
            }
            description={
              t("settings.overlay.auto_show_on_minimize.description") ||
              "Automatically show the overlay when Liner is minimized."
            }
            titleKey="settings.overlay.auto_show_on_minimize.title"
            descKey="settings.overlay.auto_show_on_minimize.description"
            searchQuery={searchQuery}
            control={
              <ToggleSwitch
                checked={autoShowOnMinimize}
                onChange={setAutoShowOnMinimize}
                disabled={!enabled}
              />
            }
          />

          <SettingRow
            title={t("settings.overlay.always_on_top.title") || "Always on top"}
            description={
              t("settings.overlay.always_on_top.description") ||
              "Keep the overlay floating above other windows."
            }
            titleKey="settings.overlay.always_on_top.title"
            descKey="settings.overlay.always_on_top.description"
            searchQuery={searchQuery}
            control={
              <ToggleSwitch
                checked={alwaysOnTop}
                onChange={setAlwaysOnTop}
                disabled={!enabled}
              />
            }
          />

          <SettingRow
            title={
              t("settings.overlay.click_through.title") || "Click-through mode"
            }
            description={
              t("settings.overlay.click_through.description") ||
              "Let mouse clicks pass through the overlay so it never steals focus over fullscreen games."
            }
            titleKey="settings.overlay.click_through.title"
            descKey="settings.overlay.click_through.description"
            searchQuery={searchQuery}
            control={
              <ToggleSwitch
                checked={clickThrough}
                onChange={setClickThrough}
                disabled={!enabled}
              />
            }
          />

          <SettingRow
            title={
              t("settings.overlay.auto_show_on_blur.title") ||
              "Open when the app is not in focus"
            }
            description={
              t("settings.overlay.auto_show_on_blur.description") ||
              "Bring the overlay up whenever the main window loses focus."
            }
            titleKey="settings.overlay.auto_show_on_blur.title"
            descKey="settings.overlay.auto_show_on_blur.description"
            searchQuery={searchQuery}
            control={
              <ToggleSwitch
                checked={autoShowOnBlur}
                onChange={setAutoShowOnBlur}
                disabled={!enabled}
              />
            }
          />

          <SettingRow
            title={
              t("settings.overlay.remember_position.title") ||
              "Remember position"
            }
            description={
              t("settings.overlay.remember_position.description") ||
              "Reopen the overlay where you last left it instead of the chosen corner."
            }
            titleKey="settings.overlay.remember_position.title"
            descKey="settings.overlay.remember_position.description"
            searchQuery={searchQuery}
            control={
              <ToggleSwitch
                checked={rememberPosition}
                onChange={setRememberPosition}
                disabled={!enabled}
              />
            }
          />

          <SettingRow
            title={t("settings.overlay.show_lyrics.title") || "Show lyrics"}
            description={
              t("settings.overlay.show_lyrics.description") ||
              "Show the line being sung under the overlay."
            }
            titleKey="settings.overlay.show_lyrics.title"
            descKey="settings.overlay.show_lyrics.description"
            searchQuery={searchQuery}
            control={
              <ToggleSwitch
                checked={showLyrics}
                onChange={setShowLyrics}
                disabled={!enabled}
              />
            }
          />

          <SettingRow
            title={
              t("settings.overlay.open_main_on_double_click.title") ||
              "Open the app on double click"
            }
            description={
              t("settings.overlay.open_main_on_double_click.description") ||
              "Double click the overlay to bring up the main window."
            }
            titleKey="settings.overlay.open_main_on_double_click.title"
            descKey="settings.overlay.open_main_on_double_click.description"
            searchQuery={searchQuery}
            control={
              <ToggleSwitch
                checked={openMainOnDoubleClick}
                onChange={setOpenMainOnDoubleClick}
                disabled={!enabled}
              />
            }
          />
        </div>
      </SettingSection>

      {mascotUnlocked && !searchQuery?.trim() && <MascotSection />}
    </div>
  );
}

// the mascot's size on the settings card, in screen pixels per sprite pixel
const SETTINGS_MASCOT_PIXEL = 3;

/**
 * The easter egg's own card, found by clicking the overlay tab five times: the switch for the
 * pixel mascot, with the mascot itself standing on top of the card. It dances while music plays
 * and it is on, and hops and turns round when switched.
 */
function MascotSection() {
  const { t } = useTranslation();
  const mascot = useOverlaySettingsStore((s) => s.mascot);
  const setMascot = useOverlaySettingsStore((s) => s.setMascot);
  const playing = usePlayerStore((s) => s.status === "playing");

  return (
    <div className="relative" style={{ paddingTop: 8 * SETTINGS_MASCOT_PIXEL }}>
      <PixelMascot
        hopKey={String(mascot)}
        dancing={mascot && playing}
        pixel={SETTINGS_MASCOT_PIXEL}
        className="absolute top-0 left-[18px]"
      />
      <SettingSection>
        <SettingRow
          title={t("settings.overlay.mascot.title")}
          description={t("settings.overlay.mascot.description")}
          control={<ToggleSwitch checked={mascot} onChange={setMascot} />}
        />
      </SettingSection>
    </div>
  );
}

export default OverlayTab;
