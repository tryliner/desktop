import { useEffect } from "react";
import { playbackLink } from "@/shared/playback/link";
import { useDiscordSettingsStore } from "../store/discordSettingsStore";
import { useDiscordStatus } from "./useDiscordStatus";

export function useDiscordPresenceReport() {
  const enabled = useDiscordSettingsStore((state) => state.enabled);
  const { status, loading } = useDiscordStatus();
  const active = enabled && status.connected;

  useEffect(() => {
    if (!loading) playbackLink.showsDiscord(active);
  }, [active, loading]);
}
