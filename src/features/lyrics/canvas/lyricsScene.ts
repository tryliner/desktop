import type { Lyric } from "@braccato/parsers";
import { buildLines } from "./buildLines";
import { LYRICS_TYPOGRAPHY, loadLyricsFonts, resolveFamily } from "./fonts";
import { layoutLines, type LayoutFrame } from "./layoutLines";
import { createTextMeasure, type TextMeasure } from "./textMeasure";
import { maxScrollFor } from "./scrollPlan";
import type {
  LineLayout,
  LyricLineModel,
  LyricsMotionMode,
  LyricsStyleId,
  LyricsTypography,
} from "./types";
import { DEFAULT_LYRICS_STYLE } from "./styles/catalog";

const SIDE_INSET = 24;
const TOP_INSET = 32;

export class LyricsScene {
  lines: LyricLineModel[] = [];
  shiftMs = 0;
  timed = true;
  layouts: LineLayout[] = [];
  width = 0;
  height = 0;
  typography: LyricsTypography = LYRICS_TYPOGRAPHY;
  measure: TextMeasure;
  version = 0;
  lyricsMotion: LyricsMotionMode = "smooth";
  lyricsStyle: LyricsStyleId = DEFAULT_LYRICS_STYLE;
  useCustomColor = false;
  lyricsScale = 1;
  textGlow = false;
  glowSize = 0;
  textShadow = false;
  shadowSize = 0;

  constructor(
    private readonly ctx: CanvasRenderingContext2D,
    host: Element,
    private readonly onFontsReady: () => void,
  ) {
    this.typography = { ...LYRICS_TYPOGRAPHY, family: resolveFamily(host) };
    this.measure = createTextMeasure(ctx);
    document.fonts?.addEventListener("loadingdone", this.remeasure);
    void loadLyricsFonts(this.typography).then(this.remeasure);
  }

  private readonly remeasure = () => {
    this.measure = createTextMeasure(this.ctx);
    this.relayout();
    this.onFontsReady();
  };

  dispose() {
    document.fonts?.removeEventListener("loadingdone", this.remeasure);
  }

  get frame(): LayoutFrame {
    const left = SIDE_INSET + this.typography.paddingX;
    return { left, width: Math.max(1, this.width - left * 2), top: TOP_INSET };
  }

  setLyrics(lyrics: Lyric[]) {
    const model = buildLines(lyrics);
    this.lines = model.lines;
    this.shiftMs = model.shiftMs;
    this.timed = model.timed;
    this.relayout();
    const text = lyrics.map((line) => line.words ?? "").join("\n");
    void loadLyricsFonts(this.typography, text);
  }

  setTextColor(color: string) {
    if (this.typography.color === color) return;
    this.typography = { ...this.typography, color };
    this.relayout();
  }

  setLyricsMotion(mode: LyricsMotionMode) {
    this.lyricsMotion = mode;
  }

  setLyricsStyle(style: LyricsStyleId) {
    this.lyricsStyle = style;
  }

  setUseCustomColor(enabled: boolean) {
    this.useCustomColor = enabled;
  }

  setTextEffects(effects: {
    textGlow: boolean;
    glowSize: number;
    textShadow: boolean;
    shadowSize: number;
  }) {
    this.textGlow = effects.textGlow;
    this.glowSize = effects.glowSize;
    this.textShadow = effects.textShadow;
    this.shadowSize = effects.shadowSize;
  }

  setLyricsScale(scale: number) {
    const clamped = Math.min(1.45, Math.max(0.65, scale));
    if (Math.abs(this.lyricsScale - clamped) < 0.005) return;
    this.lyricsScale = clamped;
    this.typography = {
      ...this.typography,
      size: LYRICS_TYPOGRAPHY.size * clamped,
      lineHeight: LYRICS_TYPOGRAPHY.lineHeight * clamped,
    };
    this.relayout();
  }

  setSize(width: number, height: number) {
    const widthChanged = width !== this.width;
    this.width = width;
    this.height = height;
    if (widthChanged) this.relayout();
  }

  relayout() {
    this.version += 1;
    this.layouts =
      this.width > 0
        ? layoutLines(this.lines, this.measure, this.typography, this.frame)
        : [];
  }

  maxScroll(): number {
    return maxScrollFor(this.layouts, this.height);
  }

  contentBottom(): number {
    const last = this.layouts[this.layouts.length - 1];
    return last ? last.top + last.height : 0;
  }

  lineAt(y: number, scroll: number): number | null {
    const contentY = y + scroll;
    const index = this.layouts.findIndex(
      (layout) =>
        contentY >= layout.top && contentY < layout.top + layout.height,
    );
    return index >= 0 ? index : null;
  }
}
