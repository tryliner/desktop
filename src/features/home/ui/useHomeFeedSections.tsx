import type { ReactNode } from "react";
import {
  useHomeFeedPreferences,
  type HomeSectionId,
} from "../store/homeFeedPreferences";
import PopularTracksSection from "./PopularTracksSection";
import DailyMixesSection from "./DailyMixesSection";
import MyWaveHero from "./MyWaveHero";
import { MixesSectionSkeleton } from "./HomePageSkeleton";
import { usePopularTracksAllTime } from "../hooks/usePopularTracks";
import { useListeningNow } from "../hooks/useListeningNow";
import ListeningNowSection from "./ListeningNowSection";
import { useRecentlyPlayed } from "../hooks/useRecentlyPlayed";
import { useDailyMixes } from "../hooks/useDailyMixes";
import { useMostSaved, usePopularAlbums } from "../hooks/useExploreCollections";
import { useTranslation } from "@/languages";
import { useHomeBackdrop } from "../hooks/useHomeBackdrop";

export function useHomeFeedSections() {
  const { t } = useTranslation();
  const { tracks: listeningNow, isLoading: tracksLoading } = useListeningNow();
  const { data: popularTracksAllTime, isLoading: allTimeLoading } =
    usePopularTracksAllTime(20);
  const { data: recentlyPlayed, isLoading: recentLoading } =
    useRecentlyPlayed(20);
  const { items: popularAlbums, isLoading: albumsLoading } = usePopularAlbums();
  const { items: mostSaved, isLoading: savedLoading } = useMostSaved();
  const { data: dailyMixes, isLoading: mixesLoading } = useDailyMixes();
  const preferences = useHomeFeedPreferences((state) => state.sections);
  const visible = preferences.filter((section) => section.visible);
  const showMyWave = visible.some(({ id }) => id === "myWave");
  const showMixes = visible.some(({ id }) => id === "dailyMixes");
  const hasMixes = dailyMixes.length > 0;
  const homeBackdrop = useHomeBackdrop(showMixes ? dailyMixes : []);

  const loading: Record<HomeSectionId, boolean> = {
    myWave: false,
    dailyMixes: false,
    whatEveryonesOn: tracksLoading,
    mostListened: allTimeLoading,
    jumpBackIn: recentLoading,
    popularAlbums: albumsLoading,
    mostSaved: savedLoading,
  };
  const isDataLoading = visible.some(({ id }) => loading[id]);

  const nothingLoaded =
    !showMyWave &&
    !mixesLoading &&
    !hasMixes &&
    popularAlbums.length === 0 &&
    listeningNow.length === 0 &&
    !recentlyPlayed?.length &&
    !popularTracksAllTime?.length &&
    mostSaved.length === 0;

  const content: Record<HomeSectionId, ReactNode> = {
    myWave: <MyWaveHero />,
    dailyMixes: mixesLoading ? (
      <MixesSectionSkeleton />
    ) : (
      hasMixes && (
        <div style={{ animation: "page-enter 200ms ease-out" }}>
          <DailyMixesSection
            mixes={dailyMixes}
            headingMarginTop="mt-0"
            accentCoverUrl={homeBackdrop.cover}
          />
        </div>
      )
    ),
    popularAlbums: popularAlbums.length > 0 && (
      <PopularTracksSection
        title={t("home.popularAlbums")}
        items={popularAlbums}
        headingMarginTop="mt-0"
      />
    ),
    whatEveryonesOn: listeningNow.length > 0 && (
      <ListeningNowSection
        title={t("home.whatEveryonesOn")}
        tracks={listeningNow}
        headingMarginTop="mt-0"
      />
    ),
    jumpBackIn: Boolean(recentlyPlayed?.length) && (
      <PopularTracksSection
        title={t("home.jumpBackIn")}
        items={recentlyPlayed ?? []}
        headingMarginTop="mt-0"
      />
    ),
    mostListened: Boolean(popularTracksAllTime?.length) && (
      <PopularTracksSection
        title={t("home.mostListened")}
        items={popularTracksAllTime ?? []}
        headingMarginTop="mt-0"
      />
    ),
    mostSaved: mostSaved.length > 0 && (
      <PopularTracksSection
        title={t("home.mostSaved")}
        items={mostSaved}
        headingMarginTop="mt-0"
      />
    ),
  };
  const populated = visible
    .filter(({ id }) => content[id])
    .map(({ id }) => ({ id, content: content[id] }));

  return { visible, populated, showMyWave, isDataLoading, nothingLoaded };
}
