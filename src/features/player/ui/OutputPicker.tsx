import { memo } from "react";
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

const BAR_DELAYS = ["0s", "-0.5s", "-0.25s"];

function PlayingBars({ playing }: { playing: boolean }) {
  return (
    <span
      aria-hidden="true"
      className="flex h-[14px] w-[16px] shrink-0 items-center gap-[2.5px]"
    >
      {BAR_DELAYS.map((delay) => (
        <span
          key={delay}
          className={cn(
            "output-bar h-full w-[3px] rounded-full bg-accent-brand-text",
            !playing && "output-bar-still",
          )}
          style={{ animationDelay: delay }}
        />
      ))}
    </span>
  );
}

export function OutputIcon({ size }: { size: number }) {
  const output = outputOf(usePlaybackLink());
  const Icon = output?.kind === "ios" ? Smartphone : Monitor;
  return <Icon size={size} weight="Outline" />;
}

export const OutputPicker = memo(function OutputPicker() {
  const { t } = useTranslation();
  const view = usePlaybackLink();
  const playing = usePlayerStore(
    ({ status }) => status === "playing" || status === "loading",
  );
  const hasTrack = usePlayerStore(({ currentTrack }) => currentTrack !== null);
  const named = severalDesktops(view.devices);

  return (
    <div className="-m-[8px] flex flex-col">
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
              "flex h-[52px] w-full items-center gap-[12px] rounded-item border-none bg-transparent px-[12px] text-left text-text-primary transition-[background-color,transform] duration-150 enabled:cursor-pointer enabled:active:scale-[0.98] disabled:opacity-40",
              output
                ? "bg-black/[0.06] dark:bg-white/[0.1]"
                : "enabled:hover:bg-black/[0.04] dark:enabled:hover:bg-white/[0.05]",
            )}
          >
            <span
              className={cn(
                "shrink-0 transition-colors duration-200",
                output && "text-accent-brand-text",
                status === "moving" && "output-moving",
              )}
            >
              <Icon size={20} weight="Outline" />
            </span>
            <span className="flex min-w-0 flex-1 flex-col gap-[2px]">
              <span className="truncate text-[14px] font-[500] leading-[17px]">
                {name || t(`player.output.${device.kind}`)}
              </span>
              <span className="truncate text-[12px] leading-[15px] text-text-tertiary">
                {t(`player.output.status.${status}`)}
              </span>
            </span>
            {output && <PlayingBars playing={status === "playing"} />}
          </button>
        );
      })}
    </div>
  );
});
