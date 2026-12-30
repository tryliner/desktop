import { useState, useEffect } from "react";
import PopularTracksSection from "@/features/home/ui/PopularTracksSection";
import DailyMixesSection from "@/features/home/ui/DailyMixesSection";
import MyWaveHero, { MyWaveBackdrop } from "@/features/home/ui/MyWaveHero";
import { WrappedEntry } from "@/features/wrapped";
import { DailyMixCover } from "@/features/home";
import HomePageSkeleton, { MixesSectionSkeleton } from "./HomePageSkeleton";
import { usePopularTracksAllTime } from "@/features/home/hooks/usePopularTracks";
import { useListeningNow } from "@/features/home/hooks/useListeningNow";
import ListeningNowSection from "@/features/home/ui/ListeningNowSection";
import { useRecentlyPlayed } from "@/features/home/hooks/useRecentlyPlayed";
import { useDailyMixes } from "@/features/home/hooks/useDailyMixes";
import {
  useMostSaved,
  usePopularAlbums,
} from "@/features/home/hooks/useExploreCollections";
import { useTranslation } from "@/languages";
import Button from "@/shared/ui/Button";
import { useHomeBackdrop } from "@/features/home/hooks/useHomeBackdrop";

const wrappedCover = (coverUrl: string | undefined, year: number) => (
  <DailyMixCover
    coverUrl={coverUrl}
    mixNumber={year}
    word="Wrapped"
    imageLoaded={false}
  />
);

export default function HomePage() {
  const [attempt, setAttempt] = useState(0);
  return <HomeFeed key={attempt} onRetry={() => setAttempt((n) => n + 1)} />;
}

function HomeFeed({ onRetry }: { onRetry: () => void }) {
  const { t } = useTranslation();

  const { tracks: listeningNow, isLoading: tracksLoading } = useListeningNow();
  const { data: popularTracksAllTime, isLoading: allTimeLoading } =
    usePopularTracksAllTime(20);
  const { data: recentlyPlayed, isLoading: recentLoading } =
    useRecentlyPlayed(20);
  const { items: popularAlbums, isLoading: albumsLoading } = usePopularAlbums();
  const { items: mostSaved, isLoading: savedLoading } = useMostSaved();
  const { data: dailyMixes, isLoading: mixesLoading } = useDailyMixes();
  const hasMixes = dailyMixes.length > 0;
  const homeBackdrop = useHomeBackdrop(dailyMixes);

  const hasMixesSlot = hasMixes || mixesLoading;
  const isDataLoading =
    tracksLoading ||
    allTimeLoading ||
    recentLoading ||
    albumsLoading ||
    savedLoading;

  const isReady = !isDataLoading;
  const nothingLoaded =
    !mixesLoading &&
    !hasMixes &&
    popularAlbums.length === 0 &&
    listeningNow.length === 0 &&
    !recentlyPlayed?.length &&
    !popularTracksAllTime?.length &&
    mostSaved.length === 0;
  const [skeletonExited, setSkeletonExited] = useState(() => !isDataLoading);

  useEffect(() => {
    if (isReady && !skeletonExited) {
      const timer = setTimeout(() => {
        setSkeletonExited(true);
      }, 400);
      return () => clearTimeout(timer);
    }
  }, [isReady, skeletonExited]);

  return (
    <div className="relative h-full w-full overflow-y-auto overflow-x-hidden bg-transparent pt-[10px] pb-(--page-inset-bottom)">
      {isReady && !nothingLoaded && <MyWaveBackdrop />}
      <div className="relative z-1 grid grid-cols-1 items-start w-full">
        {isReady && nothingLoaded && (
          <div className="col-start-1 row-start-1 flex min-h-[60vh] w-full flex-col items-center justify-center gap-[6px] px-[24px] text-center">
            <span className="text-title font-[600] text-text-primary">
              {t("home.load_failed")}
            </span>
            <span className="text-body text-text-secondary">
              {t("playlist.load_failed_desc")}
            </span>
            <Button
              variant="secondary"
              onClick={onRetry}
              className="mt-[10px] !h-[36px] !rounded-[10px] !border-0 px-[16px]"
            >
              {t("offline.try_again")}
            </Button>
          </div>
        )}

        {isReady && !nothingLoaded && (
          <div className="col-start-1 row-start-1 w-full pb-[16px]">
            <MyWaveHero />
            {!mixesLoading && !hasMixes && (
              <div className="flex px-[24px] pt-[22px] empty:hidden">
                <WrappedEntry renderCover={wrappedCover} />
              </div>
            )}
            {mixesLoading ? (
              <MixesSectionSkeleton />
            ) : (
              hasMixes && (
                <div style={{ animation: "page-enter 200ms ease-out" }}>
                  <DailyMixesSection
                    mixes={dailyMixes}
                    lead={<WrappedEntry renderCover={wrappedCover} />}
                    headingMarginTop="mt-0"
                    accentCoverUrl={homeBackdrop.cover}
                  />
                </div>
              )
            )}

            {popularAlbums.length > 0 && (
              <PopularTracksSection
                title={t("home.popularAlbums")}
                items={popularAlbums}
                headingMarginTop={hasMixesSlot ? "mt-[22px]" : "mt-[14px]"}
              />
            )}

            {listeningNow.length > 0 && (
              <ListeningNowSection
                title={t("home.whatEveryonesOn")}
                tracks={listeningNow}
                headingMarginTop={
                  hasMixesSlot || popularAlbums.length > 0
                    ? "mt-[22px]"
                    : "mt-[14px]"
                }
              />
            )}

            {recentlyPlayed && recentlyPlayed.length > 0 && (
              <PopularTracksSection
                title={t("home.jumpBackIn")}
                items={recentlyPlayed}
                headingMarginTop="mt-[22px]"
              />
            )}

            {popularTracksAllTime && popularTracksAllTime.length > 0 && (
              <PopularTracksSection
                title={t("home.mostListened")}
                items={popularTracksAllTime}
                headingMarginTop="mt-[22px]"
              />
            )}

            {mostSaved.length > 0 && (
              <PopularTracksSection
                title={t("home.mostSaved")}
                items={mostSaved}
                headingMarginTop="mt-[22px]"
              />
            )}
          </div>
        )}

        {!skeletonExited && (
          <div
            className={`col-start-1 row-start-1 w-full z-10 transition-opacity duration-300 ease-out ${
              isReady
                ? "opacity-0 pointer-events-none"
                : "opacity-100 pointer-events-auto"
            }`}
            onTransitionEnd={(event) => {
              if (event.target === event.currentTarget) setSkeletonExited(true);
            }}
          >
            <HomePageSkeleton />
          </div>
        )}
      </div>
    </div>
  );
}
