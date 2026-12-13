import { DiscordFill } from "@mingcute/react";
import { getTranslationsForAllLocales, useTranslation } from "@/languages";
import { AccountCard, ToggleSwitch } from "@/shared/ui";
import { AppImage } from "@/features/covers";
import type { DiscordConnectionStatus } from "../contracts";
import { useDiscordSettingsStore } from "../store/discordSettingsStore";

interface DiscordAccountCardProps {
  searchQuery?: string;
  status?: DiscordConnectionStatus;
  loading?: boolean;
}

export default function DiscordAccountCard({
  searchQuery,
  status = { connected: false },
  loading = false,
}: DiscordAccountCardProps = {}) {
  const { t } = useTranslation();
  const enabled = useDiscordSettingsStore((state) => state.enabled);
  const setEnabled = useDiscordSettingsStore((state) => state.setEnabled);

  const title = t("settings.discord.app.title") || "Discord app";

  const subtitle = !enabled
    ? t("settings.discord.app.off") || "Rich Presence is off"
    : status.connected || loading
      ? status.username && status.connected
        ? t("settings.discord.app.on_as", { user: status.username }) ||
          `Rich Presence is on as ${status.username}`
        : t("settings.discord.app.on") || "Rich Presence is on"
      : t("settings.discord.app.waiting") ||
        "Rich Presence is on, waiting for the Discord app";

  if (searchQuery?.trim()) {
    const q = searchQuery.toLowerCase().trim();
    const texts = [
      title,
      subtitle,
      status.username ?? "",
      ...getTranslationsForAllLocales("settings.discord.enable.title"),
      ...getTranslationsForAllLocales("settings.discord.enable.description"),
      ...getTranslationsForAllLocales("settings.discord.app.title"),
      ...getTranslationsForAllLocales("settings.discord.app.on"),
      ...getTranslationsForAllLocales("settings.discord.app.off"),
    ];
    if (!texts.some((text) => text.toLowerCase().includes(q))) {
      return null;
    }
  }

  return (
    <AccountCard
      media={
        status.avatarUrl ? (
          <AppImage src={status.avatarUrl} alt="" fill />
        ) : undefined
      }
      placeholderIcon={<DiscordFill size={18} />}
      title={title}
      subtitle={subtitle}
      loading={loading}
      action={<ToggleSwitch checked={enabled} onChange={setEnabled} />}
    />
  );
}
