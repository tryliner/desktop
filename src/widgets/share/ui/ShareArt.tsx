import { useState, type ComponentType, type SVGProps } from "react";
import MicIcon from "~icons/ph/microphone-stage-fill";
import NoteIcon from "~icons/ph/music-note-fill";
import PlaylistIcon from "~icons/ph/playlist-fill";
import UserIcon from "~icons/ph/user-fill";
import DiscIcon from "~icons/ph/vinyl-record-fill";
import { cn } from "@/shared/lib";
import type { ShareEntityType } from "@/shared/utils/share";

const ICONS: Record<ShareEntityType, ComponentType<SVGProps<SVGSVGElement>>> = {
  track: NoteIcon,
  album: DiscIcon,
  playlist: PlaylistIcon,
  artist: MicIcon,
  profile: UserIcon,
};

export function ShareArt({
  kind,
  artworkUrl,
  size,
  radius,
}: {
  kind: ShareEntityType;
  artworkUrl?: string | null;
  size: number;
  radius: number;
}) {
  const [loaded, setLoaded] = useState(false);
  const Icon = ICONS[kind];
  return (
    <span
      className="relative flex shrink-0 items-center justify-center overflow-hidden bg-fill text-text-tertiary"
      style={{
        width: size,
        height: size,
        borderRadius: kind === "artist" ? size / 2 : radius,
      }}
    >
      <Icon width={size * 0.42} height={size * 0.42} />
      {artworkUrl ? (
        <img
          src={artworkUrl}
          alt=""
          draggable={false}
          onLoad={() => setLoaded(true)}
          className={cn(
            "absolute inset-0 h-full w-full object-cover transition-opacity duration-200",
            loaded ? "opacity-100" : "opacity-0",
          )}
        />
      ) : null}
    </span>
  );
}
