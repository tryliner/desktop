import { useState, useCallback } from "react";
import PlayIcon from "@/shared/ui/PlayIcon";
import { useStableNavigate } from "@/shared/hooks/useStableNavigate";
import { playerEngine, usePlayerStore } from "@/features/player";
import { collectionPreviewState } from "@/features/collection/lib/collectionPreview";
import { useToast } from "@/shared/ui";
import { useTranslation } from "@/languages";
import type { DropdownMenuItem } from "@/shared/ui/DropdownMenu";
import { primeMixCollection, type DailyMix } from "./useDailyMixes";
import { AddFill } from "@mingcute/react";

export function useDailyMixActions(mix: DailyMix) {
  const { t } = useTranslation();
  const { toast } = useToast();
  const locked = usePlayerStore((state) => state.transportLocked);
  const navigate = useStableNavigate();
  const [menuOpen, setMenuOpen] = useState(false);
  const [menuPosition, setMenuPosition] = useState<{
    x: number;
    y: number;
  } | null>(null);

  const handlePlay = useCallback(() => {
    if (mix.tracks.length === 0) return;
    const firstTrack = mix.tracks[0];
    if (!firstTrack) return;
    void playerEngine.playTrack(
      firstTrack,
      mix.tracks,
      mix.title,
      mix.coverUrl || firstTrack.coverUrl,
    );
  }, [mix]);

  const handleAddQueue = useCallback(() => {
    if (mix.tracks.length === 0) return;
    for (const track of mix.tracks) {
      playerEngine.addToQueue({
        id: track.id,
        title: track.title,
        artists: track.artists,
        artistId: track.artistId,
        artistList: track.artistList,
        coverUrl: track.coverUrl,
        durationMs: track.durationMs,
        playCount: track.playCount ?? 0,
      });
    }
    toast(t("common.added_to_queue"), "checkmark", {
      description: `${mix.title} (${mix.trackCount} ${t("library.tracks")})`,
    });
  }, [mix, toast, t]);

  const menuItems: DropdownMenuItem[] = [
    {
      id: "play",
      label: t("artist.play"),
      icon: <PlayIcon size={16} />,
      disabled: locked,
      onClick: handlePlay,
    },
    {
      id: "add_to_queue",
      label: t("artist.add_to_queue"),
      icon: <AddFill size={16} />,
      disabled: locked,
      onClick: handleAddQueue,
    },
  ];

  const handleContextMenu = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setMenuPosition({ x: e.clientX, y: e.clientY });
    setMenuOpen(true);
  }, []);

  const handleClick = useCallback(() => {
    primeMixCollection(mix);
    navigate(
      `/collection?type=playlist&id=${encodeURIComponent(mix.id)}`,
      collectionPreviewState({
        coverUrl: mix.coverUrl,
        title: mix.title,
        subtitle: mix.clusterArtists.join(", "),
      }),
    );
  }, [mix, navigate]);

  return {
    menuItems,
    menuOpen,
    setMenuOpen,
    menuPosition,
    setMenuPosition,
    handleContextMenu,
    handleClick,
  };
}
