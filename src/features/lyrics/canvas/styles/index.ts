import type { LyricLineModel } from "../types";
import {
  DEFAULT_LYRICS_STYLE,
  LYRICS_STYLES,
  getLyricsStyleById,
  isLyricsStyleId,
  type LyricsStyleCategory,
  type LyricsStyleDefinition,
  type LyricsStyleId,
} from "./catalog";
import {
  resolveActiveLine,
  type ActiveLineContext,
  type StylizedFrame,
} from "./helpers";
import {
  renderEcho,
  renderFlickerSerif,
  renderGlitch,
  renderKaraokePreview,
  renderMinimalFocus,
  renderNeon,
  renderSoftBlur,
  renderSpread,
  renderTypewriter,
} from "./renderEditorialStyles";
import {
  renderCrt,
  renderFisheyeTube,
  renderPrismRows,
  renderRain,
  renderTealSweep,
  renderVhs,
  renderWetGlass,
} from "./renderWarpAndRetroStyles";
import {
  renderColorBurst,
  renderMarkerDrift,
  renderNeonDrizzle,
  renderRedSparkle,
  renderRedStage,
  renderRubberSway,
  renderSwipeNeon,
  renderWordFloat,
} from "./renderKineticWordStyles";
import {
  renderBolt,
  renderChalkSketch,
  renderClippedLabels,
  renderDrift,
  renderHorrorStretch,
  renderNegativeStack,
  renderStackedPoster,
  renderTornPaper,
  renderWallScrawl,
  renderWideStack,
} from "./renderPosterAndArtStyles";

export {
  DEFAULT_LYRICS_STYLE,
  LYRICS_STYLES,
  getLyricsStyleById,
  isLyricsStyleId,
  type LyricsStyleCategory,
  type LyricsStyleDefinition,
  type LyricsStyleId,
  type StylizedFrame,
};

type StyleRenderer = (frame: StylizedFrame, active: ActiveLineContext) => void;

const RENDERERS: Record<LyricsStyleId, StyleRenderer> = {
  karaoke: renderKaraokePreview,
  spread: renderSpread,
  typewriter: renderTypewriter,
  neon: renderNeon,
  echo: renderEcho,
  glitch: renderGlitch,
  "soft-blur": renderSoftBlur,
  drift: renderDrift,
  bolt: renderBolt,
  rain: renderRain,
  "wall-scrawl": renderWallScrawl,
  "teal-sweep": renderTealSweep,
  crt: renderCrt,
  "fisheye-tube": renderFisheyeTube,
  "horror-stretch": renderHorrorStretch,
  "stacked-poster": renderStackedPoster,
  "clipped-labels": renderClippedLabels,
  "chalk-sketch": renderChalkSketch,
  "marker-drift": renderMarkerDrift,
  "prism-rows": renderPrismRows,
  "swipe-neon": renderSwipeNeon,
  "wet-glass": renderWetGlass,
  "rubber-sway": renderRubberSway,
  "color-burst": renderColorBurst,
  "torn-paper": renderTornPaper,
  "neon-drizzle": renderNeonDrizzle,
  "red-stage": renderRedStage,
  vhs: renderVhs,
  "word-float": renderWordFloat,
  "flicker-serif": renderFlickerSerif,
  "red-sparkle": renderRedSparkle,
  "wide-stack": renderWideStack,
  "negative-stack": renderNegativeStack,
  "minimal-focus": renderMinimalFocus,
};

export function renderStylizedScene(
  style: LyricsStyleId,
  frame: StylizedFrame,
): boolean {
  const { ctx, width, height, dpr, lines, timeMs, timed } = frame;
  ctx.save();
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, width, height);
  ctx.imageSmoothingEnabled = true;

  const active = resolveActiveLine(lines, timeMs, timed);
  if (!active) {
    ctx.restore();
    return false;
  }

  const renderer = RENDERERS[style] ?? renderSpread;
  const scale = frame.scale ?? 1;
  if (Math.abs(scale - 1) > 0.005) {
    ctx.translate(width / 2, height / 2);
    ctx.scale(scale, scale);
    ctx.translate(-width / 2, -height / 2);
  }
  renderer(frame, active);
  ctx.restore();
  return true;
}

function makeSampleLine(
  words: string[],
  startMs: number,
  wordStepMs: number,
  nextStartMs: number,
): LyricLineModel {
  const tokens = words.flatMap((word, idx) => {
    const token = {
      text: word,
      startMs: startMs + idx * wordStepMs,
      durationMs: wordStepMs,
      background: false,
      space: false,
    };
    if (idx === words.length - 1) return [token];
    return [
      token,
      {
        text: " ",
        startMs: 0,
        durationMs: 0,
        background: false,
        space: true,
      },
    ];
  });
  const durationMs = words.length * wordStepMs + 450;
  return {
    startMs,
    durationMs,
    endMs: startMs + durationMs,
    nextStartMs,
    align: "center",
    rtl: false,
    instrumental: false,
    tokens,
    subtitle: null,
  };
}

export const PREVIEW_LOOP_MS = 7800;

export const PREVIEW_SAMPLE_LINES: LyricLineModel[] = [
  makeSampleLine(["your", "words", "land", "here"], 0, 520, 2600),
  makeSampleLine(["word", "by", "word", "on", "the", "beat"], 2600, 360, 5200),
  makeSampleLine(["in", "the", "style", "you", "pick"], 5200, 440, 7800),
];
