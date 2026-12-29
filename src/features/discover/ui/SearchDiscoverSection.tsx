import { memo, useMemo, useState } from "react";
import { Earth2Fill, Refresh1Line, SparklesFill } from "@mingcute/react";
import { useTranslation } from "@/languages";
import {
  buildDiscoverPlaylistId,
  getFeaturedChartCards,
  getFeaturedGenreCards,
  getFeaturedMoodCards,
  nextSeedIdForDiscover,
  randomDiscoverSeed,
  type DiscoverPlaylistCardItem,
} from "../data/catalog";
import { matchDiscoverForQuery } from "../lib/searchMatcher";
import DiscoverCover from "./DiscoverCover";

export interface SearchDiscoverEmptyProps {
  onOpenDiscover: (card: DiscoverPlaylistCardItem) => void;
}

export const SearchDiscoverEmpty = memo(function SearchDiscoverEmpty({
  onOpenDiscover,
}: SearchDiscoverEmptyProps) {
  const { t, locale } = useTranslation();
  const charts = useMemo(
    () => getFeaturedChartCards(locale).slice(0, 6),
    [locale],
  );
  const moods = useMemo(() => getFeaturedMoodCards().slice(0, 8), []);
  const genres = useMemo(() => getFeaturedGenreCards().slice(0, 8), []);

  const openWithFreshSeed = (card: DiscoverPlaylistCardItem) => {
    if (!card.canRegenerate) {
      onOpenDiscover(card);
      return;
    }
    const seed = randomDiscoverSeed();
    onOpenDiscover({
      ...card,
      id: buildDiscoverPlaylistId(card.kind, card.slug, seed),
      seed,
    });
  };

  const moodAndGenre = [...moods, ...genres];
  if (charts.length === 0 && moodAndGenre.length === 0) return null;

  return (
    <div className="flex flex-col gap-[14px] px-[14px] pt-[10px] pb-[14px]">
      {charts.length > 0 && (
        <div className="flex flex-col gap-[8px]">
          <div className="flex items-center gap-[6px] px-[4px]">
            <Earth2Fill size={14} className="text-text-tertiary" />
            <span className="text-body font-medium text-text-secondary tracking-tight">
              {t("home.charts") || "Top 50 Charts"}
            </span>
          </div>
          <div className="flex gap-[8px] overflow-x-auto pb-[2px]">
            {charts.map((chart) => (
              <button
                key={chart.id}
                type="button"
                onClick={() => onOpenDiscover(chart)}
                className="group flex shrink-0 items-center gap-[9px] rounded-control border-0 bg-fill py-[6px] pl-[6px] pr-[11px] text-left transition-colors hover:bg-fill-hover cursor-pointer active:scale-[0.98]"
              >
                <div className="h-[34px] w-[34px] shrink-0">
                  <DiscoverCover meta={chart.cover} compact />
                </div>
                <div className="flex flex-col min-w-0">
                  <span className="text-body font-medium text-text-primary leading-tight">
                    {chart.title}
                  </span>
                  <span className="text-[11px] text-text-tertiary leading-tight">
                    {t("discover.live_chart") || "Live Chart"}
                  </span>
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

      {moodAndGenre.length > 0 && (
        <div className="flex flex-col gap-[8px]">
          <div className="flex items-center justify-between px-[4px]">
            <div className="flex items-center gap-[6px]">
              <SparklesFill size={14} className="text-text-tertiary" />
              <span className="text-body font-medium text-text-secondary tracking-tight">
                {t("discover.moods_and_genres") || "Instant Mood & Genre Mixes"}
              </span>
            </div>
            <span className="text-[11px] text-text-tertiary">
              {t("discover.random_mix_hint") || "Click to generate"}
            </span>
          </div>
          <div className="flex flex-wrap gap-[6px]">
            {moodAndGenre.map((card) => (
              <button
                key={card.id}
                type="button"
                onClick={() => openWithFreshSeed(card)}
                className="flex items-center gap-[6px] rounded-control border-0 bg-fill px-[10px] py-[6px] text-caption font-medium text-text-primary transition-colors hover:bg-fill-hover cursor-pointer active:scale-[0.97]"
              >
                <span
                  className="h-[7px] w-[7px] shrink-0 rounded-full"
                  style={{ backgroundColor: card.cover.palette[2] }}
                />
                <span>{card.title}</span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
});

export interface SearchDiscoverMatchesBarProps {
  query: string;
  isPlaylistTab: boolean;
  onOpenDiscover: (card: DiscoverPlaylistCardItem) => void;
}

export const SearchDiscoverMatchesBar = memo(function SearchDiscoverMatchesBar({
  query,
  isPlaylistTab,
  onOpenDiscover,
}: SearchDiscoverMatchesBarProps) {
  const { t, locale } = useTranslation();
  const [rollSeed, setRollSeed] = useState(() => randomDiscoverSeed());

  const { cards, customMix } = useMemo(
    () => matchDiscoverForQuery(query, locale, rollSeed),
    [query, locale, rollSeed],
  );

  const displayed = useMemo(() => {
    const list = [...cards];
    if (
      isPlaylistTab &&
      customMix &&
      !list.some((card) => card.kind === "custom")
    ) {
      list.unshift(customMix);
    }
    return list.slice(0, isPlaylistTab ? 3 : 2);
  }, [cards, customMix, isPlaylistTab]);

  if (displayed.length === 0) return null;

  const badgeLabel = (card: DiscoverPlaylistCardItem) => {
    if (card.kind === "chart") return t("discover.live_chart") || "Live Chart";
    if (card.kind === "mood") return t("discover.mood_mix") || "Mood Mix";
    if (card.kind === "genre") return t("discover.genre_mix") || "Genre Mix";
    return t("discover.random_mix") || "Random Mix";
  };

  const handleOpen = (card: DiscoverPlaylistCardItem) => {
    onOpenDiscover(card);
  };

  const handleRollAndOpen = (
    event: React.MouseEvent,
    card: DiscoverPlaylistCardItem,
  ) => {
    event.stopPropagation();
    const freshSeed = randomDiscoverSeed();
    setRollSeed(freshSeed);
    const nextId = nextSeedIdForDiscover(card.id) ?? card.id;
    onOpenDiscover({ ...card, id: nextId, seed: freshSeed });
  };

  return (
    <div className="flex shrink-0 flex-col gap-[6px] px-[14px] pt-[6px] pb-[4px]">
      {displayed.map((card) => (
        <div
          key={card.id}
          role="button"
          tabIndex={0}
          onClick={() => handleOpen(card)}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              handleOpen(card);
            }
          }}
          className="group flex w-full items-center gap-[11px] rounded-control bg-fill px-[8px] py-[7px] transition-colors hover:bg-fill-hover cursor-pointer select-none"
        >
          <div className="h-[44px] w-[44px] shrink-0">
            <DiscoverCover meta={card.cover} compact />
          </div>

          <div className="flex min-w-0 flex-1 flex-col gap-[2px]">
            <div className="flex items-center gap-[7px] min-w-0">
              <span className="truncate text-label font-[500] text-text-primary">
                {card.title}
              </span>
              <span className="shrink-0 rounded-[5px] bg-fill-hover px-[6px] py-[1.5px] text-[10.5px] font-medium text-text-secondary">
                {badgeLabel(card)}
              </span>
            </div>
            <span className="truncate text-caption text-text-tertiary">
              {card.subtitle}
            </span>
          </div>

          {card.canRegenerate && (
            <button
              type="button"
              title={t("discover.roll_new_mix") || "Roll a new random mix"}
              aria-label={t("discover.roll_new_mix") || "Roll a new random mix"}
              onClick={(event) => handleRollAndOpen(event, card)}
              className="flex h-[30px] w-[30px] shrink-0 items-center justify-center rounded-control border-0 bg-transparent text-text-tertiary transition-colors hover:bg-fill-strong hover:text-text-primary cursor-pointer"
            >
              <Refresh1Line size={15} />
            </button>
          )}
        </div>
      ))}
    </div>
  );
});
