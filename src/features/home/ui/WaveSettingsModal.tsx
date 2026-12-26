import { memo, useEffect, useId, useMemo, useState } from "react";
import { AnimatePresence, MotionConfig, motion } from "framer-motion";
import { CloseLine, LeftLine, PlayFill } from "@mingcute/react";
import { useTranslation } from "@/languages";
import { useGlideHeight } from "@/shared/hooks/useGlideHeight";
import { cn } from "@/shared/lib";
import { Dialog } from "@/shared/ui";
import IconSwap from "./IconSwap";
import SwapText from "./wave/SwapText";
import type { WaveArtist } from "./wave/WaveArtistAvatar";
import WaveArtistPicker from "./wave/WaveArtistPicker";
import WaveArtistsPill from "./wave/WaveArtistsPill";
import WaveBackdrop from "./wave/WaveBackdrop";
import { WaveChip } from "./wave/WaveChip";
import WaveLanguagePicker, {
  type WaveLanguageId,
} from "./wave/WaveLanguagePicker";
import { WAVE_EASE, WAVE_PRESS } from "./wave/motion";

export type WaveDiscoveryMode = "familiar" | "balanced" | "fresh";

export interface WaveStyleOption {
  id: string;
  label: string | null;
  artist: { id: string | null; name: string };
  share: number;
}

export type WaveStylesStatus = "loading" | "ready" | "no_taste" | "failed";

export interface WaveSettingsModalProps {
  open: boolean;
  onClose: () => void;
  styleId: string | null;
  discovery: WaveDiscoveryMode;
  styles: WaveStyleOption[];
  stylesStatus?: WaveStylesStatus;
  starting?: boolean;
  topArtists?: WaveArtist[];
  selectedArtists?: WaveArtist[];
  selectedLanguage?: WaveLanguageId | null;
  onApply: (
    styleId: string | null,
    discovery: WaveDiscoveryMode,
    artists: WaveArtist[],
    language: WaveLanguageId | null,
  ) => void;
}

const MAX_PICKED_ARTISTS = 5;

const DISCOVERY_MODES: readonly WaveDiscoveryMode[] = [
  "familiar",
  "balanced",
  "fresh",
];

const NEW_MUSIC_SHARE: Record<WaveDiscoveryMode, number> = {
  familiar: 10,
  balanced: 50,
  fresh: 85,
};

// as big as its button on purpose: a small icon rounds to pixels on its own and sits off centre
function TuneGlyph() {
  return (
    <svg
      aria-hidden
      width="48"
      height="32"
      viewBox="-20 -10 60 40"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
    >
      <path d="M4 3v3M4 10v7M2 7.5h4M10 3v1M10 8v9M8 5.5h4M16 3v8M16 15v2M14 13h4" />
    </svg>
  );
}

type WaveView = "main" | "artists";

function WaveSettingsContent({
  view,
  onViewChange,
  onClose,
  styleId,
  discovery,
  styles,
  stylesStatus = "ready",
  starting = false,
  topArtists,
  selectedArtists,
  selectedLanguage = null,
  onApply,
}: Omit<WaveSettingsModalProps, "open"> & {
  view: WaveView;
  onViewChange: (view: WaveView) => void;
}) {
  const { t } = useTranslation();
  const pillId = useId();
  const stylesStageRef = useGlideHeight<HTMLDivElement>();

  const [draftStyleId, setDraftStyleId] = useState<string | null>(styleId);
  const [draftDiscovery, setDraftDiscovery] = useState(discovery);
  const [language, setLanguage] = useState(selectedLanguage);
  const [chosen, setChosen] = useState<WaveArtist[] | null>(
    selectedArtists?.length ? selectedArtists : null,
  );
  const [artistsSelected, setArtistsSelected] = useState(
    !!selectedArtists?.length,
  );
  const [tuned, setTuned] = useState(false);

  useEffect(() => {
    if (stylesStatus !== "ready" || draftStyleId === null) return;
    if (!styles.some((item) => item.id === draftStyleId)) {
      setDraftStyleId(null);
    }
  }, [stylesStatus, styles, draftStyleId]);

  const artists = useMemo(() => {
    const unique = new Map<string, WaveArtist>();
    for (const item of styles) {
      const { id, name } = item.artist;
      if (id) unique.set(id, { id, name });
    }
    return [...unique.values()].slice(0, 4);
  }, [styles]);

  const newListener = stylesStatus === "no_taste";
  const suggested = topArtists?.length ? topArtists.slice(0, 4) : artists;
  const picked = chosen ?? (newListener ? [] : suggested);
  const artistMode = (newListener || artistsSelected) && picked.length > 0;
  const needsArtists = newListener && !artistMode;
  const activeStyleId = artistMode ? null : draftStyleId;
  const picking = view === "artists";

  const toggleArtist = (artist: WaveArtist) => {
    setArtistsSelected(true);
    setChosen(
      picked.some((item) => item.id === artist.id)
        ? picked.filter((item) => item.id !== artist.id)
        : [artist, ...picked].slice(0, MAX_PICKED_ARTISTS),
    );
  };

  const selectStyle = (id: string | null) => {
    setArtistsSelected(false);
    setDraftStyleId(id);
  };

  const newShare = NEW_MUSIC_SHARE[draftDiscovery];
  const share = artistMode ? 100 - newShare : newShare;
  const notice =
    stylesStatus === "failed" ? t("wave_config.styles_failed") : null;

  return (
    <div className="relative isolate min-h-0 overflow-y-auto font-wave text-white [font-optical-sizing:none]">
      <WaveBackdrop />

      <div className={cn("relative", newListener && "overflow-hidden")}>
        <motion.div
          inert={picking}
          animate={{ opacity: picking ? 0 : 1 }}
          initial={false}
          transition={WAVE_EASE}
          className={cn(
            "px-[17px] pb-[24px] transition-[height] duration-300 ease-in-out [interpolate-size:allow-keywords]",
            newListener ? "pt-[96px]" : "pt-[72px]",
            newListener && (picking ? "h-[312px]" : "h-auto"),
            picking && "pointer-events-none",
          )}
        >
          {needsArtists ? (
            <div className="flex min-h-[57px] flex-col justify-end">
              <div className="wave-headline-axes font-wave-headline text-[28px] leading-[32px]">
                {t("wave_config.pick_artists")}
              </div>
              <p className="m-0 mt-[8px] text-body leading-[19px] text-wave-text">
                {t("wave_config.styles_no_taste")}
              </p>
            </div>
          ) : (
            <>
              <motion.div>
                <div className="wave-share-axes relative flex h-[34px] items-center font-wave-headline text-wave-share proportional-nums leading-none tracking-[-0.005em]">
                  <AnimatePresence mode="popLayout" initial={false}>
                    <motion.span
                      key={share}
                      initial={{ y: 8, opacity: 0 }}
                      animate={{ y: 0, opacity: 1 }}
                      exit={{ y: -8, opacity: 0 }}
                      transition={WAVE_EASE}
                    >
                      {share}
                      <span className="ml-[3px]">%</span>
                    </motion.span>
                  </AnimatePresence>
                </div>
                <div className="mt-[6px] pl-[1.5px] text-title font-[500] leading-[19px]">
                  <SwapText
                    text={t(
                      artistMode
                        ? "wave_config.from_artists"
                        : "wave_config.new_music",
                    )}
                  />
                </div>
              </motion.div>

              <motion.div className="relative z-[3] mt-[18px] flex flex-wrap items-center gap-[5px]">
                {DISCOVERY_MODES.map((mode) => (
                  <WaveChip
                    key={mode}
                    selected={draftDiscovery === mode}
                    pillId={`${pillId}-discovery`}
                    onClick={() => setDraftDiscovery(mode)}
                    className="min-w-[81.5px] px-[9.5px]"
                  >
                    <SwapText
                      capBox
                      text={t(
                        artistMode
                          ? `wave_config.artists_${mode}`
                          : `wave_config.${mode}`,
                      )}
                      variants={[
                        t(`wave_config.${mode}`),
                        t(`wave_config.artists_${mode}`),
                      ]}
                    />
                  </WaveChip>
                ))}
                {newListener ? null : (
                  <>
                    <span
                      aria-hidden
                      className="mx-[4.5px] h-[26px] w-px shrink-0 bg-wave-fill-hover"
                    />
                    <WaveLanguagePicker
                      value={language}
                      pillId={`${pillId}-language`}
                      locked={artistMode}
                      onChange={setLanguage}
                    />
                  </>
                )}
              </motion.div>
            </>
          )}

          {newListener ? null : (
            <motion.div className="relative z-[2]">
              <div className="mt-[13px] pl-[2.5px] text-body font-[400] leading-[16px] text-wave-text">
                {t("wave_config.style")}
              </div>
              <div ref={stylesStageRef} className="relative mt-[10px]">
                <div
                  role="group"
                  className="flex max-w-[400px] flex-wrap gap-x-[6px] gap-y-[10px]"
                >
                  <WaveChip
                    selected={!artistMode && draftStyleId === null}
                    pillId={`${pillId}-style`}
                    onClick={() => selectStyle(null)}
                    className="px-[17.5px]"
                  >
                    {t("wave_config.auto")}
                  </WaveChip>
                  <AnimatePresence mode="popLayout">
                    {stylesStatus === "loading"
                      ? [83, 109, 87, 132, 61].map((width) => (
                          <motion.span
                            key={`skeleton-${width}`}
                            aria-hidden
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            exit={{ opacity: 0 }}
                            className="h-[32px] animate-pulse rounded-full bg-wave-fill"
                            style={{ width }}
                          />
                        ))
                      : styles.map((item) => (
                          <motion.span
                            key={item.id}
                            className={cn(
                              "relative inline-flex",
                              activeStyleId === item.id ? "z-0" : "z-[1]",
                            )}
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            exit={{ opacity: 0 }}
                            transition={WAVE_EASE}
                          >
                            <WaveChip
                              selected={!artistMode && draftStyleId === item.id}
                              pillId={`${pillId}-style`}
                              onClick={() => selectStyle(item.id)}
                              meta={`${Math.max(1, Math.round(item.share * 100))}%`}
                            >
                              {item.label || item.artist.name}
                            </WaveChip>
                          </motion.span>
                        ))}
                  </AnimatePresence>
                </div>
                {notice ? (
                  <p className="m-0 mt-[8px] pl-[2.5px] text-micro leading-[15px] text-wave-subtle">
                    {notice}
                  </p>
                ) : null}
              </div>
            </motion.div>
          )}

          <motion.div
            className={cn(
              "relative z-[1] flex items-center gap-[6.5px] pl-[2.5px]",
              newListener ? "mt-[18px]" : "mt-[10px]",
            )}
          >
            <WaveArtistsPill
              artists={picked}
              selected={artistMode}
              prominent={needsArtists}
              pillId={`${pillId}-style`}
              onSelect={() => setArtistsSelected(true)}
              onOpen={() => onViewChange("artists")}
            />
            <button
              type="button"
              aria-pressed={tuned}
              disabled={newListener}
              aria-label={t("wave_config.tune")}
              onClick={() => setTuned((value) => !value)}
              className={cn(
                "inline-flex h-[32px] w-[48px] cursor-pointer items-center justify-center rounded-full border-0 bg-wave-chip p-0 text-wave-text transition-[background-color,box-shadow] duration-200 wave-tune-glow hover:bg-wave-chip-hover disabled:pointer-events-none disabled:opacity-40",
              )}
            >
              <TuneGlyph />
            </button>
          </motion.div>
        </motion.div>

        <AnimatePresence>
          {picking ? (
            <WaveArtistPicker
              picked={picked}
              top={topArtists}
              onToggle={toggleArtist}
            />
          ) : null}
        </AnimatePresence>
      </div>

      <motion.div className="relative flex min-h-[73px] items-start px-[17px] pb-[24px]">
        <AnimatePresence initial={false}>
          {picking ? (
            <motion.div
              key="back"
              initial={{ width: 0, marginRight: 0, opacity: 0, scale: 0.85 }}
              animate={{ width: 47, marginRight: 11.5, opacity: 1, scale: 1 }}
              exit={{ width: 0, marginRight: 0, opacity: 0, scale: 0.85 }}
              transition={WAVE_EASE}
              className="flex h-[49px] shrink-0 items-center"
            >
              <motion.button
                type="button"
                whileTap={WAVE_PRESS}
                transition={WAVE_EASE}
                aria-label={t("wave_config.back")}
                onClick={() => onViewChange("main")}
                className="inline-flex h-[47px] w-[47px] shrink-0 cursor-pointer items-center justify-center rounded-item border-0 bg-wave-fill-raised p-0 text-white transition-colors duration-200 hover:bg-wave-fill-hover"
              >
                <LeftLine size={21.5} />
              </motion.button>
            </motion.div>
          ) : null}
        </AnimatePresence>
        <div className="flex min-h-[49px] min-w-0 flex-1 flex-col justify-center">
          <h2 className="wave-headline-axes m-0 font-wave-headline text-wave-title leading-[24px]">
            {t("wave_config.title")}
          </h2>
          <p className="m-0 mt-[3px] text-caption font-[400] leading-[16px] text-wave-muted">
            {t("wave_config.description")}
          </p>
        </div>
        <div className="ml-[13px] flex h-[49px] shrink-0 items-center">
          <motion.button
            type="button"
            whileTap={WAVE_PRESS}
            transition={WAVE_EASE}
            aria-label={t("common.close")}
            disabled={starting}
            onClick={onClose}
            className="inline-flex h-[47px] w-[62px] shrink-0 cursor-pointer items-center justify-center rounded-item border-0 bg-wave-fill-raised p-0 text-white transition-colors duration-200 hover:bg-wave-fill-hover disabled:pointer-events-none disabled:opacity-40"
          >
            <CloseLine size={23} />
          </motion.button>
          <AnimatePresence initial={false}>
            {picking ? null : (
              <motion.div
                key="play"
                initial={{ width: 0, marginLeft: 0, opacity: 0, scale: 0.85 }}
                animate={{ width: 62, marginLeft: 8, opacity: 1, scale: 1 }}
                exit={{ width: 0, marginLeft: 0, opacity: 0, scale: 0.85 }}
                transition={WAVE_EASE}
                className="flex shrink-0"
              >
                <motion.button
                  type="button"
                  whileTap={WAVE_PRESS}
                  transition={WAVE_EASE}
                  aria-label={t("wave_config.play")}
                  aria-busy={starting}
                  disabled={needsArtists}
                  onClick={() => {
                    if (starting || needsArtists) return;
                    onApply(
                      newListener ? null : activeStyleId,
                      draftDiscovery,
                      artistMode ? picked : [],
                      language,
                    );
                  }}
                  className={cn(
                    "inline-flex h-[47px] w-[62px] shrink-0 cursor-pointer items-center justify-center rounded-item border-0 bg-btn-primary-bg p-0 text-btn-primary-text transition-[background-color,filter] duration-200 hover:brightness-110 disabled:pointer-events-none disabled:opacity-40",
                    starting && "pointer-events-none",
                  )}
                >
                  <IconSwap loading={starting} size={24}>
                    <PlayFill size={24} />
                  </IconSwap>
                </motion.button>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </motion.div>
    </div>
  );
}

function WaveSettingsModal({ open, ...props }: WaveSettingsModalProps) {
  const [view, setView] = useState<WaveView>("main");

  useEffect(() => {
    if (open) setView("main");
  }, [open]);

  return (
    <MotionConfig reducedMotion="user">
      <Dialog
        open={open}
        onOpenChange={(next) => {
          if (next || props.starting) return;
          if (view === "artists") setView("main");
          else props.onClose();
        }}
        maxWidth={526}
        zoom={false}
        backdropClassName="!bg-black/30 !backdrop-blur-[6.5px]"
        className="!max-h-[calc(100vh-32px)] !rounded-wave !bg-wave-surface"
      >
        <WaveSettingsContent {...props} view={view} onViewChange={setView} />
      </Dialog>
    </MotionConfig>
  );
}

export default memo(WaveSettingsModal);
