import { useState, type ReactNode } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { useNavigate } from "react-router-dom";
import {
  Album2Line,
  Earth2Fill,
  FileMusicLine,
  FolderOpenLine,
  HeadphoneLine,
  LinkLine,
  MinimizeLine,
  PlaylistLine,
  RightLine,
  SparklesFill,
  TimeLine,
  User1Line,
} from "@mingcute/react";
import { MusicNote, Palette } from "@solar-icons/react";
import catalog from "@/shared/extensions/catalog.json";
import { useExtensions } from "@/shared/extensions/store";
import { useModalStore } from "@/features/library";
import { useTranslation } from "@/languages";
import { cn } from "@/shared/lib";
import { ToggleSwitch } from "@/shared/ui";
import Button from "@/shared/ui/Button";
import TextInput from "@/shared/ui/TextInput";
import { SettingBlock, SettingRow, SettingSection } from "../controls";

type Destination = "Overlay" | "Appearance" | "Playback";

const FEATURE_ICONS: Record<string, ReactNode> = {
  myWave: <SparklesFill size={18} />,
  charts: <Earth2Fill size={18} />,
  moodPlaylists: <HeadphoneLine size={18} />,
  genrePlaylists: <FileMusicLine size={18} />,
  dailyMixes: <Album2Line size={18} />,
  lyricsPopup: <MusicNote size={18} weight="Outline" />,
  wallpaper: <Palette size={18} weight="Outline" />,
  localMusic: <FolderOpenLine size={18} />,
  discography: <User1Line size={18} />,
  playlistTools: <PlaylistLine size={18} />,
  tray: <MinimizeLine size={18} />,
  sleepTimer: <TimeLine size={18} />,
};

export function ExtensionsTab({
  onConfigure,
  searchQuery,
}: {
  onConfigure: (tab: Destination) => void;
  searchQuery?: string;
}) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const enabled = useExtensions((state) => state.enabled);
  const [selected, setSelected] = useState(enabled);
  const [link, setLink] = useState("");
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<{
    kind: "info" | "error";
    text: string;
  } | null>(null);

  const hasChanges =
    selected.length !== enabled.length ||
    selected.some((id) => !enabled.includes(id));

  const toggleFeature = (id: string, checked: boolean) => {
    setSelected((current) =>
      checked
        ? current.includes(id)
          ? current
          : [...current, id]
        : current.filter((item) => item !== id),
    );
  };

  const openFeature = (target: string) => {
    if (target === "LyricsPopup" || target === "Overlay") {
      onConfigure("Overlay");
      return;
    }
    if (["Appearance", "Playback"].includes(target)) {
      onConfigure(target as Destination);
      return;
    }
    useModalStore.getState().closeSettings();
    navigate(
      target === "Local"
        ? "/library/local"
        : target === "Library"
          ? "/library"
          : "/",
    );
  };

  const applySelection = async () => {
    setBusy(true);
    setStatus(null);
    try {
      if (!window.linerElectron?.applyExtensionSelection) {
        throw new Error(t("extensions.desktop_required"));
      }
      await window.linerElectron.applyExtensionSelection(selected);
    } catch (error) {
      setStatus({
        kind: "error",
        text: error instanceof Error ? error.message : String(error),
      });
      setBusy(false);
    }
  };

  const openInstaller = async () => {
    setBusy(true);
    setStatus(null);
    try {
      if (!window.linerElectron?.openExtensionInstaller) {
        throw new Error(t("extensions.desktop_required"));
      }
      await window.linerElectron.openExtensionInstaller(link.trim());
      setStatus({ kind: "info", text: t("extensions.terminal_open") });
    } catch (error) {
      setStatus({
        kind: "error",
        text: error instanceof Error ? error.message : String(error),
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-col gap-[28px]">
      <SettingSection
        label={t("extensions.pack")}
        action={
          <span className="text-caption font-[500] tabular-nums text-text-tertiary">
            {t("extensions.enabled_count", {
              count: selected.length,
              total: catalog.length,
            })}
          </span>
        }
      >
        {catalog.map((feature) => {
          const titleKey = `extensions.features.${feature.id}.title`;
          const descKey = `extensions.features.${feature.id}.description`;
          const isChecked = selected.includes(feature.id);
          const isEnabledNow = enabled.includes(feature.id);

          return (
            <SettingRow
              key={feature.id}
              icon={FEATURE_ICONS[feature.id]}
              title={t(titleKey)}
              description={t(descKey)}
              titleKey={titleKey}
              descKey={descKey}
              searchQuery={searchQuery}
              control={
                <div className="flex items-center gap-[10px]">
                  {isEnabledNow ? (
                    <button
                      type="button"
                      onClick={() => openFeature(feature.target)}
                      className="inline-flex h-[28px] cursor-pointer items-center gap-[3px] rounded-control border-0 bg-fill px-[10px] text-caption font-[500] text-text-secondary transition-colors duration-150 hover:bg-fill-hover hover:text-text-primary active:scale-[0.97]"
                    >
                      <span>{t("extensions.open_feature")}</span>
                      <RightLine size={13} />
                    </button>
                  ) : null}
                  <ToggleSwitch
                    checked={isChecked}
                    disabled={busy}
                    ariaLabel={t(titleKey)}
                    onChange={(checked) => toggleFeature(feature.id, checked)}
                  />
                </div>
              }
            />
          );
        })}

        <AnimatePresence initial={false}>
          {hasChanges && (
            <motion.div
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 4 }}
              transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
              className="mx-[12px] mt-[6px] mb-[8px] flex flex-wrap items-center justify-between gap-[10px] rounded-item bg-fill-subtle px-[14px] py-[10px]"
            >
              <span className="text-caption leading-[17px] text-text-secondary">
                {t("extensions.includes")}
              </span>
              <div className="flex shrink-0 items-center gap-[8px]">
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={busy}
                  onClick={() => setSelected(enabled)}
                  className="!h-[32px] !px-[12px] !text-caption !font-[500]"
                >
                  {t("extensions.reset_selection")}
                </Button>
                <Button
                  size="sm"
                  variant="primary"
                  disabled={busy}
                  onClick={() => void applySelection()}
                  className="!h-[32px] !px-[14px] !text-caption !font-[500]"
                >
                  {t("extensions.apply_restart")}
                </Button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </SettingSection>

      <SettingSection label={t("extensions.install_section")}>
        <SettingBlock
          title={t("extensions.link")}
          description={t("extensions.install_description")}
          titleKey="extensions.link"
          descKey="extensions.install_description"
          searchQuery={searchQuery}
        >
          <div className="flex flex-col gap-[8px] sm:flex-row sm:items-center">
            <TextInput
              id="extension-link"
              size="sm"
              icon={<LinkLine size={15} />}
              value={link}
              onChange={(e) => setLink(e.target.value)}
              placeholder="https://example.com/liner-pack.json"
              className="flex-1"
            />
            <Button
              size="sm"
              variant="secondary"
              disabled={busy}
              onClick={() => void openInstaller()}
              className="shrink-0 !font-[500]"
            >
              {t("extensions.open_terminal")}
            </Button>
          </div>
          {status ? (
            <p
              role="status"
              className={cn(
                "m-0 rounded-control px-[10px] py-[8px] text-caption leading-[17px]",
                status.kind === "error"
                  ? "bg-red-500/10 text-red-400"
                  : "bg-fill-subtle text-text-secondary",
              )}
            >
              {status.text}
            </p>
          ) : null}
        </SettingBlock>
      </SettingSection>
    </div>
  );
}
