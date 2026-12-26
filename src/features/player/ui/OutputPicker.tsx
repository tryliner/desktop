import { memo, type ReactNode } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { useTranslation } from "@/languages";
import { playbackLink, usePlaybackLink } from "@/shared/playback/link";
import { deviceRows } from "@/shared/playback/link/devices";
import { usePlayerStore } from "@/shared/playback/store/playerStore";
import { cn } from "@/shared/lib";
import { DeviceIcon, useDeviceName } from "./OutputDevice";

const FADE = { duration: 0.18, ease: "easeOut" } as const;

/** crossfades to the new content when `id` changes; both share one grid cell, nothing moves */
function Swap({ id, children }: { id: string; children: ReactNode }) {
  return (
    <span className="grid min-w-0 grid-cols-[minmax(0,1fr)]">
      <AnimatePresence initial={false}>
        <motion.span
          key={id}
          className="col-start-1 row-start-1 min-w-0"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={FADE}
        >
          {children}
        </motion.span>
      </AnimatePresence>
    </span>
  );
}

// the second line always has its place and the name slides over it, so a status that comes
// and goes costs a transform, not a layout
function DeviceLines({
  name,
  status,
  quiet,
}: {
  name: string;
  status: string | null;
  quiet: string;
}) {
  return (
    <span className="flex min-w-0 flex-1 flex-col">
      <motion.span
        className="truncate text-[14px] font-[500] leading-[18px]"
        initial={false}
        animate={{ y: status ? 0 : 8 }}
        transition={FADE}
      >
        {name}
      </motion.span>
      <span className={cn("h-[16px] text-[12px] leading-[16px]", quiet)}>
        <Swap id={status ?? ""}>
          <span className="block truncate">{status}</span>
        </Swap>
      </span>
    </span>
  );
}

export const OutputPicker = memo(function OutputPicker({
  glass = false,
}: {
  glass?: boolean;
}) {
  const { t } = useTranslation();
  const nameOf = useDeviceName();
  const view = usePlaybackLink();
  const playing = usePlayerStore(
    ({ status }) => status === "playing" || status === "loading",
  );
  const hasTrack = usePlayerStore(({ currentTrack }) => currentTrack !== null);
  const rows = deviceRows(view, playing);
  const current = rows.find(({ output }) => output) ?? rows[0];
  const others = rows.filter((row) => row !== current);
  const accent = glass ? "text-accent-brand" : "text-accent-brand-text";
  const quiet = glass ? "text-white/70" : "text-text-tertiary";

  return (
    <div className="-m-[8px] flex flex-col">
      {current && (
        <Swap id={current.device.deviceId}>
          <span className="flex items-center gap-[14px] px-[8px] py-[10px]">
            <DeviceIcon
              kind={current.device.kind}
              size={30}
              className={cn(
                "shrink-0",
                accent,
                current.status === "moving" && "output-moving",
              )}
            />
            <span className="flex min-w-0 flex-1 flex-col gap-[2px]">
              <span
                className={cn(
                  "truncate text-[16px] font-[600] leading-[20px]",
                  glass ? "text-white" : "text-text-primary",
                )}
              >
                {nameOf(current.device)}
              </span>
              <span className={cn("text-[13px] leading-[17px]", accent)}>
                <Swap id={current.status}>
                  <span className="block truncate">
                    {t(`player.output.status.${current.status}`)}
                  </span>
                </Swap>
              </span>
            </span>
          </span>
        </Swap>
      )}
      {others.length > 0 && (
        <h3
          className={cn(
            "m-0 px-[8px] pb-[4px] pt-[10px] text-[12px] font-[500] leading-[16px]",
            quiet,
          )}
        >
          {t("player.output.others")}
        </h3>
      )}
      {others.map(({ device, status }, place) => (
        <button
          // by place: when two devices trade places the row stays and its content fades
          key={place}
          type="button"
          disabled={status === "offline" || !hasTrack}
          onClick={() => void playbackLink.transfer(device.deviceId)}
          className={cn(
            "flex h-[48px] w-full items-center rounded-control border-none bg-transparent px-[8px] text-left text-text-primary transition-colors duration-150 enabled:cursor-pointer enabled:hover:bg-black/[0.05] enabled:active:bg-black/[0.08] disabled:opacity-40 dark:enabled:hover:bg-white/[0.06] dark:enabled:active:bg-white/[0.1]",
            glass &&
              "text-white dark:enabled:hover:bg-white/[0.1] dark:enabled:active:bg-white/[0.16]",
          )}
        >
          <span className="min-w-0 flex-1">
            <Swap id={device.deviceId}>
              <span className="flex items-center gap-[12px]">
                <DeviceIcon
                  kind={device.kind}
                  size={22}
                  className={cn(
                    "shrink-0",
                    status === "moving" && "output-moving",
                  )}
                />
                <DeviceLines
                  name={nameOf(device)}
                  status={
                    status === "online" || status === "here"
                      ? null
                      : t(`player.output.status.${status}`)
                  }
                  quiet={quiet}
                />
              </span>
            </Swap>
          </span>
        </button>
      ))}
    </div>
  );
});
