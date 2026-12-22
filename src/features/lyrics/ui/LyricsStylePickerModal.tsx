import { useEffect, useId, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  CheckFill,
  CloseLine,
  Refresh1Line,
  SearchLine,
} from "@mingcute/react";
import { Palette, Tuning2 } from "@solar-icons/react";
import Dialog from "@/shared/ui/Dialog";
import {
  DialogHeader,
  PANEL_FILL_CLASS,
  Slider,
  ToggleSwitch,
} from "@/shared/ui";
import { useScrollFade } from "@/shared/hooks";
import {
  LYRICS_STYLES,
  PREVIEW_LOOP_MS,
  PREVIEW_SAMPLE_LINES,
  getLyricsStyleById,
  renderStylizedScene,
  type LyricsStyleCategory,
  type LyricsStyleDefinition,
  type LyricsStyleId,
} from "../canvas/styles";
import { useLyricsStylePreferencesStore } from "../store/lyricsStylePreferencesStore";
import { useVisualModeStore } from "@/features/player/store/visualModeStore";
import { cn } from "@/shared/lib";

const LINER_EASE = [0.22, 1, 0.36, 1] as const;

const CATEGORIES: { value: "all" | LyricsStyleCategory; label: string }[] = [
  { value: "all", label: "All" },
  { value: "classic", label: "Classic" },
  { value: "neon", label: "Neon" },
  { value: "retro", label: "Retro" },
  { value: "poster", label: "Poster" },
  { value: "kinetic", label: "Kinetic" },
];

const COLOR_PRESETS: { label: string; hex: string | null }[] = [
  { label: "Style default", hex: null },
  { label: "White", hex: "#ffffff" },
  { label: "Hot Pink", hex: "#ff5ec4" },
  { label: "Cyan", hex: "#3fffe2" },
  { label: "Neon Yellow", hex: "#fff23b" },
  { label: "Crimson", hex: "#ff3020" },
  { label: "Acid Green", hex: "#4dff2a" },
  { label: "Violet", hex: "#b36bff" },
  { label: "Sky Blue", hex: "#5ab4ff" },
];

export interface LyricsStylePreviewOptions {
  color?: string;
  useCustomColor?: boolean;
  scale?: number;
  textGlow?: boolean;
  glowSize?: number;
  textShadow?: boolean;
  shadowSize?: number;
  opacity?: number;
}

export function LyricsStylePreviewCanvas({
  styleId,
  width = 240,
  height = 136,
  animate = true,
  previewOptions,
  className,
}: {
  styleId: LyricsStyleId;
  width?: number;
  height?: number;
  animate?: boolean;
  previewOptions?: LyricsStylePreviewOptions;
  className?: string;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [visible, setVisible] = useState(true);
  const [hovered, setHovered] = useState(false);

  const color = previewOptions?.color ?? "#ffffff";
  const useCustomColor = previewOptions?.useCustomColor ?? false;
  const scale = previewOptions?.scale ?? 1;
  const textGlow = previewOptions?.textGlow ?? false;
  const glowSize = previewOptions?.glowSize ?? 0;
  const textShadow = previewOptions?.textShadow ?? false;
  const shadowSize = previewOptions?.shadowSize ?? 0;
  const opacity = previewOptions?.opacity ?? 1;

  const previewFilter = useMemo(() => {
    const glowColor = useCustomColor ? color : "#ffffff";
    const scaledGlow = Math.max(1, Math.round(glowSize * 0.45));
    const scaledShadow = Math.max(1, Math.round(shadowSize * 0.32));
    return [
      textShadow && shadowSize > 0
        ? `drop-shadow(0 1px ${scaledShadow}px rgba(0, 0, 0, 0.9))`
        : "",
      textGlow && glowSize > 0
        ? `drop-shadow(0 0 ${scaledGlow}px ${glowColor}cc)`
        : "",
    ]
      .filter(Boolean)
      .join(" ");
  }, [color, useCustomColor, textGlow, glowSize, textShadow, shadowSize]);

  useEffect(() => {
    const el = canvasRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry) setVisible(entry.isIntersecting);
      },
      { rootMargin: "120px" },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.max(1, Math.round(width * dpr));
    canvas.height = Math.max(1, Math.round(height * dpr));

    let seed = 0;
    for (let i = 0; i < styleId.length; i++) {
      seed = (seed * 31 + styleId.charCodeAt(i)) % PREVIEW_LOOP_MS;
    }

    const paintAt = (now: number) => {
      const timeMs = (now + seed) % PREVIEW_LOOP_MS;
      renderStylizedScene(styleId, {
        ctx,
        width,
        height,
        dpr,
        timeMs,
        now,
        lines: PREVIEW_SAMPLE_LINES,
        timed: true,
        color,
        useCustomColor,
        scale,
        preview: true,
      });
    };

    if (!animate || !visible) {
      paintAt(1250);
      return;
    }

    let rafId = 0;
    let lastPaint = 0;
    const interval = hovered ? 16 : 36;
    const loop = (now: number) => {
      if (now - lastPaint >= interval) {
        lastPaint = now;
        paintAt(now);
      }
      rafId = requestAnimationFrame(loop);
    };
    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [
    styleId,
    width,
    height,
    animate,
    visible,
    hovered,
    color,
    useCustomColor,
    scale,
  ]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{
        opacity,
        filter: previewFilter || undefined,
      }}
      className={cn("block h-full w-full", className)}
    />
  );
}

function CategoryPills({
  value,
  onChange,
}: {
  value: "all" | LyricsStyleCategory;
  onChange: (next: "all" | LyricsStyleCategory) => void;
}) {
  const pillId = useId();

  return (
    <div
      role="group"
      aria-label="Lyrics style categories"
      className="inline-flex h-[32px] max-w-full items-center overflow-x-auto rounded-item bg-fill p-[3px]"
    >
      {CATEGORIES.map((opt) => {
        const isActive = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            onClick={() => onChange(opt.value)}
            aria-pressed={isActive}
            className={cn(
              "relative inline-flex h-full shrink-0 cursor-pointer items-center whitespace-nowrap rounded-control border-0 bg-transparent px-[11px] text-caption font-[500] leading-none transition-colors",
              isActive
                ? "text-text-primary"
                : "text-text-secondary hover:text-text-primary",
            )}
          >
            {isActive ? (
              <motion.span
                layoutId={pillId}
                transition={{ type: "spring", stiffness: 500, damping: 38 }}
                className="absolute inset-0 rounded-control bg-fill-hover shadow-[0_1px_2px_rgba(0,0,0,0.08)]"
              />
            ) : null}
            <span className="relative">{opt.label}</span>
          </button>
        );
      })}
    </div>
  );
}

function StyleGalleryCard({
  style,
  selected,
  compact,
  previewOptions,
  onSelect,
}: {
  style: LyricsStyleDefinition;
  selected: boolean;
  compact: boolean;
  previewOptions: LyricsStylePreviewOptions;
  onSelect: (id: LyricsStyleId) => void;
}) {
  return (
    <motion.button
      type="button"
      whileTap={{ scale: 0.975 }}
      transition={{ duration: 0.14, ease: LINER_EASE }}
      onClick={() => onSelect(style.id)}
      title={style.description}
      aria-pressed={selected}
      className={cn(
        "group relative flex flex-col gap-[8px] rounded-item border-0 p-[6px] pb-[9px] text-left outline-none transition-colors duration-150 cursor-pointer",
        selected ? "bg-fill-strong" : "bg-fill hover:bg-fill-hover",
      )}
    >
      <div className="relative w-full aspect-[16/9.6] overflow-hidden rounded-control bg-[#050507]">
        <LyricsStylePreviewCanvas
          styleId={style.id}
          width={compact ? 180 : 256}
          height={compact ? 108 : 154}
          previewOptions={previewOptions}
        />
        <span
          aria-hidden
          className={cn(
            "pointer-events-none absolute inset-0 rounded-[inherit] transition-all duration-200",
            selected
              ? "ring-[1.5px] ring-inset ring-white/85"
              : "ring-1 ring-inset ring-black/[0.08] dark:ring-white/[0.08] group-hover:ring-white/25",
          )}
        />
      </div>
      <div className="flex items-center justify-between gap-[8px] px-[4px]">
        <div className="flex min-w-0 items-center gap-[7px]">
          <span
            aria-hidden
            className={cn(
              "flex h-[14px] w-[14px] shrink-0 items-center justify-center rounded-full border-[1.5px] transition-colors duration-150",
              selected
                ? "border-text-primary bg-text-primary text-bg-primary"
                : "border-text-tertiary/70 group-hover:border-text-secondary",
            )}
          >
            {selected ? <CheckFill size={9} /> : null}
          </span>
          <span
            className={cn(
              "truncate text-body leading-none transition-colors",
              selected
                ? "font-[500] text-text-primary"
                : "font-[400] text-text-secondary group-hover:text-text-primary",
            )}
          >
            {style.name}
          </span>
        </div>
      </div>
    </motion.button>
  );
}

export interface LyricsStylePickerModalProps {
  open: boolean;
  onClose: () => void;
  compact?: boolean;
}

export function LyricsStylePickerModal({
  open,
  onClose,
  compact = false,
}: LyricsStylePickerModalProps) {
  const preferences = useLyricsStylePreferencesStore();
  const updatePreference = preferences.updatePreference;
  const resetStyleCustomization = preferences.resetCustomization;
  const lyricsOpacity = useVisualModeStore((state) => state.lyricsOpacity);
  const setLyricsOpacity = useVisualModeStore(
    (state) => state.setLyricsOpacity,
  );
  const [category, setCategory] = useState<"all" | LyricsStyleCategory>("all");
  const [query, setQuery] = useState("");
  const [showCustomize, setShowCustomize] = useState(!compact);

  const {
    attach: attachGridFade,
    onScroll: onGridScroll,
    style: gridFadeStyle,
  } = useScrollFade<HTMLDivElement>();

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return LYRICS_STYLES.filter((style) => {
      if (category !== "all" && style.category !== category) return false;
      if (!q) return true;
      return (
        style.name.toLowerCase().includes(q) ||
        style.description.toLowerCase().includes(q) ||
        style.category.toLowerCase().includes(q)
      );
    });
  }, [category, query]);

  const previewOptions = useMemo<LyricsStylePreviewOptions>(
    () => ({
      color: preferences.lyricsColor,
      useCustomColor: preferences.useCustomLyricsColor,
      scale: preferences.lyricsScale,
      textGlow: preferences.textGlow,
      glowSize: preferences.glowSize,
      textShadow: preferences.textShadow,
      shadowSize: preferences.shadowSize,
      opacity: lyricsOpacity,
    }),
    [
      preferences.lyricsColor,
      preferences.useCustomLyricsColor,
      preferences.lyricsScale,
      preferences.textGlow,
      preferences.glowSize,
      preferences.textShadow,
      preferences.shadowSize,
      lyricsOpacity,
    ],
  );

  const resetCustomization = () => {
    resetStyleCustomization();
    setLyricsOpacity(1);
  };

  const activeDefinition = getLyricsStyleById(preferences.lyricsStyle);

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) onClose();
      }}
      zIndex={320}
      maxWidth={compact ? 680 : 900}
      maxHeight={compact ? "calc(100vh - 20px)" : "min(86vh, 760px)"}
      className={cn(
        "p-0 overflow-hidden font-sans",
        compact ? "!mx-[10px] h-[calc(100vh-20px)]" : "h-[min(86vh,760px)]",
      )}
    >
      <div
        className="flex h-full min-h-0 flex-col"
        style={{ WebkitAppRegion: "no-drag" } as React.CSSProperties}
      >
        <DialogHeader
          className="shrink-0 px-[20px] pt-[18px] pb-[12px]"
          title={
            <span className="inline-flex items-center gap-[10px]">
              <span>Lyrics styles</span>
              <span className="rounded-control bg-fill px-[8px] py-[2px] text-caption font-[500] text-text-secondary">
                {activeDefinition.name}
              </span>
            </span>
          }
          description={
            compact
              ? undefined
              : `${LYRICS_STYLES.length} visual styles for synced lyrics in the fullscreen player.`
          }
          trailing={
            <div className="flex items-center gap-[6px]">
              <button
                type="button"
                onClick={() => setShowCustomize((value) => !value)}
                aria-expanded={showCustomize}
                className={cn(
                  "inline-flex h-[30px] cursor-pointer items-center gap-[6px] rounded-control border-0 px-[10px] text-caption font-[500] transition-colors",
                  showCustomize
                    ? "bg-fill-strong text-text-primary"
                    : "bg-fill text-text-secondary hover:bg-fill-hover hover:text-text-primary",
                )}
              >
                <Tuning2 size={14} weight="Outline" />
                <span>Customize</span>
              </button>
              <button
                type="button"
                aria-label="Close lyrics styles"
                onClick={onClose}
                className="-mr-[4px] inline-flex h-[30px] w-[30px] cursor-pointer items-center justify-center rounded-control border-0 bg-transparent p-0 text-text-tertiary transition-colors hover:bg-fill hover:text-text-primary"
              >
                <CloseLine size={17} />
              </button>
            </div>
          }
        />

        <AnimatePresence initial={false}>
          {showCustomize && (
            <motion.div
              key="customize-panel"
              initial={{ height: 0, opacity: 0, filter: "blur(4px)" }}
              animate={{ height: "auto", opacity: 1, filter: "blur(0px)" }}
              exit={{ height: 0, opacity: 0, filter: "blur(4px)" }}
              transition={{ duration: 0.24, ease: LINER_EASE }}
              className="shrink-0 overflow-hidden px-[20px]"
            >
              <div
                className={cn(
                  PANEL_FILL_CLASS,
                  "mb-[12px] flex flex-col gap-[12px] px-[14px] py-[12px]",
                )}
              >
                <div className="flex flex-wrap items-center justify-between gap-[10px]">
                  <div className="flex flex-wrap items-center gap-[10px]">
                    <div className="flex items-center gap-[8px]">
                      <span className="text-body font-[500] text-text-primary">
                        Custom color
                      </span>
                      <ToggleSwitch
                        checked={preferences.useCustomLyricsColor}
                        ariaLabel="Use custom lyric color"
                        onChange={(value) =>
                          updatePreference("useCustomLyricsColor", value)
                        }
                      />
                    </div>
                    <div className="flex flex-wrap items-center gap-[6px]">
                      {COLOR_PRESETS.map((preset) => {
                        const isSelected =
                          preset.hex === null
                            ? !preferences.useCustomLyricsColor
                            : preferences.useCustomLyricsColor &&
                              preferences.lyricsColor.toLowerCase() ===
                                preset.hex.toLowerCase();
                        return (
                          <button
                            key={preset.label}
                            type="button"
                            title={preset.label}
                            aria-label={preset.label}
                            aria-pressed={isSelected}
                            onClick={() => {
                              if (preset.hex === null) {
                                updatePreference("useCustomLyricsColor", false);
                              } else {
                                updatePreference("useCustomLyricsColor", true);
                                updatePreference("lyricsColor", preset.hex);
                              }
                            }}
                            className={cn(
                              "h-[20px] w-[20px] cursor-pointer rounded-full border-0 p-0 transition-transform duration-150 hover:scale-110",
                              isSelected
                                ? "ring-2 ring-text-primary ring-offset-2 ring-offset-bg-elevated scale-105"
                                : "ring-1 ring-inset ring-black/15 dark:ring-white/20",
                            )}
                            style={{
                              background:
                                preset.hex === null
                                  ? "conic-gradient(#ff5ec4, #fff23b, #4dff2a, #3fffe2, #b36bff, #ff5ec4)"
                                  : preset.hex,
                            }}
                          />
                        );
                      })}
                      <label
                        title="Pick custom color"
                        className="inline-flex h-[26px] cursor-pointer items-center gap-[6px] rounded-control bg-fill px-[8px] text-caption text-text-secondary transition-colors hover:bg-fill-hover hover:text-text-primary"
                      >
                        <input
                          type="color"
                          aria-label="Custom lyric color"
                          value={preferences.lyricsColor}
                          onChange={(event) => {
                            updatePreference("useCustomLyricsColor", true);
                            updatePreference(
                              "lyricsColor",
                              event.currentTarget.value,
                            );
                          }}
                          className="h-[16px] w-[16px] cursor-pointer border-0 bg-transparent p-0"
                        />
                        <span className="font-mono text-[11px] uppercase">
                          {preferences.lyricsColor}
                        </span>
                      </label>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={resetCustomization}
                    className="inline-flex h-[26px] cursor-pointer items-center gap-[5px] rounded-control border-0 bg-fill px-[9px] text-caption font-[500] text-text-secondary transition-colors hover:bg-fill-hover hover:text-text-primary"
                  >
                    <Refresh1Line size={12} />
                    <span>Reset</span>
                  </button>
                </div>

                <div
                  className={cn(
                    "grid gap-[8px]",
                    compact
                      ? "grid-cols-1 sm:grid-cols-2"
                      : "grid-cols-2 md:grid-cols-4",
                  )}
                >
                  <div className="flex flex-col gap-[4px] rounded-control bg-fill-subtle px-[10px] py-[8px]">
                    <div className="flex items-center justify-between gap-[8px]">
                      <span className="text-caption font-[500] text-text-primary">
                        Glow
                      </span>
                      <ToggleSwitch
                        checked={preferences.textGlow}
                        ariaLabel="Lyric glow"
                        onChange={(value) =>
                          updatePreference("textGlow", value)
                        }
                      />
                    </div>
                    <Slider
                      ariaLabel="Glow strength"
                      value={preferences.glowSize}
                      min={0}
                      max={36}
                      step={1}
                      unit="px"
                      disabled={!preferences.textGlow}
                      onChange={(value) => updatePreference("glowSize", value)}
                    />
                  </div>

                  <div className="flex flex-col gap-[4px] rounded-control bg-fill-subtle px-[10px] py-[8px]">
                    <div className="flex items-center justify-between gap-[8px]">
                      <span className="text-caption font-[500] text-text-primary">
                        Shadow
                      </span>
                      <ToggleSwitch
                        checked={preferences.textShadow}
                        ariaLabel="Text shadow"
                        onChange={(value) =>
                          updatePreference("textShadow", value)
                        }
                      />
                    </div>
                    <Slider
                      ariaLabel="Shadow strength"
                      value={preferences.shadowSize}
                      min={0}
                      max={48}
                      step={1}
                      unit="px"
                      disabled={!preferences.textShadow}
                      onChange={(value) =>
                        updatePreference("shadowSize", value)
                      }
                    />
                  </div>

                  <div className="flex flex-col justify-between gap-[4px] rounded-control bg-fill-subtle px-[10px] py-[8px]">
                    <span className="text-caption font-[500] text-text-primary">
                      Size
                    </span>
                    <Slider
                      ariaLabel="Lyric size"
                      value={preferences.lyricsScale}
                      min={0.7}
                      max={1.4}
                      step={0.05}
                      formatValue={(v) => `${Math.round(v * 100)}%`}
                      onChange={(value) =>
                        updatePreference("lyricsScale", value)
                      }
                    />
                  </div>

                  <div className="flex flex-col justify-between gap-[4px] rounded-control bg-fill-subtle px-[10px] py-[8px]">
                    <span className="text-caption font-[500] text-text-primary">
                      Opacity
                    </span>
                    <Slider
                      ariaLabel="Lyrics opacity"
                      value={lyricsOpacity}
                      min={0.35}
                      max={1}
                      step={0.05}
                      formatValue={(v) => `${Math.round(v * 100)}%`}
                      onChange={setLyricsOpacity}
                    />
                  </div>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <div className="flex shrink-0 flex-wrap items-center justify-between gap-[8px] px-[20px] pb-[12px]">
          <CategoryPills value={category} onChange={setCategory} />
          <label className="relative flex h-[32px] w-full max-w-[210px] items-center rounded-item bg-fill px-[10px] transition-colors focus-within:bg-fill-hover">
            <SearchLine
              size={14}
              className="pointer-events-none mr-[7px] shrink-0 text-text-tertiary"
            />
            <input
              type="text"
              value={query}
              onChange={(event) => setQuery(event.currentTarget.value)}
              placeholder="Search styles…"
              className="w-full border-0 bg-transparent text-body text-text-primary placeholder:text-text-tertiary outline-none"
            />
          </label>
        </div>

        <div
          ref={attachGridFade}
          onScroll={onGridScroll}
          style={gridFadeStyle}
          className="min-h-0 flex-1 overflow-y-auto px-[20px] pt-[2px] pb-[20px]"
        >
          {filtered.length === 0 ? (
            <div className="flex h-full min-h-[180px] flex-col items-center justify-center text-center text-body text-text-tertiary">
              No lyrics styles match “{query}”.
            </div>
          ) : (
            <motion.div
              key={category}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.18, ease: LINER_EASE }}
              className={cn(
                "grid gap-[10px]",
                compact
                  ? "grid-cols-1 min-[420px]:grid-cols-2 min-[640px]:grid-cols-3"
                  : "grid-cols-2 md:grid-cols-3",
              )}
            >
              {filtered.map((style) => (
                <StyleGalleryCard
                  key={style.id}
                  style={style}
                  selected={style.id === preferences.lyricsStyle}
                  compact={compact}
                  previewOptions={previewOptions}
                  onSelect={(id) => updatePreference("lyricsStyle", id)}
                />
              ))}
            </motion.div>
          )}
        </div>
      </div>
    </Dialog>
  );
}

export function LyricsStyleNotchButton() {
  const [open, setOpen] = useState(false);
  const activeStyle = useLyricsStylePreferencesStore(
    (state) => state.lyricsStyle,
  );
  const current = getLyricsStyleById(activeStyle);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        data-no-window-drag
        title={`Lyrics style: ${current.name}`}
        aria-label={`Lyrics style: ${current.name}`}
        className="inline-flex h-[26px] min-h-[26px] max-h-[26px] cursor-pointer items-center gap-[5px] rounded-control border-none bg-transparent px-[8px] text-caption font-[500] text-white/85 transition-all select-none hover:bg-white/10 hover:text-white active:scale-95"
      >
        <Palette
          size={13}
          weight="Outline"
          className="shrink-0 text-white/75"
        />
        <span className="max-w-[96px] truncate">{current.name}</span>
      </button>
      <LyricsStylePickerModal open={open} onClose={() => setOpen(false)} />
    </>
  );
}
