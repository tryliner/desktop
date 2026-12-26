import { useEffect, useRef, useState, type CSSProperties } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  AddLine,
  CheckFill,
  CloseCircleFill,
  CloseLine,
  SearchLine,
} from "@mingcute/react";
import { useTranslation } from "@/languages";
import { usePopularWaveArtists } from "../../hooks/usePopularWaveArtists";
import { useWaveArtistSearch } from "../../hooks/useWaveArtistSearch";
import WaveArtistAvatar, { type WaveArtist } from "./WaveArtistAvatar";
import { WAVE_EASE, WAVE_SLIDE } from "./motion";
import { SCATTER_CAPACITY, scatter, type Spot } from "./scatter";

const AVATAR_SIZE = 40;

const BUBBLE_WIDTH = 106;

const STAGGER = 0.035;

const idsOf = (artists: WaveArtist[]) =>
  artists.map((artist) => artist.id).join("\n");

function Bubble({
  artist,
  spot,
  order,
  selected,
  onToggle,
}: {
  artist: WaveArtist;
  spot: Spot;
  order: number;
  selected: boolean;
  onToggle: () => void;
}) {
  const x = spot.x - BUBBLE_WIDTH / 2;
  const y = spot.y - AVATAR_SIZE / 2;

  return (
    <motion.div
      className="absolute top-0 left-0"
      style={{ width: BUBBLE_WIDTH }}
      initial={{ x, y: y + 10, opacity: 0, scale: 0.9 }}
      animate={{ x, y, opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.9, transition: WAVE_EASE }}
      transition={{
        ...WAVE_SLIDE,
        opacity: { ...WAVE_EASE, delay: order * STAGGER },
        scale: { ...WAVE_SLIDE, delay: order * STAGGER },
      }}
    >
      <button
        type="button"
        aria-pressed={selected}
        onClick={onToggle}
        className="group wave-float flex w-full cursor-pointer flex-col items-center gap-[5px] border-0 bg-transparent p-0 text-wave-text transition-colors duration-200 hover:text-white"
        style={
          {
            "--float-x": `${spot.driftX}px`,
            "--float-y": `${spot.driftY}px`,
            "--float-period": `${spot.period}s`,
            "--float-phase": `${spot.phase}s`,
          } as CSSProperties
        }
      >
        <span
          className="relative block"
          style={{ width: AVATAR_SIZE, height: AVATAR_SIZE }}
        >
          {/* dims the picture itself: a dark circle on top lets its edge show around */}
          <span className="block h-full w-full overflow-hidden rounded-full bg-wave-placeholder transition-[filter] duration-150 group-hover:brightness-[0.25] group-focus-visible:brightness-[0.25]">
            <WaveArtistAvatar artist={artist} initialClassName="text-title" />
          </span>
          <span
            aria-hidden
            className="absolute inset-0 flex items-center justify-center text-white opacity-0 transition-opacity duration-150 group-hover:opacity-100 group-focus-visible:opacity-100"
          >
            {selected ? <CloseLine size={20} /> : <AddLine size={20} />}
          </span>
          <AnimatePresence initial={false}>
            {selected ? (
              <motion.span
                aria-hidden
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={WAVE_EASE}
                className="absolute -right-[3px] -bottom-[2px] flex h-[16px] w-[16px] items-center justify-center rounded-full bg-btn-primary-bg text-btn-primary-text group-hover:invisible group-focus-visible:invisible"
              >
                <CheckFill size={10} />
              </motion.span>
            ) : null}
          </AnimatePresence>
        </span>
        <span className="max-w-full truncate text-body font-[600] leading-[16px] tracking-[-0.01em]">
          {artist.name}
        </span>
      </button>
    </motion.div>
  );
}

export default function WaveArtistPicker({
  picked,
  top,
  onToggle,
}: {
  picked: WaveArtist[];
  top: WaveArtist[] | undefined;
  onToggle: (artist: WaveArtist) => void;
}) {
  const { t } = useTranslation();
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const [kept, setKept] = useState(picked);
  const [seed] = useState(() => Math.random());
  const search = useWaveArtistSearch(query);
  const popular = usePopularWaveArtists();

  useEffect(() => {
    const timer = window.setTimeout(
      () => inputRef.current?.focus({ preventScroll: true }),
      120,
    );
    return () => window.clearTimeout(timer);
  }, []);

  const fresh = picked.filter(
    (item) => !kept.some((artist) => artist.id === item.id),
  );
  if (fresh.length > 0) setKept([...fresh, ...kept]);

  const own = top ?? [];
  const listened = [
    ...own,
    ...popular.filter((item) => !own.some((artist) => artist.id === item.id)),
  ];
  const added = kept.filter(
    (item) => !listened.some((artist) => artist.id === item.id),
  );
  const suggestions = [...added, ...listened];
  const pending = search.searching && search.loading;
  const settled = !search.searching
    ? suggestions
    : pending
      ? null
      : search.results;
  const [stable, setStable] = useState<WaveArtist[]>([]);
  if (settled && idsOf(settled) !== idsOf(stable)) setStable(settled);
  const shown = (settled ?? stable).slice(0, SCATTER_CAPACITY);
  const spots = scatter(
    shown.map((artist) => artist.id),
    seed,
  );
  const pickedIds = new Set(picked.map((item) => item.id));
  const message =
    search.searching && !search.loading && shown.length === 0
      ? t(
          search.failed
            ? "wave_config.search_failed"
            : "wave_config.no_artists",
        )
      : null;

  return (
    <motion.div
      className="absolute inset-0"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={WAVE_EASE}
    >
      <motion.div
        animate={{ opacity: pending ? 0.45 : 1 }}
        transition={WAVE_EASE}
      >
        <AnimatePresence>
          {shown.map((artist, order) => (
            <Bubble
              key={artist.id}
              artist={artist}
              spot={spots.get(artist.id)!}
              order={order}
              selected={pickedIds.has(artist.id)}
              onToggle={() => onToggle(artist)}
            />
          ))}
        </AnimatePresence>
      </motion.div>

      {message ? (
        <motion.p
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={WAVE_EASE}
          className="absolute inset-x-0 top-[149px] m-0 text-center text-caption text-wave-subtle"
        >
          {message}
        </motion.p>
      ) : null}

      <motion.label
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={WAVE_EASE}
        className="absolute right-[18.5px] bottom-[11.5px] left-[18.5px] flex h-[48px] cursor-text items-center rounded-full bg-wave-fill-raised pr-[14.5px] pl-[18.5px] transition-colors duration-200 focus-within:bg-wave-fill-hover"
      >
        <SearchLine size={17} className="shrink-0 text-wave-subtle" />
        <input
          ref={inputRef}
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={t("wave_config.search_artists")}
          aria-label={t("wave_config.search_artists")}
          spellCheck={false}
          className="ml-[11px] h-full min-w-0 flex-1 border-0 bg-transparent p-0 text-body font-[500] text-white outline-none placeholder:text-wave-subtle"
        />
        <AnimatePresence>
          {query ? (
            <motion.button
              type="button"
              aria-label={t("common.close")}
              onClick={() => {
                setQuery("");
                inputRef.current?.focus({ preventScroll: true });
              }}
              initial={{ opacity: 0, scale: 0.85 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.85 }}
              transition={WAVE_EASE}
              className="flex cursor-pointer border-0 bg-transparent p-0 text-wave-subtle hover:text-wave-text"
            >
              <CloseCircleFill size={17.5} />
            </motion.button>
          ) : null}
        </AnimatePresence>
      </motion.label>
    </motion.div>
  );
}
