export type ModuleLayout = string[][];

export const MODULE_COLUMNS = 2;

export type HeightOf = (key: string) => number;

const COLUMN_GAP = 12;
const evenHeight: HeightOf = () => 1;

function columnHeights(columns: ModuleLayout, heightOf: HeightOf): number[] {
  return columns.map((column) =>
    column.reduce((sum, key) => sum + heightOf(key) + COLUMN_GAP, 0),
  );
}

function shortestColumn(columns: ModuleLayout, heightOf: HeightOf): number {
  const heights = columnHeights(columns, heightOf);
  return heights.indexOf(Math.min(...heights));
}

function dealByHeight(
  keys: string[],
  columns: number,
  heightOf: HeightOf,
): ModuleLayout {
  const dealt: ModuleLayout = Array.from({ length: columns }, () => []);
  for (const key of keys) dealt[shortestColumn(dealt, heightOf)].push(key);
  if (columns !== 2) return dealt;
  const tallest = (layout: ModuleLayout) =>
    Math.max(...columnHeights(layout, heightOf));
  let best = dealt;
  for (let split = 2; split < 2 ** keys.length; split += 2) {
    const onRight = (index: number) => Math.floor(split / 2 ** index) % 2 === 1;
    const candidate = [
      keys.filter((_, index) => !onRight(index)),
      keys.filter((_, index) => onRight(index)),
    ];
    if (tallest(candidate) < tallest(best)) best = candidate;
  }
  return best;
}

export function defaultLayout(
  keys: string[],
  columns = MODULE_COLUMNS,
  heightOf = evenHeight,
): ModuleLayout {
  return [
    ...dealByHeight(keys, columns, heightOf),
    ...Array.from({ length: columns }, () => []),
  ];
}

export function reconcileLayout(
  layout: ModuleLayout | undefined,
  keys: string[],
  columns = MODULE_COLUMNS,
  heightOf = evenHeight,
): ModuleLayout {
  if (!layout) return defaultLayout(keys, columns, heightOf);
  const present = new Set(keys);
  const placed = new Set<string>();
  const next = Array.from({ length: columns * 2 }, (_, column) =>
    (layout[column] ?? []).filter((key) => {
      if (!present.has(key) || placed.has(key)) return false;
      placed.add(key);
      return true;
    }),
  );
  for (const key of keys) {
    if (placed.has(key)) continue;
    next[shortestColumn(next.slice(0, columns), heightOf)].push(key);
  }
  return next;
}

export function balanceColumns(
  layout: ModuleLayout,
  columns = MODULE_COLUMNS,
  heightOf = evenHeight,
): ModuleLayout {
  const shown = layout.slice(0, columns);
  const filled = shown.filter((column) => column.length > 0);
  if (filled.length !== 1) return layout;
  const keys = filled[0];
  if (keys.length < 2) return layout;
  return [...dealByHeight(keys, columns, heightOf), ...layout.slice(columns)];
}

export function visibleColumns(layout: ModuleLayout): ModuleLayout {
  return layout.slice(0, MODULE_COLUMNS);
}

export function hiddenColumns(layout: ModuleLayout): ModuleLayout {
  return layout.slice(MODULE_COLUMNS);
}

export function isHidden(layout: ModuleLayout, key: string): boolean {
  return hiddenColumns(layout).some((column) => column.includes(key));
}

export function sameLayout(a: ModuleLayout, b: ModuleLayout): boolean {
  return (
    a.length === b.length &&
    a.every(
      (column, index) =>
        column.length === b[index].length &&
        column.every((key, row) => key === b[index][row]),
    )
  );
}

function locate(layout: ModuleLayout, key: string): [number, number] | null {
  for (let column = 0; column < layout.length; column++) {
    const row = layout[column].indexOf(key);
    if (row !== -1) return [column, row];
  }
  return null;
}

export function swapModules(
  layout: ModuleLayout,
  a: string,
  b: string,
): ModuleLayout {
  const from = locate(layout, a);
  const to = locate(layout, b);
  if (!from || !to || a === b) return layout;
  const next = layout.map((column) => [...column]);
  next[from[0]][from[1]] = b;
  next[to[0]][to[1]] = a;
  return next;
}

export function moveToColumnEnd(
  layout: ModuleLayout,
  key: string,
  column: number,
): ModuleLayout {
  const from = locate(layout, key);
  if (!from || column >= layout.length) return layout;
  if (from[0] === column && from[1] === layout[column].length - 1) {
    return layout;
  }
  const next = layout.map((keys) => keys.filter((k) => k !== key));
  next[column].push(key);
  return next;
}

export function insertBefore(
  layout: ModuleLayout,
  key: string,
  target: string,
): ModuleLayout {
  if (key === target || !locate(layout, key)) return layout;
  const next = layout.map((keys) => keys.filter((k) => k !== key));
  const at = locate(next, target);
  if (!at) return layout;
  next[at[0]].splice(at[1], 0, key);
  return next;
}

export function toggleHidden(
  layout: ModuleLayout,
  key: string,
  heightOf: HeightOf,
): ModuleLayout | null {
  if (!locate(layout, key)) return null;
  const next = layout.map((column) => column.filter((k) => k !== key));
  const start = isHidden(layout, key) ? 0 : MODULE_COLUMNS;
  const section = next.slice(start, start + MODULE_COLUMNS);
  next[start + shortestColumn(section, heightOf)].push(key);
  return next;
}
