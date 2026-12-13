import type { ReactNode } from "react";
import { Music2Line } from "@mingcute/react";
import { SkipNext, SkipPrevious } from "@solar-icons/react";
import {
  PlayerMorphIcon,
  ICON_PLAY,
  ICON_PAUSE,
} from "@/features/player/ui/morphPlayerIcons";

export type TrayMenuAction =
  | "prev"
  | "toggle"
  | "next"
  | "overlay"
  | "show"
  | "quit"
  | "close";

export type TrayMenuPlayer = {
  title: string;
  artist: string;
  cover: string | null;
  playing: boolean;
};

export function sendTrayMenuAction(action: TrayMenuAction) {
  window.location.hash = `#/tray-menu/${action}-${Date.now()}`;
}

export function TrayMenuItem({
  icon,
  label,
  onClick,
}: {
  icon: ReactNode;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="group flex w-full h-[30px] items-center gap-[8px] rounded-control px-[9px] text-body font-normal transition-colors border-none bg-transparent text-left cursor-pointer select-none outline-none text-text-primary hover:bg-fill"
    >
      <span className="shrink-0 flex items-center justify-center text-title text-text-secondary group-hover:text-text-primary transition-colors">
        {icon}
      </span>
      <span className="truncate flex-1">{label}</span>
    </button>
  );
}

const CONTROL =
  "flex h-[30px] w-[30px] shrink-0 items-center justify-center rounded-control border-none bg-transparent p-0 cursor-pointer outline-none transition-colors hover:bg-fill";

export function TrayMenuNowPlaying({
  player,
  labels,
}: {
  player: TrayMenuPlayer;
  labels: { prev: string; play: string; pause: string; next: string };
}) {
  return (
    <div className="flex h-[40px] items-center gap-[8px] pl-[6px] pr-[2px]">
      {player.cover ? (
        <img
          src={player.cover}
          alt=""
          referrerPolicy="no-referrer"
          className="h-[28px] w-[28px] shrink-0 rounded-[5px] object-cover"
        />
      ) : (
        <span className="flex h-[28px] w-[28px] shrink-0 items-center justify-center rounded-[5px] bg-fill text-text-secondary">
          <Music2Line size={14} />
        </span>
      )}
      <div className="min-w-0 flex-1">
        <div className="truncate text-body leading-[16px] font-medium text-text-primary">
          {player.title}
        </div>
        {player.artist ? (
          <div className="truncate text-[12px] leading-[14px] text-text-secondary">
            {player.artist}
          </div>
        ) : null}
      </div>
      <div className="flex shrink-0 items-center">
        <button
          type="button"
          aria-label={labels.prev}
          onClick={() => sendTrayMenuAction("prev")}
          className={`${CONTROL} text-text-secondary hover:text-text-primary`}
        >
          <SkipPrevious size={16} weight="Bold" />
        </button>
        <button
          type="button"
          aria-label={player.playing ? labels.pause : labels.play}
          onClick={() => sendTrayMenuAction("toggle")}
          className={`${CONTROL} text-text-primary`}
        >
          <span className={player.playing ? "" : "translate-x-[1px]"}>
            <PlayerMorphIcon
              icon={player.playing ? ICON_PAUSE : ICON_PLAY}
              size={18}
            />
          </span>
        </button>
        <button
          type="button"
          aria-label={labels.next}
          onClick={() => sendTrayMenuAction("next")}
          className={`${CONTROL} text-text-secondary hover:text-text-primary`}
        >
          <SkipNext size={16} weight="Bold" />
        </button>
      </div>
    </div>
  );
}
