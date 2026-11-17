import {
  createContext,
  useContext,
  type HTMLAttributes,
  type ReactNode,
} from "react";
import ArtistLink from "@/features/artist/ui/ArtistLink";
import { playerEngine } from "@/features/player";
import { useStableNavigate } from "@/shared/hooks/useStableNavigate";
import { cn } from "@/shared/lib";
import type { ProfileArtist, ProfileTrack } from "../../model/types";

export const PRESSABLE_ROW =
  "cursor-pointer transition-colors duration-150 hover:bg-fill-strong";

const LeaveProfileContext = createContext<(() => void) | undefined>(undefined);

export function LeaveProfileProvider({
  onLeave,
  children,
}: {
  onLeave?: () => void;
  children: ReactNode;
}) {
  return (
    <LeaveProfileContext.Provider value={onLeave}>
      {children}
    </LeaveProfileContext.Provider>
  );
}

type PressableProps = Pick<
  HTMLAttributes<HTMLElement>,
  "role" | "tabIndex" | "onClick" | "onKeyDown"
>;

function pressable(onPress: () => void): PressableProps {
  return {
    role: "button",
    tabIndex: 0,
    onClick: onPress,
    onKeyDown: (event) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        onPress();
      }
    },
  };
}

export function playTrackProps(
  track: ProfileTrack,
  queue?: ProfileTrack[],
): PressableProps | null {
  const playable = track.playable;
  if (!playable) return null;
  return pressable(() => {
    const tracks = (queue ?? [track]).flatMap((item) => item.playable ?? []);
    void playerEngine.playTrack(playable, tracks, null);
  });
}

export function useOpenArtistProps(
  artist: ProfileArtist,
): PressableProps | null {
  const navigate = useStableNavigate();
  const onLeave = useContext(LeaveProfileContext);
  const artistId = artist.id;
  if (!artistId) return null;
  return pressable(() => {
    onLeave?.();
    navigate(`/artist?id=${encodeURIComponent(artistId)}`);
  });
}

export function TrackArtistsLink({
  track,
  className,
}: {
  track: ProfileTrack;
  className?: string;
}) {
  const onLeave = useContext(LeaveProfileContext);
  const artists = track.playable?.artistList;
  if (!artists?.length) {
    return <span className={cn("truncate", className)}>{track.artist}</span>;
  }
  return (
    <ArtistLink
      artistList={artists}
      onNavigate={onLeave}
      className={className}
    />
  );
}
