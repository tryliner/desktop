import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ShuffleLine } from "@mingcute/react";
import { useTranslation } from "@/languages";
import { cn } from "@/shared/lib";
import WaveSearchField from "./WaveSearchField";
import { dealGenres, findGenres, layPlates, type Plate } from "./genres";
import { WAVE_EASE, WAVE_PRESS, WAVE_SLIDE } from "./motion";

const BOX = { width: 526, letter: 7.6, padding: 34 };
const FULL_HEIGHT = 312;
const TOP = 16;
const FIELD_SPACE = 66;
const PITCH = 70;
const STAGGER = 0.025;
const SETTLE_MS = 380;

function GenrePlate({
  plate,
  order,
  selected,
  dimmed,
  onPick,
}: {
  plate: Plate;
  order: number;
  selected: boolean;
  dimmed: boolean;
  onPick: () => void;
}) {
  const place = { x: plate.x, y: TOP + plate.y };

  return (
    <motion.div
      className="absolute top-0 left-0 h-0 w-0"
      initial={{ x: place.x, y: place.y + 12, opacity: 0, scale: 0.85 }}
      animate={{
        ...place,
        opacity: dimmed ? 0.25 : 1,
        scale: selected ? 1.08 : 1,
      }}
      exit={{ opacity: 0, scale: 0.85, transition: WAVE_EASE }}
      transition={{
        ...WAVE_SLIDE,
        opacity: { ...WAVE_EASE, delay: dimmed ? 0 : order * STAGGER },
      }}
    >
      <div className="absolute -translate-x-1/2 -translate-y-1/2">
        <motion.button
          type="button"
          whileTap={WAVE_PRESS}
          transition={WAVE_EASE}
          aria-pressed={selected}
          onClick={onPick}
          className={cn(
            "wave-float inline-flex h-[36px] cursor-pointer items-center rounded-full border-0 px-[17px] text-body font-[500] leading-none tracking-[-0.006em] whitespace-nowrap transition-colors duration-200",
            selected
              ? "bg-chip-selected text-chip-selected-text"
              : "bg-wave-fill text-wave-text hover:bg-wave-fill-hover hover:text-white",
          )}
          style={
            {
              "--float-x": `${plate.driftX}px`,
              "--float-y": `${plate.driftY}px`,
              "--float-period": `${plate.period}s`,
              "--float-phase": `${plate.phase}s`,
            } as CSSProperties
          }
        >
          {plate.id}
        </motion.button>
      </div>
    </motion.div>
  );
}

export default function WaveGenrePicker({
  picked,
  onPick,
  onDone,
}: {
  picked: string | null;
  onPick: (genre: string) => void;
  onDone: () => void;
}) {
  const { t } = useTranslation();
  const [query, setQuery] = useState("");
  const [seed] = useState(() => Math.random());
  const [deal, setDeal] = useState({ from: 0, turn: 0, kept: picked });
  const [leaving, setLeaving] = useState(false);
  const done = useRef(onDone);
  const area = useRef<HTMLDivElement>(null);
  const [room, setRoom] = useState(0);

  useLayoutEffect(() => {
    if (area.current)
      setRoom(
        Math.max(area.current.clientHeight, FULL_HEIGHT) - TOP - FIELD_SPACE,
      );
  }, []);

  useEffect(() => {
    done.current = onDone;
  }, [onDone]);

  useEffect(() => {
    if (!leaving) return;
    const timer = window.setTimeout(() => done.current(), SETTLE_MS);
    return () => window.clearTimeout(timer);
  }, [leaving]);

  const searching = query.trim() !== "";
  const rows = Math.floor(room / PITCH);
  const plates = layPlates(
    searching ? findGenres(query) : dealGenres(seed, deal.from, deal.kept),
    seed + deal.turn,
    { ...BOX, rows, pitch: rows ? room / rows : PITCH },
  );

  const shuffle = () => {
    setQuery("");
    setDeal({
      from: searching ? deal.from : deal.from + plates.length,
      turn: deal.turn + 1,
      kept: null,
    });
  };

  return (
    <motion.div
      ref={area}
      className="absolute inset-0"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={WAVE_EASE}
    >
      <AnimatePresence>
        {plates.map((plate, order) => (
          <GenrePlate
            key={plate.id}
            plate={plate}
            order={order}
            selected={picked === plate.id}
            dimmed={leaving && picked !== plate.id}
            onPick={() => {
              onPick(plate.id);
              setLeaving(true);
            }}
          />
        ))}
      </AnimatePresence>

      {room > 0 && plates.length === 0 ? (
        <motion.p
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={WAVE_EASE}
          className="absolute inset-x-0 top-[120px] m-0 text-center text-caption text-wave-subtle"
        >
          {t("wave_config.no_genres")}
        </motion.p>
      ) : null}

      <WaveSearchField
        value={query}
        onChange={setQuery}
        placeholder={t("wave_config.search_genres")}
        className="right-[74.5px]"
      />
      <motion.button
        type="button"
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        whileTap={WAVE_PRESS}
        transition={WAVE_EASE}
        aria-label={t("wave_config.shuffle_genres")}
        onClick={shuffle}
        className="absolute right-[18.5px] bottom-[11.5px] flex h-[48px] w-[48px] cursor-pointer items-center justify-center rounded-full border-0 bg-wave-fill-raised p-0 text-wave-text transition-colors duration-200 hover:bg-wave-fill-hover hover:text-white"
      >
        <motion.span
          className="flex"
          animate={{ rotate: deal.turn * 360 }}
          transition={WAVE_SLIDE}
        >
          <ShuffleLine size={18} />
        </motion.span>
      </motion.button>
    </motion.div>
  );
}
