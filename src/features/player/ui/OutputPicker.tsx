import { memo } from "react";
import { CheckLine } from "@mingcute/react";
import { Monitor, Smartphone } from "@solar-icons/react";
import { useTranslation } from "@/languages";
import { playbackLink, usePlaybackLink } from "@/shared/playback/link";
import {
  deviceRows,
  outputOf,
  severalDesktops,
} from "@/shared/playback/link/devices";
import { usePlayerStore } from "@/shared/playback/store/playerStore";
import { cn } from "@/shared/lib";

export function OutputIcon({ size }: { size: number }) {
  const output = outputOf(usePlaybackLink());
  const Icon = output?.kind === "ios" ? Smartphone : Monitor;
  return <Icon size={size} weight="Outline" />;
}

export const OutputPicker = memo(function OutputPicker({
  glass = false,
}: {
  glass?: boolean;
}) {
  const { t } = useTranslation();
  const view = usePlaybackLink();
  const playing = usePlayerStore(
    ({ status }) => status === "playing" || status === "loading",
  );
  const hasTrack = usePlayerStore(({ currentTrack }) => currentTrack !== null);
  const named = severalDesktops(view.devices);

  return (
    <div className="-m-[8px] flex flex-col">
      {!glass && (
        <h3 className="px-[8px] pb-[8px] pt-[6px] text-[13px] font-[500] leading-[18px] text-text-secondary">
          {t("player.output.title")}
        </h3>
      )}
      {deviceRows(view, playing).map(({ device, output, own, status }) => {
        const Icon = device.kind === "ios" ? Smartphone : Monitor;
        const name = named && !own && device.kind === "desktop" && device.name;
        return (
          <button
            key={device.deviceId}
            type="button"
            disabled={status === "offline" || !hasTrack}
            aria-current={output}
            onClick={() => void playbackLink.transfer(device.deviceId)}
            className={cn(
              "flex h-[48px] w-full items-center gap-[12px] rounded-control border-none bg-transparent px-[8px] text-left text-text-primary transition-colors duration-150 enabled:cursor-pointer enabled:hover:bg-black/[0.05] enabled:active:bg-black/[0.08] disabled:opacity-40 dark:enabled:hover:bg-white/[0.06] dark:enabled:active:bg-white/[0.1]",
              output && !glass && "text-accent-brand-text",
              glass &&
                "text-white dark:enabled:hover:bg-white/[0.1] dark:enabled:active:bg-white/[0.16]",
            )}
          >
            <Icon
              size={22}
              weight="Outline"
              className={cn("shrink-0", status === "moving" && "output-moving")}
            />
            <span className="flex min-w-0 flex-1 flex-col gap-[2px]">
              <span className="truncate text-[14px] font-[500] leading-[18px]">
                {name || t(`player.output.${device.kind}`)}
              </span>
              <span
                className={cn(
                  "truncate text-[12px] leading-[16px]",
                  glass ? "text-white/70" : "text-text-tertiary",
                )}
              >
                {t(`player.output.status.${status}`)}
              </span>
            </span>
            {output && <CheckLine size={18} className="shrink-0" />}
          </button>
        );
      })}
    </div>
  );
});
