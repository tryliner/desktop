import { memo, useCallback, useRef, useState } from "react";
import { AddFill, PlayFill, Refresh1Line } from "@mingcute/react";
import { useStableNavigate } from "@/shared/hooks/useStableNavigate";
import {
  collectionPath,
  collectionPreviewState,
} from "@/features/collection/lib/collectionPreview";
import { prefetchCollection } from "@/features/collection/hooks/useCollection";
import { playerEngine } from "@/features/player";
import { usePlayerStore } from "@/features/player/store/playerStore";
import { ScrollableText, useToast } from "@/shared/ui";
import DropdownMenu, { type DropdownMenuItem } from "@/shared/ui/DropdownMenu";
import ScrollableRow from "@/shared/ui/ScrollableRow";
import { useTranslation } from "@/languages";
import SectionHeading from "@/features/home/ui/SectionHeading";
import {
  nextSeedIdForDiscover,
  type DiscoverPlaylistCardItem,
} from "../data/catalog";
import { loadDiscoverPlaylist } from "../lib/discoverGenerator";
import DiscoverCover from "./DiscoverCover";

export interface DiscoverPlaylistsSectionProps {
  title: string;
  subtitle?: string;
  badge?: React.ReactNode;
  items: DiscoverPlaylistCardItem[];
  headingMarginTop?: string;
}

function DiscoverPlaylistCard({ item }: { item: DiscoverPlaylistCardItem }) {
  const { t } = useTranslation();
  const { toast } = useToast();
  const navigate = useStableNavigate();
  const trackDoubleClickBehavior = usePlayerStore(
    (state) => state.trackDoubleClickBehavior,
  );
  const [hovered, setHovered] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [menuPosition, setMenuPosition] = useState<{
    x: number;
    y: number;
  } | null>(null);
  const clickTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const openPlaylist = useCallback(
    (targetId: string) => {
      navigate(
        collectionPath("playlist", targetId),
        collectionPreviewState({
          title: item.title,
          subtitle: item.subtitle,
        }),
      );
    },
    [item.subtitle, item.title, navigate],
  );

  const handlePlay = useCallback(async () => {
    try {
      const generated = await loadDiscoverPlaylist(item.id);
      if (generated.tracks.length === 0) return;
      void playerEngine.playTrack(
        generated.tracks[0],
        generated.tracks,
        generated.title,
        generated.coverUrl || generated.tracks[0].coverUrl,
      );
    } catch {
      openPlaylist(item.id);
    }
  }, [item.id, openPlaylist]);

  const handleAddQueue = useCallback(async () => {
    try {
      const generated = await loadDiscoverPlaylist(item.id);
      if (generated.tracks.length === 0) return;
      for (const track of generated.tracks) {
        playerEngine.addToQueue(track);
      }
      toast(t("common.added_to_queue"), "checkmark", {
        description: `${generated.title} (${generated.tracks.length} ${t("library.tracks")})`,
      });
    } catch {
      // ignore failed background queue
    }
  }, [item.id, t, toast]);

  const handleRollNew = useCallback(() => {
    const nextId = nextSeedIdForDiscover(item.id);
    openPlaylist(nextId ?? item.id);
  }, [item.id, openPlaylist]);

  const menuItems: DropdownMenuItem[] = [
    {
      id: "play",
      label: t("artist.play"),
      icon: <PlayFill size={16} />,
      onClick: () => {
        void handlePlay();
      },
    },
    {
      id: "add_to_queue",
      label: t("artist.add_to_queue"),
      icon: <AddFill size={16} />,
      onClick: () => {
        void handleAddQueue();
      },
    },
    ...(item.canRegenerate
      ? [
          {
            id: "roll_new_mix",
            label: t("discover.new_mix") || "New random mix",
            icon: <Refresh1Line size={16} />,
            onClick: handleRollNew,
          },
        ]
      : []),
  ];

  const handleContextMenu = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setMenuPosition({ x: e.clientX, y: e.clientY });
    setMenuOpen(true);
  }, []);

  const handleClick = (e: React.MouseEvent) => {
    const detail = (e as React.MouseEvent<HTMLDivElement>).detail;
    if (detail >= 2) {
      if (clickTimerRef.current) {
        clearTimeout(clickTimerRef.current);
        clickTimerRef.current = null;
      }
      if (trackDoubleClickBehavior === "queue") {
        void handleAddQueue();
      } else {
        void handlePlay();
      }
      return;
    }
    clickTimerRef.current = setTimeout(() => {
      clickTimerRef.current = null;
      openPlaylist(item.id);
    }, 200);
  };

  return (
    <div
      className="group flex-shrink-0 w-[175px] cursor-pointer select-none"
      onPointerDown={() => prefetchCollection("playlist", item.id)}
      onClick={handleClick}
      onContextMenu={handleContextMenu}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      <DiscoverCover
        meta={item.cover}
        className="transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:brightness-[1.08] group-active:scale-[0.98]"
      />

      <div className="mt-[8px] flex flex-col">
        <span className="truncate text-label font-[500] text-text-primary">
          {item.title}
        </span>
        <ScrollableText
          text={item.subtitle}
          isParentHovered={hovered}
          className="text-body text-text-tertiary"
          fadeColorClass="from-bg-primary"
        />
      </div>

      <DropdownMenu
        trigger={<span />}
        items={menuItems}
        open={menuOpen}
        onOpenChange={(isOpen) => {
          setMenuOpen(isOpen);
          if (!isOpen) setMenuPosition(null);
        }}
        position={menuPosition}
      />
    </div>
  );
}

function DiscoverPlaylistsSection({
  title,
  subtitle,
  badge,
  items,
  headingMarginTop = "mt-[22px]",
}: DiscoverPlaylistsSectionProps) {
  if (items.length === 0) return null;

  return (
    <div className="flex flex-col">
      <SectionHeading
        title={title}
        subtitle={subtitle}
        badge={badge}
        marginTop={headingMarginTop}
      />

      <ScrollableRow className="flex gap-[28px] px-[24px] mt-[12px] overflow-x-auto pb-[2px]">
        {items.map((item) => (
          <DiscoverPlaylistCard key={item.id} item={item} />
        ))}
      </ScrollableRow>
    </div>
  );
}

export default memo(DiscoverPlaylistsSection);
