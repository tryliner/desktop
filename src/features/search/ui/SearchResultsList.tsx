import { memo, useMemo, useRef } from "react";
import { useVirtualizer } from "@tanstack/react-virtual";
import { preferOfficialAudioTracks } from "@liner/ytmusic";
import SongCardWithMenu from "@/features/player/ui/SongCardWithMenu";
import { useTranslation } from "@/languages";
import { useAudioPrefsStore } from "@/shared/config/audioPrefsStore";
import { ProfileAvatar } from "./ProfileAvatar";

export interface SearchResultsListProps {
  items: any[];
  isArtistSearchFilter: boolean;
  isPlaylistSearchFilter: boolean;
  isUserSearchFilter?: boolean;
  onPlayFromSearch: (track: any) => void;
  onNavigateItem: (item: any) => void;
  onScroll?: () => void;
  maskStyle?: React.CSSProperties;
  partialWarning?: string | null;
  scrollRef?: React.RefObject<HTMLDivElement | null>;
}

export const SearchResultsList = memo(function SearchResultsList({
  items,
  isArtistSearchFilter,
  isPlaylistSearchFilter,
  isUserSearchFilter = false,
  onPlayFromSearch,
  onNavigateItem,
  onScroll,
  maskStyle,
  partialWarning,
  scrollRef,
}: SearchResultsListProps) {
  const { t } = useTranslation();
  const internalRef = useRef<HTMLDivElement>(null);
  const containerRef = scrollRef ?? internalRef;
  const preferOfficialAudio = useAudioPrefsStore(
    (state) => state.preferOfficialAudio,
  );
  const visibleItems = useMemo(
    () => (preferOfficialAudio ? preferOfficialAudioTracks(items) : items),
    [items, preferOfficialAudio],
  );

  // accurate 64px card estimate with 6px gap prevents overlap and restores spacing
  const rowVirtualizer = useVirtualizer({
    count: visibleItems.length,
    getScrollElement: () => containerRef.current,
    estimateSize: () => 64,
    getItemKey: (index) => visibleItems[index]?.id || index,
    gap: 6,
    overscan: 5,
  });

  return (
    <div
      ref={containerRef}
      onScroll={onScroll}
      className="h-full overflow-y-auto px-[14px] pt-[8px] pb-[14px]"
      style={maskStyle}
    >
      <div
        className="relative w-full"
        style={{
          height: `${rowVirtualizer.getTotalSize()}px`,
        }}
      >
        {rowVirtualizer.getVirtualItems().map((virtualRow) => {
          const it = visibleItems[virtualRow.index];
          if (!it) return null;

          const isProfile = isUserSearchFilter || it._type === "profile";
          const isArtist =
            !isProfile &&
            (isArtistSearchFilter ||
              it._type === "artist" ||
              it.followers !== undefined);
          const isAlbumOrPlaylist =
            !isProfile &&
            (isPlaylistSearchFilter ||
              it._type === "playlist" ||
              it._type === "album");

          const trackCount = it.totalTracks ?? it.total_tracks;
          const subtitle = isProfile
            ? it.username && it.displayName
              ? `@${it.username}`
              : it.bio || (it.username ? `@${it.username}` : "")
            : isArtist && it.followers
              ? t("common.followers", { count: it.followers.toLocaleString() })
              : it.isLinerPlaylist
                ? [
                    it.owner || "",
                    trackCount !== undefined
                      ? `${trackCount} ${t("common.tracks")}`
                      : "",
                  ]
                    .filter(Boolean)
                    .join(" · ")
                : isAlbumOrPlaylist && trackCount !== undefined
                  ? `${trackCount} ${t("common.tracks")}`
                  : it.artists || it.artist || it.owner || "";

          const durationMs = it.durationMs ?? it.duration_ms;
          const durationStr = durationMs
            ? `${Math.floor(durationMs / 60000)}:${Math.floor(
                (durationMs % 60000) / 1000,
              )
                .toString()
                .padStart(2, "0")}`
            : "";

          return (
            <div
              key={virtualRow.key}
              ref={rowVirtualizer.measureElement}
              data-index={virtualRow.index}
              style={{
                position: "absolute",
                top: 0,
                left: 0,
                width: "100%",
                transform: `translateY(${virtualRow.start}px)`,
              }}
            >
              {isProfile ? (
                <button
                  type="button"
                  onClick={() => onNavigateItem(it)}
                  className="flex h-[64px] w-full cursor-pointer items-center gap-[12px] rounded-item border-0 bg-transparent px-[8px] text-left transition-colors duration-150 hover:bg-fill-subtle active:scale-[0.99]"
                >
                  <ProfileAvatar
                    displayName={it.displayName}
                    username={it.username}
                    title={it.title || it.name}
                    avatarUrl={it.coverUrl || it.imageUrl}
                  />
                  <div className="flex min-w-0 flex-1 flex-col gap-[2px] leading-tight">
                    <span className="truncate text-title font-[500] text-text-primary">
                      {it.title || it.name || it.displayName || ""}
                    </span>
                    {subtitle ? (
                      <span className="truncate text-body text-text-secondary">
                        {subtitle}
                      </span>
                    ) : null}
                  </div>
                </button>
              ) : (
                <SongCardWithMenu
                  id={it.id}
                  title={it.title || it.name || ""}
                  artistId={it.artistId ?? it.artist_id}
                  artistList={it.artistList}
                  artists={subtitle}
                  coverUrl={it.coverUrl || it.imageUrl || ""}
                  explicit={it.explicit}
                  imageShape={isArtist ? "circle" : "square"}
                  duration={durationStr}
                  durationMs={durationMs}
                  searchType={it._type}
                  showSource={it._type === "track"}
                  totalTracks={trackCount}
                  onPlay={
                    it._type === "track"
                      ? () => onPlayFromSearch(it)
                      : () => onNavigateItem(it)
                  }
                  onNavigate={() => onNavigateItem(it)}
                />
              )}
            </div>
          );
        })}
      </div>
      {partialWarning ? (
        <div className="text-accent-tertiary text-caption px-[8px] py-[6px] mt-[6px]">
          {partialWarning}
        </div>
      ) : null}
    </div>
  );
});

export default SearchResultsList;
