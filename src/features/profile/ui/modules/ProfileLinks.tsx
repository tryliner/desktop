import {
  createContext,
  useCallback,
  useContext,
  useState,
  type HTMLAttributes,
  type MouseEvent,
  type ReactNode,
} from "react";
import ArtistLink from "@/features/artist/ui/ArtistLink";
import { prefetchCollection } from "@/features/collection/hooks/useCollection";
import { openRelease } from "@/features/collection/lib/openRelease";
import {
  collectionPath,
  collectionPreviewState,
} from "@/features/collection/lib/collectionPreview";
import { playerEngine, useSongMenuItems } from "@/features/player";
import { useStableNavigate } from "@/shared/hooks/useStableNavigate";
import { cn } from "@/shared/lib";
import { CardMenu } from "./CardMenu";
import type {
  ProfileAlbum,
  ProfileArtist,
  ProfilePlaylist,
  ProfileTrack,
} from "../../model/types";

export const PRESSABLE_ROW =
  "cursor-pointer transition-colors duration-150 hover:bg-fill";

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

export function useTrackContextMenu(track: ProfileTrack) {
  const playable = track.playable;
  const onLeave = useContext(LeaveProfileContext);
  const items = useSongMenuItems({
    id: playable?.id,
    title: playable?.title ?? track.title,
    artists: playable?.artists ?? track.artist,
    artistId: playable?.artistId,
    artistList: playable?.artistList,
    albumId: playable?.album?.id,
    albumTitle: playable?.album?.title,
    coverUrl: playable?.coverUrl ?? track.coverUrl ?? "",
    durationMs: playable?.durationMs,
    searchType: "track",
    onBeforeNavigate: onLeave,
  });
  const [position, setPosition] = useState<{ x: number; y: number } | null>(
    null,
  );
  const onContextMenu = useCallback(
    (event: MouseEvent) => {
      if (!playable || items.length === 0) return;
      event.preventDefault();
      event.stopPropagation();
      setPosition({ x: event.clientX, y: event.clientY });
    },
    [playable, items.length],
  );
  const close = useCallback(() => setPosition(null), []);
  const menu = playable ? (
    <span className="hidden" aria-hidden>
      <CardMenu items={items} position={position} onClose={close} />
    </span>
  ) : null;
  return { open: position !== null, onContextMenu, menu };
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

export function useOpenAlbumProps(
  album: ProfileAlbum,
): (PressableProps & { onPointerDown?: () => void }) | null {
  const navigate = useStableNavigate();
  const onLeave = useContext(LeaveProfileContext);
  const albumId = album.id;
  if (!albumId) return null;
  return {
    ...pressable(() => {
      void openRelease(albumId, () => {
        onLeave?.();
        navigate(collectionPath("album", albumId), {
          state: collectionPreviewState({
            coverUrl: album.coverUrl,
            title: album.title,
            subtitle: album.artist,
          }),
        });
      });
    }),
    onPointerDown: () => prefetchCollection("album", albumId),
  };
}

export function useOpenPlaylist(
  playlist: ProfilePlaylist,
): (() => void) | null {
  const navigate = useStableNavigate();
  const onLeave = useContext(LeaveProfileContext);
  const playlistId = playlist.id;
  if (!playlistId) return null;
  return () => {
    onLeave?.();
    navigate(`/library/playlist?id=${encodeURIComponent(playlistId)}`);
  };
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
