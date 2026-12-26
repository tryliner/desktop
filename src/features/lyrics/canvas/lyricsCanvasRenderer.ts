import type { Lyric } from "@braccato/parsers";
import { drawScene } from "./drawScene";
import { EdgeFog } from "./edgeFog";
import { LineBitmaps } from "./lineBitmaps";
import { LiveLayer } from "./liveLayer";
import { FrameLoop, type FrameDemand } from "./frameLoop";
import { LyricsScene } from "./lyricsScene";
import { ScrollFollower } from "./scrollFollow";
import { ScrollMotion } from "./scrollMotion";
import { renderStylizedScene } from "./styles";
import type { LyricsMotionMode, LyricsStyleId } from "./types";

export interface LyricsClock {
  timeMs: () => number;
  playing: () => boolean;
  subscribe?: (listener: () => void) => () => void;
}

export type EdgesListener = (atTop: boolean, atBottom: boolean) => void;
export type FooterPositionListener = (
  y: number,
  left: number,
  visible: boolean,
) => void;

const FOOTER_GAP_PX = 40;
const FOOTER_HEIGHT_PX = 34;

export class LyricsCanvasRenderer {
  private readonly ctx: CanvasRenderingContext2D;
  private readonly scene: LyricsScene;
  private readonly motion = new ScrollMotion();
  private readonly follower = new ScrollFollower();
  private readonly fog = new EdgeFog();
  private readonly bitmaps = new LineBitmaps();
  private readonly loop: FrameLoop;
  private readonly live: LiveLayer;
  private dpr = 1;
  private following = true;
  private pinnedTop = false;
  private signature = "";

  constructor(
    private readonly canvas: HTMLCanvasElement,
    liveCanvas: HTMLCanvasElement,
    private readonly clock: LyricsClock,
    private readonly onEdges: EdgesListener,
    private readonly onFooterPosition?: FooterPositionListener,
  ) {
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("2d canvas is not available");
    this.ctx = ctx;
    this.live = new LiveLayer(liveCanvas);
    this.loop = new FrameLoop(this.tick);
    this.scene = new LyricsScene(ctx, canvas, () => this.snap());
  }

  setLyrics(lyrics: Lyric[]) {
    this.scene.setLyrics(lyrics);
    // Keep the current viewport and ease toward the new lyric target when
    // translations arrive instead of snapping back to the first line.
    this.updateMaxScroll();
    this.follower.reset();
    this.signature = "";
    if (!this.scene.timed) {
      this.motion.jumpTo(0);
    } else if (this.following) {
      this.followScroll(performance.now());
    }
    this.loop.poke();
  }

  resize(width: number, height: number, dpr: number) {
    this.dpr = dpr;
    this.canvas.width = Math.max(1, Math.round(width * dpr));
    this.canvas.height = Math.max(1, Math.round(height * dpr));
    this.scene.setSize(width, height);
    this.snap();
  }

  setFogEnabled(enabled: boolean) {
    this.fog.enabled = enabled;
    this.signature = "";
    this.loop.poke();
  }

  setTextColor(color: string) {
    this.scene.setTextColor(color);
    this.signature = "";
    this.loop.poke();
  }

  setLyricsMotion(mode: LyricsMotionMode) {
    this.scene.setLyricsMotion(mode);
    this.signature = "";
    this.loop.poke();
  }

  setLyricsStyle(style: LyricsStyleId) {
    if (this.scene.lyricsStyle === style) return;
    this.scene.setLyricsStyle(style);
    this.signature = "";
    if (style !== "karaoke") {
      this.live.hide();
    }
    this.loop.poke();
  }

  setUseCustomColor(enabled: boolean) {
    if (this.scene.useCustomColor === enabled) return;
    this.scene.setUseCustomColor(enabled);
    this.signature = "";
    this.loop.poke();
  }

  setLyricsScale(scale: number) {
    this.scene.setLyricsScale(scale);
    this.updateMaxScroll();
    this.signature = "";
    this.loop.poke();
  }

  setTextEffects(effects: {
    textGlow: boolean;
    glowSize: number;
    textShadow: boolean;
    shadowSize: number;
  }) {
    if (
      this.scene.textGlow === effects.textGlow &&
      this.scene.glowSize === effects.glowSize &&
      this.scene.textShadow === effects.textShadow &&
      this.scene.shadowSize === effects.shadowSize
    ) {
      return;
    }
    this.scene.setTextEffects(effects);
    this.signature = "";
    this.loop.poke();
  }

  setPinnedTop(pinned: boolean) {
    this.pinnedTop = pinned;
    this.follower.reset();
    this.loop.poke();
  }

  follow() {
    this.following = true;
    this.follower.reset();
    this.loop.poke();
  }

  wheel(deltaY: number) {
    this.following = false;
    this.motion.wheel(deltaY);
    this.loop.poke();
  }

  lineStartAt(y: number): number | null {
    if (!this.scene.timed) return null;
    if (this.scene.lyricsStyle !== "karaoke") return null;
    const index = this.scene.lineAt(y, this.motion.position);
    return index === null ? null : this.scene.lines[index].startMs;
  }

  invalidate() {
    this.loop.poke();
  }

  dispose() {
    this.loop.dispose();
    this.scene.dispose();
    this.bitmaps.clear();
  }

  private lyricTimeMs(): number {
    return this.clock.timeMs() + this.scene.shiftMs;
  }

  private followScroll(now: number | null) {
    if (!this.scene.timed) return;
    const { layouts, height } = this.scene;
    this.follower.apply(
      this.motion,
      layouts,
      this.lyricTimeMs(),
      height,
      this.pinnedTop,
      now,
    );
  }

  private updateMaxScroll() {
    const footerSpace = this.onFooterPosition
      ? FOOTER_GAP_PX + FOOTER_HEIGHT_PX + 24
      : 0;
    const max = this.scene.maxScroll();
    // Keep the footer fully reachable below the last line.
    const needed = this.scene.contentBottom() + footerSpace - this.scene.height;
    this.motion.setMax(Math.max(max, needed));
  }

  private snap() {
    this.signature = "";
    this.updateMaxScroll();
    this.follower.reset();
    if (this.following) this.followScroll(null);
    this.loop.poke();
  }

  private readonly tick = (now: number, elapsedMs: number): FrameDemand => {
    if (this.scene.lyricsStyle !== "karaoke") {
      this.live.hide();
      if (this.onFooterPosition) {
        this.onFooterPosition(0, 0, false);
      }
      const rendered = renderStylizedScene(this.scene.lyricsStyle, {
        ctx: this.ctx,
        width: this.scene.width,
        height: this.scene.height,
        dpr: this.dpr,
        timeMs: this.lyricTimeMs(),
        now,
        lines: this.scene.lines,
        timed: this.scene.timed,
        color: this.scene.typography.color ?? "#ffffff",
        useCustomColor: this.scene.useCustomColor,
        scale: this.scene.lyricsScale,
        textGlow: this.scene.textGlow,
        glowSize: this.scene.glowSize,
        textShadow: this.scene.textShadow,
        shadowSize: this.scene.shadowSize,
      });
      if (!rendered) return "idle";
      return this.clock.playing() ? "animate" : "idle";
    }
    if (this.following) this.followScroll(now);
    this.motion.step(now, elapsedMs);
    const atTop = this.motion.atTop();
    const atBottom = this.motion.atBottom();
    if (this.fog.track(atTop, atBottom, now)) this.onEdges(atTop, atBottom);
    if (this.onFooterPosition) {
      const bottom = this.scene.contentBottom();
      const lastIndex = this.scene.layouts.length - 1;
      // Ride the same glide as the last line so the footer never gets ahead of the text.
      const glide = this.motion.offsetFor(lastIndex, now);
      const y = bottom + FOOTER_GAP_PX - this.motion.position + glide;
      const visible = bottom > 0 && y > -80 && y < this.scene.height + 40;
      this.onFooterPosition(y, this.scene.frame.left, visible);
    }
    const { animating, fading, signature } = drawScene(
      {
        ctx: this.ctx,
        scene: this.scene,
        motion: this.motion,
        fog: this.fog,
        bitmaps: this.bitmaps,
        dpr: this.dpr,
        now,
        timeMs: this.lyricTimeMs(),
      },
      this.signature,
      this.live,
    );
    this.signature = signature;
    if (this.motion.isMoving() || this.fog.isMoving(now) || fading)
      return "animate";
    if (!this.clock.playing()) return "idle";
    return animating ? "animate" : "poll";
  };
}
