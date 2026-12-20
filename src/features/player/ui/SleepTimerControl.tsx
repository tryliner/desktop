import { useEffect, useState } from "react";
import { useStore } from "zustand";
import { TimeLine } from "@mingcute/react";
import { useTranslation } from "@/languages";
import DropdownMenu from "@/shared/ui/DropdownMenu";
import { playerEngine } from "../engine/playerEngine";
import { usePlayerStore } from "../store/playerStore";

export function SleepTimerControl({ compact = false }: { compact?: boolean }) {
  const { t } = useTranslation();
  const timer = playerEngine.sleepTimer;
  const schedule = useStore(timer.store, (state) => state.schedule);
  const trackId = usePlayerStore((state) => state.currentTrack?.id);
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    if (schedule?.kind !== "minutes") return;
    setNow(Date.now());
    const interval = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(interval);
  }, [schedule]);

  const label =
    schedule?.kind === "minutes"
      ? t("sleep_timer.remaining", {
          count: Math.max(1, Math.ceil((schedule.deadline - now) / 60_000)),
        })
      : t(schedule ? "sleep_timer.track" : "sleep_timer.off");
  const title = t("sleep_timer.title") + " · " + label;
  return (
    <DropdownMenu
      align="end"
      trigger={
        <button
          type="button"
          aria-label={title}
          title={title}
          className={
            compact
              ? "flex h-8 w-8 items-center justify-center rounded-control text-text-secondary hover:bg-fill-hover aria-pressed:bg-fill-hover"
              : "flex h-[34px] items-center gap-2 rounded-control bg-fill px-3 text-body text-text-primary hover:bg-fill-hover"
          }
          aria-pressed={Boolean(schedule)}
        >
          <TimeLine size={17} />
          {!compact && label}
        </button>
      }
      items={[
        ...([15, 30, 60] as const).map((minutes) => ({
          id: String(minutes),
          label: t("sleep_timer.minutes", { count: minutes }),
          active: schedule?.kind === "minutes" && schedule.minutes === minutes,
          onClick: () => timer.startMinutes(minutes),
        })),
        {
          id: "track",
          label: t("sleep_timer.track"),
          disabled: !trackId,
          active: schedule?.kind === "track",
          onClick: () => {
            if (trackId) timer.endAfterTrack(trackId);
          },
        },
        {
          id: "off",
          label: t("sleep_timer.off"),
          active: !schedule,
          onClick: () => timer.cancel(),
        },
      ]}
    />
  );
}
