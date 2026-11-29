import { useTranslation } from "@/languages";
import { cn } from "@/shared/lib";
import { formatPlaylistMeta } from "../../lib/formatProfileStats";
import type { ProfilePlaylist } from "../../model/types";
import { FadeImage } from "./FadeImage";
import { ModuleCard } from "./ModuleCard";
import { useOpenPlaylist } from "./ProfileLinks";
import PinSolidIcon from "~icons/basil/pin-solid";

function PlaylistTile({
  playlist,
  wide,
}: {
  playlist: ProfilePlaylist;
  wide: boolean;
}) {
  const { t } = useTranslation();
  const open = useOpenPlaylist(playlist);

  return (
    <button
      type="button"
      onClick={open ?? undefined}
      disabled={!open}
      className={cn(
        wide ? "col-span-2 aspect-[2/1]" : "aspect-square",
        "relative isolate min-w-0 overflow-hidden rounded-control border-0 [clip-path:inset(0_round_var(--radius-control))] p-0 text-left text-white transition-transform duration-150",
        open ? "cursor-pointer active:scale-[0.98]" : "cursor-default",
      )}
    >
      <FadeImage
        src={playlist.coverUrl}
        className="absolute inset-0 size-full"
      />
      <div className="absolute -inset-x-1 -bottom-1.5 flex flex-col gap-0.5 bg-gradient-to-t from-black/60 to-transparent px-3.5 pt-7 pb-4 backdrop-blur-[18px] [mask-image:linear-gradient(to_bottom,transparent,#000_40%)]">
        <span className="truncate text-lg font-[500]">{playlist.title}</span>
        <span className="truncate text-body font-[500] text-white/70">
          {formatPlaylistMeta(playlist.trackCount, playlist.durationMs, t)}
        </span>
      </div>
      <span className="absolute top-1 left-1 flex size-8 items-center justify-center rounded-control bg-black/20 text-white/90 backdrop-blur-md">
        <PinSolidIcon width={18} height={18} />
      </span>
    </button>
  );
}

export function PinnedPlaylistsModule({
  playlists,
}: {
  playlists: ProfilePlaylist[];
}) {
  return (
    <ModuleCard className="grid grid-cols-2 gap-3 p-2">
      {playlists.slice(0, 4).map((playlist, index, shown) => (
        <PlaylistTile
          key={playlist.id ?? `${playlist.title}-${index}`}
          playlist={playlist}
          wide={shown.length % 2 === 1 && index === shown.length - 1}
        />
      ))}
    </ModuleCard>
  );
}
