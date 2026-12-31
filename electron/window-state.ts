import fs from "node:fs";
import path from "node:path";
import type { Rect } from "./window-drag.js";

export type SavedWindowState = {
  remember: boolean;
  bounds?: Rect;
  maximized?: boolean;
};

export type WindowSnapshot = {
  bounds: Rect;
  maximized: boolean;
};

type Size = { width: number; height: number };

const MIN_VISIBLE_PX = 64;
const TITLEBAR_MARGIN_PX = 32;
const SENTINEL_COORD = -10_000;
const SAVE_DEBOUNCE_MS = 400;

function isRect(value: unknown): value is Rect {
  if (!value || typeof value !== "object") return false;
  const rect = value as Record<string, unknown>;
  return (
    [rect.x, rect.y, rect.width, rect.height].every(
      (n) => typeof n === "number" && Number.isFinite(n),
    ) &&
    (rect.width as number) > 0 &&
    (rect.height as number) > 0
  );
}

export function isSentinelBounds(rect: Rect): boolean {
  return rect.x <= SENTINEL_COORD || rect.y <= SENTINEL_COORD;
}

export function parseWindowState(raw: unknown): SavedWindowState {
  if (!raw || typeof raw !== "object") return { remember: false };
  const data = raw as Record<string, unknown>;
  const state: SavedWindowState = { remember: data.remember === true };
  if (isRect(data.bounds) && !isSentinelBounds(data.bounds)) {
    const { x, y, width, height } = data.bounds;
    state.bounds = {
      x: Math.round(x),
      y: Math.round(y),
      width: Math.round(width),
      height: Math.round(height),
    };
  }
  if (typeof data.maximized === "boolean") state.maximized = data.maximized;
  return state;
}

function overlapArea(a: Rect, b: Rect): number {
  const width = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x);
  const height = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y);
  if (width < MIN_VISIBLE_PX || height < MIN_VISIBLE_PX) return 0;
  return width * height;
}

function fitSize(size: Size, area: Rect, minimum: Size): Size {
  return {
    width: Math.round(
      Math.min(Math.max(size.width, minimum.width), area.width),
    ),
    height: Math.round(
      Math.min(Math.max(size.height, minimum.height), area.height),
    ),
  };
}

function fitToArea(bounds: Rect, area: Rect, minimum: Size): Rect {
  const { width, height } = fitSize(bounds, area, minimum);
  return {
    x: Math.round(
      Math.min(Math.max(bounds.x, area.x), area.x + area.width - width),
    ),
    y: Math.round(
      Math.min(Math.max(bounds.y, area.y), area.y + area.height - height),
    ),
    width,
    height,
  };
}

function centerInArea(size: Size, area: Rect, minimum: Size): Rect {
  const { width, height } = fitSize(size, area, minimum);
  return {
    x: Math.round(area.x + (area.width - width) / 2),
    y: Math.round(area.y + (area.height - height) / 2),
    width,
    height,
  };
}

function nearestWorkArea(bounds: Rect, workAreas: Rect[]): Rect {
  const cx = bounds.x + bounds.width / 2;
  const cy = bounds.y + bounds.height / 2;
  let best = workAreas[0];
  let bestDist = Number.POSITIVE_INFINITY;
  for (const area of workAreas) {
    const dx = Math.min(Math.max(cx, area.x), area.x + area.width) - cx;
    const dy = Math.min(Math.max(cy, area.y), area.y + area.height) - cy;
    const dist = dx * dx + dy * dy;
    if (dist < bestDist) {
      best = area;
      bestDist = dist;
    }
  }
  return best;
}

export function isVisibleOnWorkAreas(bounds: Rect, workAreas: Rect[]): boolean {
  if (!isRect(bounds) || isSentinelBounds(bounds)) return false;
  if (workAreas.length === 0) return true;
  return workAreas.some((area) => overlapArea(bounds, area) > 0);
}

export function ensureVisibleBounds(
  bounds: Rect,
  workAreas: Rect[],
  minimum: Size,
): Rect | null {
  if (workAreas.length === 0) return null;
  if (!isRect(bounds) || isSentinelBounds(bounds)) {
    return centerInArea(
      isRect(bounds) ? bounds : minimum,
      workAreas[0],
      minimum,
    );
  }
  const visible = workAreas.some(
    (area) =>
      overlapArea(bounds, area) > 0 && bounds.y >= area.y - TITLEBAR_MARGIN_PX,
  );
  if (visible) return null;
  return fitToArea(bounds, nearestWorkArea(bounds, workAreas), minimum);
}

export function restorableBounds(
  state: SavedWindowState,
  workAreas: Rect[],
  minimum: Size,
): Rect | null {
  const saved = state.bounds;
  if (!state.remember || !saved || !isRect(saved) || isSentinelBounds(saved)) {
    return null;
  }
  let best: Rect | null = null;
  let bestOverlap = 0;
  for (const area of workAreas) {
    const overlap = overlapArea(saved, area);
    if (overlap > bestOverlap) {
      best = area;
      bestOverlap = overlap;
    }
  }
  return best ? fitToArea(saved, best, minimum) : null;
}

export function createWindowStateStore(
  filePath: string,
  getWorkAreas?: () => Rect[],
) {
  let state = load();
  let pending: (() => WindowSnapshot | null) | null = null;
  let timer: NodeJS.Timeout | null = null;

  function load(): SavedWindowState {
    try {
      return parseWindowState(JSON.parse(fs.readFileSync(filePath, "utf8")));
    } catch {
      return { remember: false };
    }
  }

  function isSavable(
    snapshot: WindowSnapshot | null,
  ): snapshot is WindowSnapshot {
    if (
      !snapshot ||
      !isRect(snapshot.bounds) ||
      isSentinelBounds(snapshot.bounds)
    ) {
      return false;
    }
    const areas = getWorkAreas?.();
    return (
      !areas ||
      areas.length === 0 ||
      isVisibleOnWorkAreas(snapshot.bounds, areas)
    );
  }

  function write() {
    try {
      fs.mkdirSync(path.dirname(filePath), { recursive: true });
      fs.writeFileSync(filePath, JSON.stringify(state));
    } catch (error) {
      console.warn("window state save failed", error);
    }
  }

  function capture() {
    const read = pending;
    pending = null;
    if (timer) clearTimeout(timer);
    timer = null;
    const snapshot = read?.() ?? null;
    if (!state.remember || !isSavable(snapshot)) return;
    state = { ...state, ...snapshot };
    write();
  }

  return {
    get: (): SavedWindowState => state,
    remembers: () => state.remember,
    setRemember(remember: boolean, snapshot: WindowSnapshot | null) {
      state =
        remember && isSavable(snapshot)
          ? { remember, ...snapshot }
          : { remember };
      write();
    },
    track(read: () => WindowSnapshot | null) {
      if (!state.remember) return;
      pending = read;
      if (timer) clearTimeout(timer);
      timer = setTimeout(capture, SAVE_DEBOUNCE_MS);
    },
    flush(read?: () => WindowSnapshot | null) {
      if (read) pending = read;
      capture();
    },
  };
}
