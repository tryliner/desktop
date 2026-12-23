import { useMemo } from "react";
import {
  playerEngine,
  queueTimeLeftMs,
  usePlayerStore,
} from "@/features/player";
import { useTranslation } from "@/languages";

const MINUTE = 60_000;

export function useQueueTimeLeft(): string | null {
  const { t } = useTranslation();
  const minutes = usePlayerStore((state) => {
    if (playerEngine.hasUndrawnTracks()) return null;
    const left = queueTimeLeftMs(state);
    return left === null ? null : Math.ceil(left / MINUTE);
  });
  const advancing = usePlayerStore(
    (state) => state.status === "playing" || state.status === "loading",
  );

  return useMemo(() => {
    if (!minutes) return null;
    const hours = Math.floor(minutes / 60);
    const time =
      hours > 0
        ? `${hours} ${t("playlist.hr")} ${minutes % 60} ${t("playlist.min")}`
        : `${minutes} ${t("playlist.min")}`;
    const left = t("player.queue_time_left", { time });
    if (!advancing) return left;

    const leftMs = queueTimeLeftMs(usePlayerStore.getState()) ?? 0;
    const end = new Date(Date.now() + leftMs).toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
    });
    return `${left} · ${t("player.queue_ends_at", { time: end })}`;
  }, [minutes, advancing, t]);
}
