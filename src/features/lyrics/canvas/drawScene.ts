import { BITMAP_PAD } from "./lineBitmaps";
import type { LiveLayer } from "./liveLayer";
import {
  lineBitmap,
  visibleLines,
  type SceneFrame,
  type VisibleLine,
} from "./sceneLines";

export type { SceneFrame } from "./sceneLines";

export interface SceneResult {
  animating: boolean;
  fading: boolean;
  signature: string;
}

function paintBase(frame: SceneFrame, lines: VisibleLine[]) {
  const { ctx, scene, dpr, now } = frame;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, scene.width, scene.height);
  ctx.imageSmoothingEnabled = true;
  for (const line of lines) {
    const bitmap = lineBitmap(frame, line);
    if (!bitmap) continue;
    ctx.drawImage(
      bitmap,
      0,
      line.top - BITMAP_PAD,
      bitmap.width / dpr,
      bitmap.height / dpr,
    );
  }
  frame.fog.draw(ctx, scene.width, scene.height, now);
}

export function drawScene(
  frame: SceneFrame,
  previous: string,
  live: LiveLayer,
): SceneResult {
  const lines = visibleLines(frame);
  const animating = lines.some((line) => line.live);
  const fading = lines.some((line) => line.fading);
  // Render static and animating lines in one atomic pass on the primary canvas.
  // Splitting active lines onto a second GPU-composited <canvas> causes
  // handoff flicker and dropped compositor frames in Chromium/Electron.
  const signature =
    "full|" +
    lines
      .map((line) => `${line.index}@${line.top.toFixed(2)}#${line.key}`)
      .join("|");
  frame.bitmaps.begin();
  for (const line of lines) frame.bitmaps.keep(line.index);
  if (signature !== previous || frame.fog.isMoving(frame.now)) {
    paintBase(frame, lines);
  }
  live.hide();
  frame.bitmaps.end();
  return { animating, fading, signature };
}
