import { PlaylistFill } from "@mingcute/react";
import {
  FloatingDragCard,
  ListPanel,
  ReorderDropPlaceholder,
} from "@/shared/ui";
import { SongCardWithMenu } from "@/features/player";
import { TrackSearchEmpty } from "../model/library";
import { useTranslation } from "@/languages";
import type { Track } from "@/shared/types";
import {
  PLAYLIST_ROW_HEIGHT,
  type PlaylistTrackListState,
} from "../model/usePlaylistTrackList";
import type { PlaylistViewData } from "../model/playlistViewData";
import PlaylistTrackItem from "./PlaylistTrackItem";

interface PlaylistTrackListProps {
  list: PlaylistTrackListState;
  viewData: PlaylistViewData;
  currentTracks: Track[];
  sortedTracks: Track[];
  visibleTracks: { track: Track; index: number }[];
  search: {
    matches: unknown[] | null;
    activeQuery: string;
    setQuery: (query: string) => void;
  };
  isFiltering: boolean;
  isSorted: boolean;
  isLikesMode: boolean;
  canEdit: boolean;
  decodedId: string | null;
}

export function PlaylistTrackList({
  list,
  viewData,
  currentTracks,
  sortedTracks,
  visibleTracks,
  search,
  isFiltering,
  isSorted,
  isLikesMode,
  canEdit,
  decodedId,
}: PlaylistTrackListProps) {
  const { t } = useTranslation();
  const {
    isDragging,
    dragIndex,
    dropIndex,
    draggedItem,
    pointerPos,
    grabOffset,
    itemWidth,
    handleCardGrab,
    trackListContainerRef,
    listScrollMargin,
    rowVirtualizer,
  } = list;

  return (
    <ListPanel className="mt-0">
      {currentTracks.length === 0 ? (
        <div className="flex min-h-[50vh] flex-col items-center justify-center gap-[12px] text-center">
          <PlaylistFill size={40} className="text-border-alpha-33" />
          <div className="flex flex-col gap-[4px]">
            <p className="m-0 text-title font-[500] text-text-primary">
              {t("playlist.empty_title")}
            </p>
            <p className="m-0 text-body text-text-tertiary">
              {t("playlist.empty_subtitle")}
            </p>
          </div>
        </div>
      ) : search.matches && search.matches.length === 0 ? (
        <TrackSearchEmpty
          query={search.activeQuery}
          onClear={() => search.setQuery("")}
        />
      ) : (
        <div
          ref={trackListContainerRef}
          className="relative"
          style={{
            height: `${rowVirtualizer.getTotalSize()}px`,
          }}
        >
          {isDragging && dropIndex !== null && (
            <div
              style={{
                position: "absolute",
                top: 0,
                left: 0,
                width: "100%",
                height: `${PLAYLIST_ROW_HEIGHT}px`,
                transform: `translateY(${dropIndex * PLAYLIST_ROW_HEIGHT}px)`,
                transition: "transform 180ms cubic-bezier(0.2, 0, 0, 1)",
                pointerEvents: "none",
                zIndex: 0,
              }}
              className="px-0 py-[2px]"
            >
              <ReorderDropPlaceholder />
            </div>
          )}

          {rowVirtualizer.getVirtualItems().map((virtualRow) => {
            const entry = visibleTracks[virtualRow.index];
            if (!entry) return null;
            const { track, index } = entry;

            const isThisDragged = isDragging && index === dragIndex;

            let shiftY = 0;
            if (
              isDragging &&
              dragIndex !== null &&
              dropIndex !== null &&
              index !== dragIndex
            ) {
              if (dragIndex < dropIndex) {
                if (index > dragIndex && index <= dropIndex)
                  shiftY = -PLAYLIST_ROW_HEIGHT;
              } else if (dragIndex > dropIndex) {
                if (index >= dropIndex && index < dragIndex)
                  shiftY = PLAYLIST_ROW_HEIGHT;
              }
            }

            const canReorder = Boolean(
              canEdit &&
              decodedId &&
              track.playlistItemId &&
              !isFiltering &&
              !isSorted,
            );

            return (
              <PlaylistTrackItem
                key={track.playlistItemId ?? `${track.id}-${index}`}
                track={track}
                playlistId={isLikesMode ? undefined : (decodedId ?? undefined)}
                editable={canEdit}
                playlistTitle={viewData.title}
                playlistCoverUrl={viewData.coverUrl}
                allTracks={sortedTracks}
                showReorderHandle={canReorder}
                highlight={search.activeQuery || undefined}
                onGrabStart={
                  canReorder && !isDragging
                    ? (e) => handleCardGrab(index, track, e)
                    : undefined
                }
                style={{
                  position: "absolute",
                  top: 0,
                  left: 0,
                  width: "100%",
                  height: `${virtualRow.size}px`,
                  transform: `translateY(${virtualRow.start - listScrollMargin + shiftY}px)`,
                  transition: isDragging
                    ? "transform 180ms cubic-bezier(0.2, 0, 0, 1)"
                    : undefined,
                  opacity: isThisDragged ? 0 : 1,
                  zIndex: 1,
                }}
              />
            );
          })}
        </div>
      )}

      {isDragging && draggedItem && (
        <FloatingDragCard
          x={pointerPos.x}
          y={pointerPos.y}
          offsetX={grabOffset.x}
          offsetY={grabOffset.y}
          width={itemWidth}
        >
          <SongCardWithMenu
            id={draggedItem.id}
            title={draggedItem.title}
            artists={draggedItem.artists}
            artistId={draggedItem.artistId}
            artistList={draggedItem.artistList}
            coverUrl={draggedItem.coverUrl || viewData.coverUrl}
            playlistId={canEdit ? (decodedId ?? undefined) : undefined}
            playlistItemId={draggedItem.playlistItemId}
            playlistTitle={viewData.title}
            duration={
              draggedItem.durationMs
                ? `${Math.floor(draggedItem.durationMs / 60000)}:${String(
                    Math.floor((draggedItem.durationMs % 60000) / 1000),
                  ).padStart(2, "0")}`
                : undefined
            }
            durationMs={draggedItem.durationMs}
            explicit={draggedItem.explicit}
            className="bg-transparent"
          />
        </FloatingDragCard>
      )}
    </ListPanel>
  );
}
