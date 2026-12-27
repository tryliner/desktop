import { memo, useCallback, useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { PauseFill, PlayFill, Settings6Line } from "@mingcute/react";
import { useAuthStore } from "@/features/auth";
import { isWaveContext, playerEngine, usePlayerStore } from "@/features/player";
import { useTranslation } from "@/languages";
import {
  ApiError,
  api,
  type WaveDiscovery,
  type WaveLanguage,
  type WaveStyle,
} from "@/shared/api";
import {
  Button,
  HERO_BUTTON_CLASS,
  HERO_GLASS_BUTTON_CLASS,
  showToast,
} from "@/shared/ui";
import waveBackdropImg from "@/assets/my-wave-backdrop.png";
import { useTopWaveArtists } from "../hooks/useTopWaveArtists";
import { useWavePrefsStore } from "../store/wavePrefsStore";
import type { WaveArtist } from "./wave/WaveArtistAvatar";
import WaveGlyph from "./WaveGlyph";
import WaveSettingsModal, {
  type WaveDiscoveryMode,
  type WaveStylesStatus,
} from "./WaveSettingsModal";

const BACKDROP_MASK =
  "linear-gradient(to bottom, rgba(0,0,0,0.95) 0%, rgba(0,0,0,0.68) 38%, rgba(0,0,0,0.2) 70%, transparent 100%)";

const HINT_CLICKED_KEY = "liner_wave_glyph_hint_clicked";
const HINT_HIDDEN_KEY = "liner_wave_glyph_hint_hidden";

function readFlag(key: string): boolean {
  try {
    return (
      typeof localStorage !== "undefined" && localStorage.getItem(key) === "1"
    );
  } catch {
    return false;
  }
}

function writeFlag(key: string) {
  try {
    if (typeof localStorage !== "undefined") localStorage.setItem(key, "1");
  } catch {
    // ignore storage errors
  }
}

export const MyWaveBackdrop = memo(function MyWaveBackdrop() {
  const shapeMask = `url(${waveBackdropImg})`;
  return (
    <div
      aria-hidden
      className="pointer-events-none absolute inset-x-0 top-0 z-0 h-[520px] overflow-hidden select-none"
      style={{
        maskImage: BACKDROP_MASK,
        WebkitMaskImage: BACKDROP_MASK,
      }}
    >
      <div className="h-full w-full scale-[1.06] blur-[18px] opacity-55 dark:blur-[22px] dark:opacity-50">
        <div
          className="h-full w-full bg-accent-brand-text transition-colors duration-300 dark:bg-accent-brand"
          style={{
            maskImage: shapeMask,
            WebkitMaskImage: shapeMask,
            maskSize: "cover",
            WebkitMaskSize: "cover",
            maskPosition: "top center",
            WebkitMaskPosition: "top center",
            maskRepeat: "no-repeat",
            WebkitMaskRepeat: "no-repeat",
          }}
        />
      </div>
    </div>
  );
});

const BRAND_ACCENT = "var(--accent-brand-text)";

const waveTitleBaseStyle: React.CSSProperties = {
  fontFamily: "var(--font-roboto-flex), sans-serif",
  fontWeight: 771,
  fontVariationSettings:
    "'wght' 771, 'GRAD' 0, 'XOPQ' 100, 'wdth' 151, 'opsz' 144",
  lineHeight: 0.93,
  letterSpacing: "-0.01em",
};

const TITLE_LINES: Record<string, [string, string]> = {
  ru: ["Моя", "Волна"],
  uk: ["Моя", "Хвиля"],
};

function MyWaveHero() {
  const { locale } = useTranslation();
  const userId = useAuthStore((state) => state.user?.id ?? null);
  const playbackContext = usePlayerStore((state) => state.playbackContext);
  const playerStatus = usePlayerStore((state) => state.status);
  const transportLocked = usePlayerStore((state) => state.transportLocked);

  const prefs = useWavePrefsStore();
  const setPrefs = useWavePrefsStore((state) => state.setPrefs);
  const mine = userId !== null && prefs.userId === userId;
  const styleId = mine ? prefs.styleId : null;
  const discovery: WaveDiscovery = mine ? prefs.discovery : "balanced";
  const onlyFresh = mine && prefs.onlyFresh;

  const artists = mine ? prefs.artists : undefined;
  const language = mine ? prefs.language : null;

  const topArtists = useTopWaveArtists();
  const [starting, setStarting] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [styles, setStyles] = useState<WaveStyle[]>([]);
  const [stylesStatus, setStylesStatus] = useState<WaveStylesStatus>("loading");
  const [hintClicked, setHintClicked] = useState(() =>
    readFlag(HINT_CLICKED_KEY),
  );
  const [hintHidden, setHintHidden] = useState(() => readFlag(HINT_HIDDEN_KEY));

  const isWaveActive = isWaveContext(playbackContext);
  const wavePlaying =
    isWaveActive && (playerStatus === "playing" || playerStatus === "loading");

  const isRu = locale === "ru";
  const isUk = locale === "uk";
  const [line1, line2] = TITLE_LINES[locale] ?? ["My", "Wave"];

  useEffect(() => {
    if (!settingsOpen || !userId) return;
    let active = true;
    setStylesStatus((prev) =>
      prev === "ready" || prev === "no_taste" ? prev : "loading",
    );

    void api
      .getWaveStyles()
      .then((items) => {
        if (!active) return;
        setStyles(items);
        setStylesStatus("ready");
      })
      .catch((error: unknown) => {
        if (!active) return;
        if (error instanceof ApiError && error.code === "WAVE_NO_TASTE") {
          setStyles([]);
          setStylesStatus("no_taste");
        } else {
          setStylesStatus("failed");
        }
      });

    return () => {
      active = false;
    };
  }, [settingsOpen, userId]);

  const startWave = useCallback(
    async (
      nextStyleId: string | null,
      nextDiscovery: WaveDiscoveryMode,
      nextArtists: WaveArtist[] = [],
      nextLanguage: WaveLanguage | null = null,
    ): Promise<boolean> => {
      if (starting) return false;
      setStarting(true);
      const result = await playerEngine.startWave({
        style: nextStyleId,
        discovery: nextDiscovery,
        artists: nextArtists.map((artist) => artist.id),
        language: nextLanguage ?? "auto",
      });
      setStarting(false);
      if (result.ok) return true;

      if (result.code === "WAVE_NO_TASTE") {
        setStylesStatus("no_taste");
        setSettingsOpen(true);
      } else {
        showToast(
          isRu
            ? "Моя волна сейчас недоступна"
            : isUk
              ? "Моя хвиля зараз недоступна"
              : "My Wave is unavailable right now",
        );
      }
      return false;
    },
    [starting, isRu, isUk],
  );

  const handlePlayClick = () => {
    if (starting) return;
    if (wavePlaying) {
      playerEngine.pause();
      return;
    }
    if (isWaveActive) {
      playerEngine.resume();
      return;
    }
    void startWave(styleId, onlyFresh ? "fresh" : discovery, artists, language);
  };

  const handleGlyphClick = () => {
    if (!hintClicked) {
      writeFlag(HINT_CLICKED_KEY);
      setHintClicked(true);
    }
    setSettingsOpen(true);
  };

  const handleApplySettings = async (
    nextStyleId: string | null,
    nextDiscovery: WaveDiscoveryMode,
    nextArtists: WaveArtist[],
    nextLanguage: WaveLanguage | null,
    nextOnlyFresh: boolean,
  ) => {
    if (userId) {
      setPrefs(
        userId,
        nextStyleId,
        nextDiscovery,
        nextArtists,
        nextLanguage,
        nextOnlyFresh,
      );
    }
    if (transportLocked) {
      setSettingsOpen(false);
      return;
    }
    const ok = await startWave(
      nextStyleId,
      nextOnlyFresh ? "fresh" : nextDiscovery,
      nextArtists,
      nextLanguage,
    );
    if (ok) setSettingsOpen(false);
  };

  const handleHideHint = (event: React.MouseEvent) => {
    event.stopPropagation();
    writeFlag(HINT_HIDDEN_KEY);
    setHintHidden(true);
  };

  // while a wave is starting the player status flickers (not-wave → loading →
  // playing); keying the icon on `starting` too keeps it on Pause so the morph
  // plays once instead of flip-flopping
  const showPause = wavePlaying || starting;

  const playLabel = showPause
    ? isRu || isUk
      ? "Пауза"
      : "Pause"
    : isRu
      ? "Слушать"
      : isUk
        ? "Слухати"
        : "Play";

  const hintBadge = isRu ? "Новое!" : isUk ? "Нове!" : "New!";
  const hintText = isRu
    ? "Нажми, чтобы настроить"
    : isUk
      ? "Натисни, щоб налаштувати"
      : "Click to configure";
  const hideLabel = isRu ? "Скрыть" : isUk ? "Сховати" : "Hide";

  return (
    <section
      aria-label={`${line1} ${line2}`}
      className="relative flex items-center justify-between gap-[24px] px-[24px] pt-[24px] pb-[14px] select-none"
    >
      <div className="relative z-1 flex flex-col items-start">
        <h1
          className="m-0 flex flex-col items-start"
          style={waveTitleBaseStyle}
        >
          <span className="text-[50px] text-text-primary">{line1}</span>
          <span className="text-[80px]" style={{ color: BRAND_ACCENT }}>
            {line2}
          </span>
        </h1>

        <div className="mt-[20px] flex items-center gap-[8px]">
          <Button
            type="button"
            variant="primary"
            aria-busy={starting}
            disabled={transportLocked}
            onClick={handlePlayClick}
            className={`${HERO_BUTTON_CLASS} relative min-w-[132px] px-[22px] ${starting ? "pointer-events-none" : ""}`}
          >
            <AnimatePresence mode="popLayout" initial={false}>
              <motion.span
                key={showPause ? "pause" : "play"}
                className="flex items-center justify-center gap-[7px]"
                initial={{ y: 12, opacity: 0, filter: "blur(3px)" }}
                animate={{
                  y: 0,
                  opacity: starting ? 0.3 : 1,
                  filter: starting ? "blur(3px)" : "blur(0px)",
                }}
                exit={{ y: -12, opacity: 0, filter: "blur(3px)" }}
                transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
              >
                {showPause ? <PauseFill size={16} /> : <PlayFill size={16} />}
                <span>{playLabel}</span>
              </motion.span>
            </AnimatePresence>
            <AnimatePresence initial={false}>
              {starting && (
                <motion.span
                  key="loader"
                  aria-hidden
                  className="pointer-events-none absolute inset-0 flex items-center justify-center"
                  initial={{ opacity: 0, scale: 0.6 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.6 }}
                  transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                >
                  <span className="block h-[14px] w-[14px] animate-spin rounded-full border-[2px] border-current border-t-transparent" />
                </motion.span>
              )}
            </AnimatePresence>
          </Button>
          <Button
            type="button"
            variant="secondary"
            onClick={handleGlyphClick}
            aria-label={
              isRu
                ? "Настроить волну"
                : isUk
                  ? "Налаштувати хвилю"
                  : "Configure your wave"
            }
            className={`${HERO_BUTTON_CLASS} ${HERO_GLASS_BUTTON_CLASS} !w-[52px] !p-0 text-text-primary`}
          >
            <Settings6Line size={16} />
          </Button>
        </div>
      </div>

      <div className="absolute right-[24px] inset-y-0 aspect-[1.85/1] h-full max-w-[56%]">
        <button
          type="button"
          aria-label={
            isRu
              ? "Настроить волну"
              : isUk
                ? "Налаштувати хвилю"
                : "Configure your wave"
          }
          onClick={handleGlyphClick}
          className="block h-full w-full cursor-pointer border-0 bg-transparent p-0 transition-transform duration-200 active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-text-primary/50 rounded-full"
        >
          <WaveGlyph playing={wavePlaying} />
        </button>

        <AnimatePresence>
          {!hintHidden && (
            <motion.div
              role="tooltip"
              layout
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
              className="absolute left-1/2 top-full -mt-[2px] z-20 flex h-[30px] -translate-x-1/2 items-center whitespace-nowrap rounded-control border border-border-primary bg-bg-elevated px-3 text-body font-medium leading-none text-text-primary select-none [[data-cover-glow=on]_&]:border-0 [[data-cover-glow=on]_&]:bg-white/60 dark:[[data-cover-glow=on]_&]:bg-black/45 [[data-cover-glow=on]_&]:backdrop-blur-[24px] [[data-cover-glow=on]_&]:backdrop-saturate-150"
              style={{ textRendering: "geometricPrecision" }}
            >
              <svg
                aria-hidden
                width="12"
                height="6"
                viewBox="0 0 12 6"
                className="pointer-events-none absolute bottom-full left-1/2 -translate-x-1/2"
              >
                <path
                  d="M0 6L5.1 0.9C5.6 0.4 6.4 0.4 6.9 0.9L12 6Z"
                  className="fill-bg-elevated [[data-cover-glow=on]_&]:fill-white/60 dark:[[data-cover-glow=on]_&]:fill-black/45"
                />
                <path
                  d="M0.7 6L5.2 1.5C5.65 1.05 6.35 1.05 6.8 1.5L11.3 6"
                  fill="none"
                  strokeWidth="1"
                  className="stroke-border-primary [[data-cover-glow=on]_&]:stroke-transparent"
                />
              </svg>
              <button
                type="button"
                onClick={handleGlyphClick}
                className="flex cursor-pointer items-center gap-[6px] border-0 bg-transparent p-0 text-inherit font-medium leading-none"
              >
                <span style={{ color: BRAND_ACCENT }}>{hintBadge}</span>
                <span>{hintText}</span>
              </button>

              <AnimatePresence initial={false}>
                {hintClicked && (
                  <motion.span
                    initial={{ opacity: 0, width: 0 }}
                    animate={{ opacity: 1, width: "auto" }}
                    exit={{ opacity: 0, width: 0 }}
                    transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                    className="inline-flex items-center overflow-hidden"
                  >
                    <span
                      aria-hidden
                      className="mx-[7px] h-[12px] w-[1px] shrink-0 bg-text-primary/15"
                    />
                    <button
                      type="button"
                      onClick={handleHideHint}
                      className="inline-flex cursor-pointer items-center border-0 bg-transparent p-0 text-inherit font-medium leading-none text-text-secondary transition-colors hover:text-text-primary"
                    >
                      {hideLabel}
                    </button>
                  </motion.span>
                )}
              </AnimatePresence>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <WaveSettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        styleId={styleId}
        discovery={discovery}
        onlyFresh={onlyFresh}
        styles={styles}
        stylesStatus={stylesStatus}
        starting={starting}
        topArtists={topArtists}
        selectedArtists={artists}
        selectedLanguage={language}
        onApply={(...choice) => void handleApplySettings(...choice)}
      />
    </section>
  );
}

export default memo(MyWaveHero);
