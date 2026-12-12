import { Suspense, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import PlayIcon from "@/shared/ui/PlayIcon";
import {
  HERO_SUBTITLE_CLASS,
  HeroMeta,
  HERO_BUTTON_CLASS,
  HERO_GLASS_BUTTON_CLASS,
  HERO_GLASS_CLASS,
  overlayScrollbar,
} from "@/shared/ui";
import { isSavedTrack } from "@/shared/media/saved";
import { ShareForwardLine } from "@mingcute/react";
import { LuImagePlus, LuShuffle, LuPlus, LuArrowUpRight } from "react-icons/lu";
import Button from "@/shared/ui/Button";
import { refreshLibrary } from "@/shared/cache/libraryCache";
import { useTranslation } from "@/languages";
import { CoverBanner, BANNER_TITLE_CLASS } from "@/entities/cover";
import { api } from "@/shared/api";
import PlaylistPageSkeleton from "./PlaylistPageSkeleton";
import { PlaylistHeroCover } from "./PlaylistHeroCover";
import { PlaylistMoreMenu } from "./PlaylistMoreMenu";
import { PlaylistTrackList } from "./PlaylistTrackList";
import { AddToQueueButton } from "./AddToQueueButton";
import {
  PlaylistByline,
  TrackSearchField,
  TrackSortMenu,
} from "../model/library";
import { reloadLikedTracks } from "@/shared/library/useLikedTracks";
import { useSavedTracksStore } from "@/shared/library/saved/store/savedTracksStore";
import { useCaretFocus } from "../model/useCaretFocus";
import { usePlaylistAccess } from "../model/usePlaylistAccess";
import { usePlaylistPlayback } from "../model/usePlaylistPlayback";
import { usePlaylistReveal } from "../model/usePlaylistReveal";
import { usePlaylistSource } from "../model/usePlaylistSource";
import { usePlaylistTrackList } from "../model/usePlaylistTrackList";
import { usePlaylistTracks } from "../model/usePlaylistTracks";

function LibraryPlaylistContent() {
  const [searchParams] = useSearchParams();
  const id = searchParams.get("id");
  const saveLikedEnabled = useSavedTracksStore((state) => state.enabled);
  useSavedTracksStore((state) => state.records);
  const scrollRef = useRef<HTMLDivElement>(null);
  const { t } = useTranslation();

  const [isEditingTitle, setIsEditingTitle] = useState(false);
  const [isEditingDescription, setIsEditingDescription] = useState(false);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const descriptionRef = useRef<HTMLParagraphElement>(null);

  const {
    isLikesMode,
    decodedId,
    currentUser,
    likesOwnerName,
    playlistDetail,
    playlistList,
    summary,
    viewData,
    preview,
    likesCover,
    loadFailed,
    isLoading,
  } = usePlaylistSource(id);

  useCaretFocus(isEditingTitle, titleRef);
  useCaretFocus(isEditingDescription, descriptionRef);

  const {
    currentTracks,
    setOptimisticTracks,
    sort,
    sortedTracks,
    isSorted,
    search,
    isFiltering,
    visibleTracks,
  } = usePlaylistTracks(viewData, id, decodedId, scrollRef);

  const { handleSearchSubmit, handlePlayAll, handleShufflePlay } =
    usePlaylistPlayback({
      decodedId,
      viewData,
      sortedTracks,
      firstMatch: search.matches?.[0]?.track,
    });

  const {
    isPublic,
    canEdit,
    isVisitor,
    cover,
    hasCustomCover,
    savedCopy,
    originalAuthor,
    isCopying,
    saveLabel,
    changeVisibility,
    handleSaveOrOpen,
    handleShare,
  } = usePlaylistAccess({
    decodedId,
    isLikesMode,
    currentUserId: currentUser?.id,
    playlistDetail,
    playlistList,
    summary,
    viewData,
  });

  const trackList = usePlaylistTrackList({
    scrollRef,
    viewData,
    decodedId,
    canEdit,
    currentTracks,
    visibleTracks,
    hasNoMatches: Boolean(search.matches && search.matches.length === 0),
    setOptimisticTracks,
  });

  const {
    isReady,
    skeletonExited,
    setSkeletonExited,
    contentLayerRef,
    swapsInPlace,
  } = usePlaylistReveal({
    id,
    isLoading,
    viewData,
    preview,
    visibleTracks,
    rowVirtualizer: trackList.rowVirtualizer,
  });

  if (!isLoading && loadFailed) {
    return (
      <div className="h-full w-full bg-transparent flex flex-col items-center justify-center gap-[6px] px-[24px] text-center">
        <span className="text-title font-[600] text-text-primary">
          {t(
            isLikesMode ? "playlist.likes_load_failed" : "playlist.load_failed",
          )}
        </span>
        <span className="text-body text-text-secondary">
          {t("playlist.load_failed_desc")}
        </span>
        {isLikesMode ? (
          <Button
            variant="secondary"
            onClick={() => void reloadLikedTracks()}
            className="mt-[10px] !h-[36px] !rounded-[10px] !border-0 px-[16px]"
          >
            {t("offline.try_again")}
          </Button>
        ) : null}
      </div>
    );
  }

  if (!isLoading && !viewData) {
    return (
      <div className="h-full w-full bg-transparent flex items-center justify-center">
        <span className="text-text-secondary">
          {isLikesMode ? t("playlist.likes_empty") : t("playlist.not_found")}
        </span>
      </div>
    );
  }

  return (
    <div className="relative h-full w-full overflow-hidden bg-transparent">
      {cover.elements}
      <div className="relative z-1 grid grid-cols-1 w-full h-full min-h-0 overflow-hidden">
        {viewData && (
          <div
            className={`col-start-1 row-start-1 w-full h-full min-h-0 overflow-hidden ${
              swapsInPlace
                ? "relative z-20 transition-opacity duration-[180ms] ease-out"
                : "transition-opacity duration-200 ease-out"
            } ${isReady ? "opacity-100" : "opacity-0 pointer-events-none"}`}
            ref={contentLayerRef}
            onTransitionEnd={(event) => {
              if (
                swapsInPlace &&
                isReady &&
                event.target === event.currentTarget
              )
                setSkeletonExited(true);
            }}
          >
            <div
              ref={scrollRef}
              data-no-window-drag
              {...overlayScrollbar(sortedTracks.length)}
              className="relative z-10 flex flex-col h-full w-full min-h-0 overflow-y-auto overflow-x-hidden overscroll-contain box-border pb-(--page-inset-bottom)"
              style={{ willChange: "scroll-position" }}
            >
              <div className="shrink-0" data-no-window-drag>
                <CoverBanner
                  colorSource={
                    isLikesMode
                      ? likesCover
                      : (viewData.coverUrls[0] ??
                        (viewData.coverUrl || undefined))
                  }
                  artwork={
                    <div
                      className="absolute inset-0"
                      {...(canEdit ? cover.dropProps : {})}
                    >
                      <PlaylistHeroCover
                        urls={viewData.coverUrls}
                        title={viewData.title}
                        likesCover={isLikesMode ? likesCover : undefined}
                      />
                      {canEdit && (
                        <button
                          type="button"
                          onClick={cover.pick}
                          aria-label={t("playlist.cover.change")}
                          className={`absolute inset-0 flex cursor-pointer flex-col items-center justify-center gap-[8px] bg-black/50 text-white outline-none transition-opacity duration-200 ease-out hover:opacity-100 focus-visible:opacity-100 ${cover.busy ? "opacity-100" : "opacity-0"}`}
                        >
                          {cover.busy ? (
                            <span
                              aria-hidden
                              className="inline-block h-[22px] w-[22px] rounded-full border-[2px] border-current border-t-transparent animate-spin"
                            />
                          ) : (
                            <>
                              <LuImagePlus size={24} />
                              <span className="text-label font-[500]">
                                {t("playlist.cover.change")}
                              </span>
                            </>
                          )}
                        </button>
                      )}
                    </div>
                  }
                  title={
                    <h1
                      ref={titleRef}
                      className={`${BANNER_TITLE_CLASS} ${
                        canEdit
                          ? "cursor-text outline-none transition-colors"
                          : ""
                      } ${isEditingTitle ? "bg-border-alpha-14 rounded-[4px] -ml-[4px] px-[4px]" : ""}`}
                      contentEditable={canEdit && isEditingTitle}
                      suppressContentEditableWarning
                      onBlur={(e) => {
                        if (!isEditingTitle) return;
                        const title = e.currentTarget.textContent?.trim();
                        if (title && decodedId && title !== viewData.title) {
                          void api
                            .updatePlaylist(decodedId, { title })
                            .then(refreshLibrary);
                        }
                        setIsEditingTitle(false);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          e.currentTarget.blur();
                        }
                        if (e.key === "Escape") {
                          e.currentTarget.textContent = viewData.title;
                          e.currentTarget.blur();
                          setIsEditingTitle(false);
                        }
                      }}
                      onClick={() => {
                        if (canEdit) setIsEditingTitle(true);
                      }}
                    >
                      {viewData.title}
                    </h1>
                  }
                  byline={
                    isVisitor && playlistDetail ? (
                      <PlaylistByline
                        person={playlistDetail.author ?? playlistDetail.owner}
                      />
                    ) : originalAuthor ? (
                      <PlaylistByline
                        person={originalAuthor}
                        prefix={t("playlist.originally_by")}
                      />
                    ) : undefined
                  }
                  subtitle={
                    isLikesMode ? (
                      likesOwnerName ? (
                        <p className={HERO_SUBTITLE_CLASS}>{likesOwnerName}</p>
                      ) : undefined
                    ) : !canEdit ? (
                      viewData.bio ? (
                        <p className={HERO_SUBTITLE_CLASS}>{viewData.bio}</p>
                      ) : undefined
                    ) : viewData.bio || isEditingDescription ? (
                      <p
                        ref={descriptionRef}
                        className={`${HERO_SUBTITLE_CLASS} cursor-text outline-none transition-colors empty:min-h-[21px] ${
                          isEditingDescription
                            ? "bg-border-alpha-14 rounded-[4px] -ml-[4px] px-[4px]"
                            : ""
                        }`}
                        contentEditable={isEditingDescription}
                        suppressContentEditableWarning
                        onBlur={(e) => {
                          if (!isEditingDescription) return;
                          const next =
                            e.currentTarget.textContent?.trim() ?? "";
                          if (decodedId && next !== viewData.bio) {
                            void api
                              .updatePlaylist(decodedId, { description: next })
                              .then(refreshLibrary);
                          }
                          setIsEditingDescription(false);
                        }}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            e.currentTarget.blur();
                          }
                          if (e.key === "Escape") {
                            e.currentTarget.textContent = viewData.bio;
                            e.currentTarget.blur();
                            setIsEditingDescription(false);
                          }
                        }}
                        onClick={() => setIsEditingDescription(true)}
                      >
                        {viewData.bio}
                      </p>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setIsEditingDescription(true)}
                        className="cursor-pointer border-0 bg-transparent p-0 text-left text-body font-[400] text-text-tertiary transition-colors hover:text-text-primary"
                      >
                        {t("common.add_description")}
                      </button>
                    )
                  }
                  meta={
                    <HeroMeta
                      items={[
                        viewData.countLabel,
                        (() => {
                          const totalMs =
                            viewData.durationMs ??
                            viewData.tracks.reduce(
                              (acc, t) => acc + (t.durationMs || 0),
                              0,
                            );
                          const totalMins = Math.floor(totalMs / 60000);
                          if (totalMins > 60) {
                            return `${Math.floor(totalMins / 60)} ${t("playlist.hr")} ${totalMins % 60} ${t("playlist.min")}`;
                          }
                          const totalSecs = Math.floor(
                            (totalMs % 60000) / 1000,
                          );
                          return `${totalMins} ${t("playlist.min")} ${totalSecs} ${t("playlist.sec")}`;
                        })(),
                        isLikesMode &&
                          saveLikedEnabled &&
                          viewData.tracks.length > 0 &&
                          t("library.saved_count", {
                            saved: viewData.tracks.filter((track) =>
                              isSavedTrack(track.id),
                            ).length,
                            total: viewData.tracks.length,
                          }),
                      ]}
                    />
                  }
                  actions={
                    <>
                      <Button
                        variant="primary"
                        onClick={handlePlayAll}
                        disabled={currentTracks.length === 0}
                        className={`${HERO_BUTTON_CLASS} px-[22px]`}
                      >
                        <PlayIcon size={16} />
                        <span>{t("common.play_all")}</span>
                      </Button>
                      <Button
                        variant="secondary"
                        onClick={handleShufflePlay}
                        disabled={currentTracks.length === 0}
                        className={`${HERO_BUTTON_CLASS} ${HERO_GLASS_BUTTON_CLASS} !w-[52px] !p-0 text-text-primary`}
                        title={t("common.shuffle")}
                      >
                        <LuShuffle size={18} />
                      </Button>
                      {isVisitor && (
                        <Button
                          variant="secondary"
                          onClick={handleSaveOrOpen}
                          disabled={isCopying}
                          className={`${HERO_BUTTON_CLASS} ${HERO_GLASS_BUTTON_CLASS} px-[18px] text-text-primary`}
                        >
                          {savedCopy ? (
                            <LuArrowUpRight size={16} />
                          ) : (
                            <LuPlus size={16} />
                          )}
                          <span className="truncate">{saveLabel}</span>
                        </Button>
                      )}
                    </>
                  }
                  trailingActions={
                    <>
                      <TrackSearchField
                        search={search}
                        totalCount={currentTracks.length}
                        placeholder={t("track_search.placeholder_playlist")}
                        onSubmit={handleSearchSubmit}
                        className={HERO_GLASS_CLASS}
                      />
                      <AddToQueueButton
                        tracks={sortedTracks}
                        title={viewData.title}
                        disabled={currentTracks.length === 0}
                        className={`${HERO_BUTTON_CLASS} ${HERO_GLASS_BUTTON_CLASS} px-[22px] ${
                          !isLikesMode ? "[&>*]:-translate-x-px" : ""
                        }`}
                      />
                      <TrackSortMenu
                        sort={sort}
                        disabled={currentTracks.length < 2}
                      />
                      {isVisitor && (
                        <Button
                          variant="secondary"
                          onClick={handleShare}
                          className={`${HERO_BUTTON_CLASS} ${HERO_GLASS_BUTTON_CLASS} !w-[52px] !p-0 text-text-primary`}
                          title={t("common.share")}
                        >
                          <ShareForwardLine size={18} />
                        </Button>
                      )}
                      {canEdit && (
                        <PlaylistMoreMenu
                          decodedId={decodedId}
                          playlistTitle={viewData.title}
                          playlistCoverUrl={viewData.coverUrl}
                          isPublic={isPublic}
                          hasCustomCover={hasCustomCover}
                          cover={cover}
                          onRename={() => setIsEditingTitle(true)}
                          onEditDescription={() =>
                            setIsEditingDescription(true)
                          }
                          onShare={handleShare}
                          onChangeVisibility={changeVisibility}
                        />
                      )}
                    </>
                  }
                />
              </div>

              <PlaylistTrackList
                list={trackList}
                viewData={viewData}
                currentTracks={currentTracks}
                sortedTracks={sortedTracks}
                visibleTracks={visibleTracks}
                search={search}
                isFiltering={isFiltering}
                isSorted={isSorted}
                isLikesMode={isLikesMode}
                canEdit={canEdit}
                decodedId={decodedId}
              />
            </div>
          </div>
        )}

        {!skeletonExited && (
          <div
            className={`col-start-1 row-start-1 w-full h-full overflow-hidden pointer-events-none ${
              swapsInPlace
                ? "z-0"
                : `z-10 transition-opacity duration-200 ease-out ${
                    isReady ? "opacity-0" : "opacity-100"
                  }`
            }`}
            onTransitionEnd={(event) => {
              if (event.target === event.currentTarget) setSkeletonExited(true);
            }}
          >
            <PlaylistPageSkeleton
              colorSource={isLikesMode ? likesCover : preview?.coverUrls[0]}
              artwork={
                preview ? (
                  <PlaylistHeroCover
                    urls={preview.coverUrls}
                    title={preview.title}
                    likesCover={isLikesMode ? likesCover : undefined}
                  />
                ) : undefined
              }
              title={preview?.title}
              subtitle={preview?.subtitle}
            />
          </div>
        )}
      </div>
    </div>
  );
}

export default function LibraryPlaylistPage() {
  return (
    <Suspense fallback={<PlaylistPageSkeleton />}>
      <LibraryPlaylistContent />
    </Suspense>
  );
}
