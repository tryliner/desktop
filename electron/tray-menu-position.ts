type Point = { x: number; y: number };
type Area = { x: number; y: number; width: number; height: number };
type Size = { width: number; height: number };

const WIDTH = 220;
const PADDING = 8;
const ROW = 30;
const GAP = 1;
const NOW_PLAYING = 40;
const DIVIDER = 9;

export function trayMenuSize(hasTrack: boolean): Size {
  if (!hasTrack) return { width: WIDTH, height: PADDING + ROW * 2 + GAP };
  return {
    width: WIDTH,
    height: PADDING + NOW_PLAYING + DIVIDER + ROW * 3 + GAP * 4,
  };
}

export function trayMenuPosition(cursor: Point, area: Area, size: Size): Point {
  const right = area.x + area.width - size.width;
  const bottom = area.y + area.height - size.height;
  const x = Math.min(Math.max(cursor.x, area.x), right);
  const y =
    cursor.y - size.height >= area.y
      ? Math.min(cursor.y - size.height, bottom)
      : Math.min(Math.max(cursor.y, area.y), bottom);
  return { x: Math.round(x), y: Math.round(y) };
}
