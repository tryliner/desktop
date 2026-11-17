import { DiscordFill } from "@mingcute/react";
import { useTranslation } from "@/languages";
import { ToggleSwitch } from "@/shared/ui";
import { useDiscordSettingsStore, useDiscordStatus } from "@/features/discord";
import { SettingRow } from "../controls";

export function DiscordAppRow({ searchQuery }: { searchQuery?: string }) {
  const { t } = useTranslation();
  const { status, loading } = useDiscordStatus();
  const enabled = useDiscordSettingsStore((state) => state.enabled);
  const setEnabled = useDiscordSettingsStore((state) => state.setEnabled);

  const description = !enabled
    ? t("settings.discord.app.off")
    : status.connected || loading
      ? status.username && status.connected
        ? t("settings.discord.app.on_as", { user: status.username })
        : t("settings.discord.app.on")
      : t("settings.discord.app.waiting");

  const icon = status.avatarUrl ? (
    <img
      src={status.avatarUrl}
      alt=""
      draggable={false}
      className="!h-[32px] !w-[32px] rounded-full object-cover"
    />
  ) : (
    <span className="flex h-[32px] w-[32px] items-center justify-center rounded-full bg-fill-strong text-text-secondary">
      <DiscordFill size={18} />
    </span>
  );

  return (
    <SettingRow
      title={t("settings.discord.app.title")}
      description={description}
      icon={icon}
      titleKey="settings.discord.enable.title"
      descKey="settings.discord.enable.description"
      searchQuery={searchQuery}
      control={<ToggleSwitch checked={enabled} onChange={setEnabled} />}
    />
  );
}
