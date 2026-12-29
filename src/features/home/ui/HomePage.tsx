import { useState, useEffect } from "react";
import { MyWaveBackdrop } from "./MyWaveHero";
import HomePageSkeleton from "./HomePageSkeleton";
import { useHomeFeedPreferences } from "../store/homeFeedPreferences";
import { useHomeFeedSections } from "./useHomeFeedSections";
import { useTranslation } from "@/languages";
import Button from "@/shared/ui/Button";

export default function HomePage() {
  const [attempt, setAttempt] = useState(0);
  return <HomeFeed key={attempt} onRetry={() => setAttempt((n) => n + 1)} />;
}

function HomeFeed({ onRetry }: { onRetry: () => void }) {
  const { t } = useTranslation();

  const { visible, populated, showMyWave, isDataLoading, nothingLoaded } =
    useHomeFeedSections();

  const isReady = !isDataLoading;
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
    // the header only sits on the right now, so the feed starts at the top:
    // the 36px "Your Mixes" row is centred on the sidebar logo (16px + 23px / 2)
    <div className="relative h-full w-full overflow-y-auto overflow-x-hidden bg-transparent pt-[10px] pb-(--page-inset-bottom)">
      {isReady && !nothingLoaded && showMyWave && <MyWaveBackdrop />}
      <div className="relative z-1 grid grid-cols-1 items-start w-full">
        {isReady && nothingLoaded && visible.length > 0 && (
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

        {isReady && populated.length > 0 && (
          <div className="col-start-1 row-start-1 flex w-full flex-col gap-[22px] pb-[16px]">
            {populated.map(({ id, content }) => (
              <div key={id}>{content}</div>
            ))}
          </div>
        )}

        {(!visible.length ||
          (isReady && !nothingLoaded && !populated.length)) && (
          <div className="col-start-1 row-start-1 flex min-h-[60vh] flex-col items-center justify-center gap-3 text-body text-text-secondary">
            <span>
              {t(visible.length ? "home_feed.unavailable" : "home_feed.hidden")}
            </span>
            <Button
              variant="secondary"
              onClick={useHomeFeedPreferences.getState().reset}
            >
              {t("home_feed.reset")}
            </Button>
          </div>
        )}

        {(!isReady || !skeletonExited) && visible.length > 0 && (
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
