import type { CSSProperties } from "react";
import { useTranslation } from "@/languages";
import { cn } from "@/shared/lib";
import { formatPlaylistMeta } from "../../lib/formatProfileStats";
import type { ModuleSize, ProfilePlaylist } from "../../model/types";
import PinSolidIcon from "~icons/basil/pin-solid";

const BAND_HEIGHT = 86;
const BLUR_START = 10.4;
const BLUR_END = 101;
const BLUR_MAX = 17.75;
const BLUR_STEPS = 8;

const BLUR_LAYERS: CSSProperties[] = Array.from(
  { length: BLUR_STEPS },
  (_, index) => {
    const step = index + 1;
    const sigma = (BLUR_MAX * Math.sqrt(2 * step - 1)) / BLUR_STEPS;
    const span = (BLUR_END - BLUR_START) / BLUR_STEPS;
    const from = BLUR_START + span * index;
    const to = BLUR_START + span * step;
    const mask = `linear-gradient(to bottom, transparent ${from}px, #000 ${to}px)`;
    return {
      backdropFilter: `blur(${sigma.toFixed(2)}px)`,
      maskImage: mask,
      WebkitMaskImage: mask,
    };
  },
);

const SHADE =
  "linear-gradient(to top, rgb(0 0 0 / 1), rgb(26 26 26 / 0.75) 25%, rgb(51 51 51 / 0.5) 50%, rgb(77 77 77 / 0.25) 75%, rgb(102 102 102 / 0))";

function PlaylistCard({
  playlist,
  rounded,
  span,
}: {
  playlist: ProfilePlaylist;
  rounded: string;
  span: number;
}) {
  const { t } = useTranslation();

  return (
    <button
      type="button"
      className={cn(
        "relative isolate size-full min-h-0 min-w-0 cursor-pointer overflow-hidden border-0 bg-zinc-800 p-0 text-left text-white transition-transform duration-150 active:scale-[0.99]",
        rounded,
      )}
      style={{ gridColumn: `span ${span}` }}
    >
      {playlist.coverUrl ? (
        <img
          src={playlist.coverUrl}
          alt=""
          draggable={false}
          className="absolute inset-0 size-full object-cover select-none"
        />
      ) : null}
      <div
        aria-hidden
        className="absolute -right-[2px] -bottom-[7px] -left-[2px]"
        style={{ height: BAND_HEIGHT }}
      >
        {BLUR_LAYERS.map((style, index) => (
          <div key={index} className="absolute inset-0" style={style} />
        ))}
        <div
          className="absolute inset-0 opacity-60"
          style={{ background: SHADE }}
        />
      </div>
      <div className="absolute right-[8px] bottom-[10px] left-[8px] flex flex-col">
        <span className="block h-[25px] truncate text-[19px] leading-[24.7px] font-[500] tracking-[0] text-white">
          {playlist.title}
        </span>
        <span className="block h-[16px] truncate text-[12px] leading-[15.6px] font-[500] tracking-[0] text-white/70">
          {formatPlaylistMeta(playlist.trackCount, playlist.durationMs, t)}
        </span>
      </div>
      <span className="absolute top-[5px] left-[5px] flex size-[33px] items-center justify-center rounded-[6px] bg-[rgba(80,76,76,0.21)] backdrop-blur-[10.5px]">
        <PinSolidIcon width={19} height={19} className="text-white/90" />
      </span>
    </button>
  );
}

export function PinnedPlaylistsModule({
  playlists,
  size,
}: {
  playlists: ProfilePlaylist[];
  size: ModuleSize;
}) {
  const visible = playlists.slice(0, size.w * size.h);
  const columns = Math.max(1, Math.min(size.w, visible.length));
  const rows = Math.max(1, Math.ceil(visible.length / columns));
  const narrow = size.w === 1;

  return (
    <section
      className={cn(
        "relative isolate grid size-full gap-[17px] overflow-hidden bg-[rgba(119,119,119,0.05)]",
        narrow ? "rounded-[14px]" : "rounded-[7px]",
        size.w === 2 ? "px-[7.5px]" : "px-[6px]",
        size.h === 2 ? "py-[7.5px]" : "py-[6px]",
      )}
      style={{
        gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`,
        gridTemplateRows: `repeat(${rows}, minmax(0, 1fr))`,
      }}
    >
      {visible.map((playlist, index) => (
        <PlaylistCard
          key={`${index}-${playlist.title}`}
          playlist={playlist}
          span={index === visible.length - 1 ? columns - (index % columns) : 1}
          rounded={
            narrow
              ? "rounded-[11px] [clip-path:inset(0_round_11px)]"
              : "rounded-[4px] [clip-path:inset(0_round_4px)]"
          }
        />
      ))}
    </section>
  );
}
